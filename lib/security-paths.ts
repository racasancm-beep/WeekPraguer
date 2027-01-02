export interface PathSecurityInspection {
    valid: boolean;
    reason?: string;
    normalizedPath: string;
    lowerPath: string;
}

const DOUBLE_ENCODED_PATTERN = /%25[0-9a-f]{2}/i;
const INVALID_PERCENT_PATTERN = /%(?![0-9a-f]{2})/i;
const NULL_BYTE_PATTERN = /%00|\0/i;

/**
 * Normalizes a request pathname and detects malformed encodings, double-encoding,
 * backslashes, null bytes, and dot-segment path traversal attempts.
 */
export function inspectAndNormalizePath(rawPath: string): PathSecurityInspection {
    const raw = String(rawPath || "/");

    if (NULL_BYTE_PATTERN.test(raw)) {
        return { valid: false, reason: "null_byte", normalizedPath: "/", lowerPath: "/" };
    }

    if (raw.includes("\\") || /%5c/i.test(raw)) {
        return { valid: false, reason: "backslash", normalizedPath: "/", lowerPath: "/" };
    }

    if (DOUBLE_ENCODED_PATTERN.test(raw)) {
        return { valid: false, reason: "double_encoding", normalizedPath: "/", lowerPath: "/" };
    }

    if (INVALID_PERCENT_PATTERN.test(raw)) {
        return { valid: false, reason: "invalid_encoding", normalizedPath: "/", lowerPath: "/" };
    }

    let decoded = raw;
    try {
        decoded = decodeURIComponent(raw);
    } catch {
        return { valid: false, reason: "decode_error", normalizedPath: "/", lowerPath: "/" };
    }

    // Re-check after a single decode pass for hidden traversal, backslashes, or nested encoding
    if (
        NULL_BYTE_PATTERN.test(decoded) ||
        decoded.includes("\\") ||
        /%[0-9a-f]{2}/i.test(decoded)
    ) {
        return { valid: false, reason: "nested_encoding_or_backslash", normalizedPath: "/", lowerPath: "/" };
    }

    const segments = decoded.split("/");
    for (const seg of segments) {
        if (seg === "." || seg === "..") {
            return { valid: false, reason: "dot_segment_traversal", normalizedPath: "/", lowerPath: "/" };
        }
    }

    const collapsed = "/" + segments.filter(Boolean).join("/");
    const normalizedPath = collapsed === "/" ? "/" : collapsed;

    return {
        valid: true,
        normalizedPath,
        lowerPath: normalizedPath.toLowerCase(),
    };
}

export function matchesRoutePrefix(lowerPath: string, prefix: string): boolean {
    const cleanPrefix = prefix.toLowerCase();
    return lowerPath === cleanPrefix || lowerPath.startsWith(`${cleanPrefix}/`);
}

export type RouteProtectionRule =
    | { kind: "public" }
    | { kind: "page"; roles?: string[] }
    | { kind: "api"; roles?: string[] };

/**
 * Classifies every normalized lowercase path for middleware defense-in-depth.
 * Keep in sync with server-side layout/API guards.
 */
export function classifyRouteProtection(lowerPath: string, method: string = "GET"): RouteProtectionRule {
    // 1. Protected API routes
    if (matchesRoutePrefix(lowerPath, "/api/admin")) {
        return { kind: "api", roles: ["ADMIN"] };
    }
    if (matchesRoutePrefix(lowerPath, "/api/owner")) {
        return { kind: "api", roles: ["OWNER", "SERVICE_OWNER", "ADMIN"] };
    }
    if (matchesRoutePrefix(lowerPath, "/api/maps/reverse")) {
        return { kind: "api", roles: ["OWNER", "SERVICE_OWNER", "ADMIN"] };
    }
    if (matchesRoutePrefix(lowerPath, "/api/renter")) {
        return { kind: "api" };
    }
    if (
        matchesRoutePrefix(lowerPath, "/api/chat") ||
        matchesRoutePrefix(lowerPath, "/api/uploads") ||
        matchesRoutePrefix(lowerPath, "/api/user") ||
        matchesRoutePrefix(lowerPath, "/api/ai") ||
        matchesRoutePrefix(lowerPath, "/api/bookings") ||
        matchesRoutePrefix(lowerPath, "/api/referrals/my-code") ||
        matchesRoutePrefix(lowerPath, "/api/analytics")
    ) {
        return { kind: "api" };
    }
    if (matchesRoutePrefix(lowerPath, "/api/spaces") && method.toUpperCase() !== "GET") {
        // Space mutations require auth (specific role/ownership checked in handler)
        return { kind: "api" };
    }
    if (matchesRoutePrefix(lowerPath, "/api/reviews") && method.toUpperCase() === "POST") {
        return { kind: "api" };
    }
    if (matchesRoutePrefix(lowerPath, "/api/support/public-inquiry") && method.toUpperCase() === "GET") {
        return { kind: "api", roles: ["ADMIN"] };
    }
    if (matchesRoutePrefix(lowerPath, "/api/support/public-inquiry/") && method.toUpperCase() === "PATCH") {
        return { kind: "api", roles: ["ADMIN"] };
    }

    // 2. Protected UI pages
    if (matchesRoutePrefix(lowerPath, "/admin")) {
        return { kind: "page", roles: ["ADMIN"] };
    }
    if (matchesRoutePrefix(lowerPath, "/owner")) {
        return { kind: "page", roles: ["OWNER", "SERVICE_OWNER", "ADMIN"] };
    }
    if (
        matchesRoutePrefix(lowerPath, "/dashboard") ||
        matchesRoutePrefix(lowerPath, "/portal") ||
        matchesRoutePrefix(lowerPath, "/messages") ||
        matchesRoutePrefix(lowerPath, "/onboarding") ||
        matchesRoutePrefix(lowerPath, "/bookings")
    ) {
        return { kind: "page" };
    }

    return { kind: "public" };
}
