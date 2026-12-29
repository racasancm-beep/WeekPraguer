import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import {
    classifyRouteProtection,
    inspectAndNormalizePath,
    matchesRoutePrefix,
} from "@/lib/security-paths";

export async function middleware(req: NextRequest) {
    const rawUrlPath = req.nextUrl.pathname;
    const inspection = inspectAndNormalizePath(rawUrlPath);

    if (!inspection.valid) {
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
        return NextResponse.next();
    }

    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    const isAuthenticated = Boolean(token && (token as any).id && !(token as any).deleted);

    if (rule.kind === "api") {
        if (!isAuthenticated) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        if (rule.roles && !rule.roles.includes(String((token as any).role || ""))) {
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
