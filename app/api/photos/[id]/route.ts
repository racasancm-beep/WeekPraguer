import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface CachedPhotoEntry {
    buffer: Buffer;
    contentType: string;
}

const MAX_ENTRIES = 64;
const photoMemoryCache = new Map<string, CachedPhotoEntry>();

function getCachedPhoto(id: string): CachedPhotoEntry | undefined {
    const existing = photoMemoryCache.get(id);
    if (!existing) return undefined;
    // Refresh LRU position
    photoMemoryCache.delete(id);
    photoMemoryCache.set(id, existing);
    return existing;
}

function setCachedPhoto(id: string, entry: CachedPhotoEntry): void {
    if (photoMemoryCache.has(id)) {
        photoMemoryCache.delete(id);
    } else if (photoMemoryCache.size >= MAX_ENTRIES) {
        const oldestKey = photoMemoryCache.keys().next().value;
        if (oldestKey !== undefined) {
            photoMemoryCache.delete(oldestKey);
        }
    }
    photoMemoryCache.set(id, entry);
}

const IMMUTABLE_HEADERS = {
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    "CDN-Cache-Control": "public, s-maxage=31536000, immutable",
    "Vercel-CDN-Cache-Control": "public, s-maxage=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
};

export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    const cached = getCachedPhoto(id);
    if (cached) {
        return new NextResponse(new Uint8Array(cached.buffer), {
            status: 200,
            headers: {
                "Content-Type": cached.contentType,
                ...IMMUTABLE_HEADERS,
            },
        });
    }

    try {
        const photo = await prisma.spacePhoto.findUnique({
            where: { id },
            select: { url: true },
        });

        if (!photo?.url) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const url = photo.url;
        if (url.startsWith("http://") || url.startsWith("https://")) {
            return NextResponse.redirect(url, 302);
        }

        const match = url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
        if (!match) {
            return NextResponse.json({ error: "Invalid image data" }, { status: 404 });
        }

        const contentType = match[1];
        const buffer = Buffer.from(match[2], "base64");
        setCachedPhoto(id, { buffer, contentType });

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                "Content-Type": contentType,
                ...IMMUTABLE_HEADERS,
            },
        });
    } catch (error) {
        console.error("GET /api/photos/[id] error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
