import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    CONSENT_COOKIE_NAME,
    isConsentCurrent,
    parseConsentCookieValue,
} from "@/lib/cookie-consent";
import { extractClientIp, resolveClientLocation } from "@/lib/ip-geo";

export const dynamic = "force-dynamic";

function detectDeviceType(userAgent: string): "desktop" | "mobile" | "tablet" {
    const ua = userAgent.toLowerCase();
    if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) {
        return "tablet";
    }
    if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
        return "mobile";
    }
    return "desktop";
}

function normalizeReferrer(rawReferrer: unknown, currentHost: string): string {
    if (typeof rawReferrer !== "string" || !rawReferrer.trim()) {
        return "Direct";
    }
    try {
        const parsed = new URL(rawReferrer);
        const refHost = parsed.hostname.toLowerCase();
        const cleanCurrentHost = currentHost.split(":")[0].toLowerCase();
        if (!refHost || refHost === cleanCurrentHost) {
            return "Direct";
        }
        return refHost.replace(/^www\./, "");
    } catch {
        return "Direct";
    }
}

export async function POST(req: NextRequest) {
    try {
        // Strict GDPR gate: only track page views when current analytics consent is active
        const cookieVal = req.cookies.get(CONSENT_COOKIE_NAME)?.value;
        const parsedConsent = parseConsentCookieValue(cookieVal);
        if (!isConsentCurrent(parsedConsent) || !parsedConsent?.categories?.analytics) {
            return NextResponse.json({
                tracked: false,
                reason: "analytics_consent_required",
            });
        }

        const body = await req.json().catch(() => ({}));
        const rawPath = typeof body?.path === "string" ? body.path.trim() : "";
        if (!rawPath.startsWith("/")) {
            return NextResponse.json({ tracked: false, reason: "invalid_path" }, { status: 400 });
        }

        // Ignore admin / internal routes so admin monitoring doesn't skew visitor metrics
        if (
            rawPath.startsWith("/admin") ||
            rawPath.startsWith("/api") ||
            rawPath.startsWith("/_next")
        ) {
            return NextResponse.json({ tracked: false, reason: "ignored_route" });
        }

        const cleanPath = rawPath.split("?")[0].slice(0, 256) || "/";
        const hostHeader = req.headers.get("host") || "";
        const referrer = normalizeReferrer(body?.referrer, hostHeader);
        const userAgent = (req.headers.get("user-agent") || "unknown").slice(0, 512);
        const deviceType = detectDeviceType(userAgent);
        const ipAddress = extractClientIp(req);
        const location = await resolveClientLocation(req, ipAddress);
        const visitorId =
            (typeof body?.visitorId === "string" && body.visitorId.trim()
                ? body.visitorId.trim()
                : parsedConsent.visitorId || ""
            ).slice(0, 128) || null;

        let userId: string | null = null;
        let userRole: string | null = null;
        try {
            const session = await getServerSession(authOptions);
            if (session?.user) {
                userId = (session.user as any)?.id ? String((session.user as any).id) : null;
                userRole = (session.user as any)?.role ? String((session.user as any).role) : null;
            }
        } catch {
            // Anonymous visitor
        }

        const pv = await (prisma as any).pageView.create({
            data: {
                path: cleanPath,
                referrer,
                visitorId,
                userId,
                userRole,
                deviceType,
                ipAddress,
                location,
                userAgent,
            },
        });

        return NextResponse.json({ tracked: true, id: pv.id });
    } catch (error) {
        console.error("Failed to record page view:", error);
        return NextResponse.json({ tracked: false, error: "Server error" }, { status: 500 });
    }
}
