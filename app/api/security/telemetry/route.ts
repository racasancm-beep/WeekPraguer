import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractClientIp, resolveClientLocation } from "@/lib/ip-geo";

export const dynamic = "force-dynamic";

// In-memory rate guard so a single scanner cannot flood Neon DB (max 10 events / IP / 60s)
const WINDOW_MS = 60_000;
const MAX_EVENTS_PER_IP = 10;
const ipLogBuckets = new Map<string, number[]>();

function allowTelemetryLog(ip: string): boolean {
    const now = Date.now();
    const cutoff = now - WINDOW_MS;
    const hits = (ipLogBuckets.get(ip) || []).filter((ts) => ts > cutoff);
    if (hits.length >= MAX_EVENTS_PER_IP) {
        ipLogBuckets.set(ip, hits);
        return false;
    }
    hits.push(now);
    ipLogBuckets.set(ip, hits);
    if (ipLogBuckets.size > 400) {
        for (const [k, v] of ipLogBuckets.entries()) {
            if (v.every((ts) => ts <= cutoff)) ipLogBuckets.delete(k);
        }
    }
    return true;
}

export async function POST(req: NextRequest) {
    const expectedSecret = process.env.INTERNAL_TELEMETRY_SECRET || "";
    const provided = req.headers.get("x-internal-telemetry") || "";
    if (!expectedSecret || provided !== expectedSecret) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const body = await req.json().catch(() => ({}));
        const path = typeof body?.path === "string" ? body.path.slice(0, 256) : "/";
        const riskLevel = body?.riskLevel === "risky" ? "risky" : "ai";
        const reason = typeof body?.reason === "string" ? body.reason.slice(0, 200) : "Automated detection";
        const userAgent = typeof body?.userAgent === "string" ? body.userAgent.slice(0, 512) : "unknown";
        const forwardedIp = typeof body?.ipAddress === "string" && body.ipAddress.trim()
            ? body.ipAddress.trim()
            : extractClientIp(req);

        if (!allowTelemetryLog(forwardedIp)) {
            return NextResponse.json({ logged: false, reason: "throttled" });
        }

        const location = await resolveClientLocation(req, forwardedIp);

        await (prisma as any).pageView.create({
            data: {
                path,
                referrer: reason,
                visitorId: `${riskLevel}:${forwardedIp}`,
                userId: null,
                userRole: riskLevel === "risky" ? "SECURITY_PROBE" : "AI_BOT",
                deviceType: riskLevel === "risky" ? "risky" : "bot",
                ipAddress: forwardedIp,
                location,
                userAgent,
            },
        });

        return NextResponse.json({ logged: true });
    } catch (error) {
        console.error("Security telemetry error:", error);
        return NextResponse.json({ logged: false }, { status: 500 });
    }
}
