import { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import {
    classifyRouteProtection,
    inspectAndNormalizePath,
    matchesRoutePrefix,
} from "@/lib/security-paths";
import { detectSecurityEventFromRequest } from "@/lib/traffic-security";

function emitSecurityTelemetry(
    req: NextRequest,
    event: NextFetchEvent,
    payload: { path: string; riskLevel: "ai" | "risky"; reason: string }
) {
    const secret = process.env.INTERNAL_TELEMETRY_SECRET;
    if (!secret) return;
    if (req.nextUrl.pathname === "/api/security/telemetry") return;

    const ipAddress =
        req.headers.get("cf-connecting-ip") ||
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        "unknown";

    const telemetryUrl = new URL("/api/security/telemetry", req.url);
    event.waitUntil(
        fetch(telemetryUrl, {
            method: "POST",
            headers: {
                "content-type": "application/json",
                "x-internal-telemetry": secret,
                "x-vercel-ip-city": req.headers.get("x-vercel-ip-city") || "",
                "x-vercel-ip-country": req.headers.get("x-vercel-ip-country") || "",
            },
            body: JSON.stringify({
                ...payload,
                ipAddress,
                userAgent: req.headers.get("user-agent") || "unknown",
            }),
        }).catch(() => {})
    );
}

export async function middleware(req: NextRequest, event: NextFetchEvent) {
    const rawUrlPath = req.nextUrl.pathname;
    const ua = req.headers.get("user-agent") || "";
    const inspection = inspectAndNormalizePath(rawUrlPath);

    if (!inspection.valid) {
        emitSecurityTelemetry(req, event, {
            path: rawUrlPath,
            riskLevel: "risky",
            reason: "Malformed / traversal request path (HTTP 400)",
        });
        return NextResponse.json(
            { error: "Invalid request path" },
            { status: 400 }
        );
    }

    // Also inspect raw URL pathname before Next.js normalized it, if available
    try {
        const rawHrefPath = new URL(req.url).pathname;
        if (rawHrefPath !== rawUrlPath) {
            const rawInspection = inspectAndNormalizePath(rawHrefPath);
            if (!rawInspection.valid) {
                emitSecurityTelemetry(req, event, {
                    path: rawHrefPath,
                    riskLevel: "risky",
                    reason: "Encoded path traversal attempt (HTTP 400)",
                });
                return NextResponse.json(
                    { error: "Invalid request path" },
                    { status: 400 }
                );
            }
        }
    } catch {
        // Ignore malformed URL edge cases
    }

    const rule = classifyRouteProtection(inspection.lowerPath, req.method);
    if (rule.kind === "public") {
        // Log AI bots & block vulnerability probes hitting public routes
        if (rawUrlPath !== "/api/security/telemetry" && !rawUrlPath.startsWith("/api/analytics")) {
            const detected = detectSecurityEventFromRequest(rawUrlPath, ua);
            if (detected && detected.riskLevel === "risky") {
                emitSecurityTelemetry(req, event, {
                    path: rawUrlPath,
                    riskLevel: "risky",
                    reason: detected.reason || detected.riskLabel,
                });
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            if (detected && detected.riskLevel === "ai") {
                emitSecurityTelemetry(req, event, {
                    path: rawUrlPath,
                    riskLevel: "ai",
                    reason: detected.reason || detected.riskLabel,
                });
            }
        }
        return NextResponse.next();
    }

    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    const isAuthenticated = Boolean(token && (token as any).id && !(token as any).deleted);

    if (rule.kind === "api") {
        if (!isAuthenticated) {
            const detected = detectSecurityEventFromRequest(rawUrlPath, ua, 401);
            if (detected && detected.riskLevel === "risky") {
                emitSecurityTelemetry(req, event, {
                    path: rawUrlPath,
                    riskLevel: "risky",
                    reason: detected.reason || "Unauthorized API access (401)",
                });
            }
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (rule.roles && !rule.roles.includes(String((token as any).role || ""))) {
            const detected = detectSecurityEventFromRequest(rawUrlPath, ua, 403);
            if (detected && detected.riskLevel === "risky") {
                emitSecurityTelemetry(req, event, {
                    path: rawUrlPath,
                    riskLevel: "risky",
                    reason: detected.reason || "Forbidden role API access (403)",
                });
            }
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        return NextResponse.next();
    }

    // rule.kind === "page"
    if (!isAuthenticated) {
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("callbackUrl", inspection.normalizedPath + req.nextUrl.search);
        return NextResponse.redirect(loginUrl);
    }

    const role = String((token as any).role || "");
    if (rule.roles && !rule.roles.includes(role)) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
    }

    // Renter dashboard: redirect OWNER and SERVICE_OWNER immediately to their unified owner dashboard
    if (
        matchesRoutePrefix(inspection.lowerPath, "/dashboard") &&
        (role === "OWNER" || role === "SERVICE_OWNER")
    ) {
        return NextResponse.redirect(new URL("/owner/dashboard/bookings", req.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        /*
         * H1-07 fix: Always run middleware on /api/*, /admin/*, /owner/*, /dashboard/*
         * even if a dynamic segment ends in a static extension, while skipping static assets elsewhere.
         */
        "/api/:path*",
        "/admin/:path*",
        "/owner/:path*",
        "/dashboard/:path*",
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map)$).*)",
    ],
};
