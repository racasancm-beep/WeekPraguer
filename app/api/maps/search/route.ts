import { NextResponse } from "next/server";
import { searchVerifiedPlaces } from "@/lib/location-verify";

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
    const now = Date.now();
    const cutoff = now - RATE_WINDOW_MS;
    const recent = (ipHits.get(ip) || []).filter((ts) => ts > cutoff);
    if (recent.length >= RATE_MAX_REQUESTS) {
        ipHits.set(ip, recent);
        return true;
    }
    recent.push(now);
    ipHits.set(ip, recent);
    if (ipHits.size > 500) {
        for (const [key, timestamps] of ipHits.entries()) {
            if (timestamps.every((ts) => ts <= cutoff)) {
                ipHits.delete(key);
            }
        }
    }
    return false;
}

export async function GET(req: Request) {
    const forwardedFor = req.headers.get("x-forwarded-for");
    const clientIp =
        forwardedFor?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip")?.trim() ||
        "unknown";

    if (isRateLimited(clientIp)) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim();

    if (!q || q.length < 2) {
        return NextResponse.json({ places: [] });
    }
    if (q.length > 120) {
        return NextResponse.json({ error: "Query too long" }, { status: 400 });
    }

    const result = await searchVerifiedPlaces(q, 6);
    return NextResponse.json(result);
}
