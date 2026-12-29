import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import sharp from "sharp";
import { authOptions } from "@/lib/auth";
import {
    ALLOWED_IMAGE_MIME_TYPES,
    MAX_IMAGE_BYTES,
    isR2Configured,
    uploadImageBufferToR2,
} from "@/lib/media-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        const sessionUserId = (session?.user as any)?.id as string | undefined;
        const sessionRole = (session?.user as any)?.role as string | undefined;

        if (!session || !sessionUserId) {
            return NextResponse.json(
                { message: "Authentication required" },
                { status: 401 }
            );
        }

        if (
            sessionRole !== "OWNER" &&
            sessionRole !== "SERVICE_OWNER" &&
            sessionRole !== "ADMIN"
        ) {
            return NextResponse.json(
                { message: "Only verified owners and admins can upload listing photos." },
                { status: 403 }
            );
        }

        if (!isR2Configured()) {
            return NextResponse.json(
                {
                    code: "R2_NOT_CONFIGURED",
                    message:
                        "Cloudflare R2 credentials are not configured yet. Using compressed fallback storage.",
                },
                { status: 503 }
            );
        }

        const formData = await req.formData();
        const file = formData.get("file");

        if (!(file instanceof File)) {
            return NextResponse.json(
                { message: "No image file provided" },
                { status: 400 }
            );
        }

        const mime = (file.type || "").toLowerCase().split(";")[0].trim();
        if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
            return NextResponse.json(
                { message: "Unsupported format. Allowed: JPG, PNG, WEBP, AVIF." },
                { status: 400 }
            );
        }

        if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
            return NextResponse.json(
                { message: "Image exceeds 10 MB size limit." },
                { status: 413 }
            );
        }

        const arrayBuffer = await file.arrayBuffer();
        const rawBuffer = Buffer.from(arrayBuffer);
        let optimizedBuffer: Buffer = rawBuffer;
        let outputContentType = mime;

        try {
            optimizedBuffer = await sharp(rawBuffer, {
                limitInputPixels: 25_000_000,
                failOn: "error",
            })
                .rotate()
                .resize({
                    width: 1600,
                    height: 1600,
                    fit: "inside",
                    withoutEnlargement: true,
                })
                .webp({ quality: 80, effort: 4 })
                .toBuffer();
            outputContentType = "image/webp";
        } catch (optimizeError) {
            console.warn("POST /api/uploads/space-photo rejected invalid image:", optimizeError);
            return NextResponse.json(
                { message: "Invalid or corrupted image file." },
                { status: 400 }
            );
        }

        const uploaded = await uploadImageBufferToR2({
            buffer: optimizedBuffer,
            contentType: outputContentType,
            ownerId: sessionUserId,
            folder: "spaces",
        });

        return NextResponse.json({
            url: uploaded.url,
            key: uploaded.key,
            size: optimizedBuffer.length,
            originalSize: rawBuffer.length,
            contentType: outputContentType,
        });
    } catch (error) {
        console.error("POST /api/uploads/space-photo error:", error);
        return NextResponse.json(
            { message: "Failed to upload photo to Cloudflare R2" },
            { status: 500 }
        );
    }
}
