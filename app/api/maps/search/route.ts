import { NextResponse } from "next/server";
import { searchVerifiedPlaces } from "@/lib/location-verify";
import { createIpRateLimiter, getClientIpFromRequest } from "@/lib/rate-limit";

const checkMapsSearchRate = createIpRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
});

export async function GET(req: Request) {
    const clientIp = getClientIpFromRequest(req);
    const rate = checkMapsSearchRate(clientIp);
    if (!rate.allowed) {
        return NextResponse.json(
            { error: "Too many requests" },
            { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
        );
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
