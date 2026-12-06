import { NextRequest } from "next/server";

type GeoCacheEntry = {
    location: string;
    expiresAt: number;
};

const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GEO_CACHE_MAX_ENTRIES = 1000;
const geoCache = new Map<string, GeoCacheEntry>();

function safeDecode(value: string | null | undefined): string {
    if (!value) return "";
    const trimmed = value.trim();
    if (!trimmed) return "";
    try {
        return decodeURIComponent(trimmed).trim();
    } catch {
        return trimmed;
    }
}

function formatLocation(city?: string | null, region?: string | null, country?: string | null): string | null {
    const cleanCity = (city || "").trim();
    const cleanRegion = (region || "").trim();
    const cleanCountry = (country || "").trim();

    if (cleanCity && cleanCountry) {
        return `${cleanCity}, ${cleanCountry}`;
    }
    if (cleanCity && cleanRegion) {
        return `${cleanCity}, ${cleanRegion}`;
    }
    if (cleanCity) {
        return cleanCity;
    }
    if (cleanRegion && cleanCountry) {
        return `${cleanRegion}, ${cleanCountry}`;
    }
    if (cleanCountry) {
        return cleanCountry;
    }
    if (cleanRegion) {
        return cleanRegion;
    }
    return null;
}

/**
 * Normalize raw header/DB IP strings into a clean IPv4/IPv6 string.
 */
export function normalizeIpAddress(raw?: string | null): string {
    if (!raw || typeof raw !== "string") {
        return "unknown";
    }
    let candidate = raw.split(",")[0]?.trim() || "";
    if (!candidate) {
        return "unknown";
    }
    if (candidate.startsWith("::ffff:")) {
        candidate = candidate.slice(7);
    }
    if (candidate === "::1") {
        return "127.0.0.1";
    }
    // Strip optional IPv4 :port (e.g. "203.0.113.5:54321")
    if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(candidate)) {
        candidate = candidate.split(":")[0];
    }
    // Strip optional bracketed IPv6 [::1]:port
    const bracketed = candidate.match(/^\[([^\]]+)\](?::\d+)?$/);
    if (bracketed?.[1]) {
        candidate = bracketed[1];
    }
    return candidate.slice(0, 64) || "unknown";
}

/**
 * Extract the best client IP address from reverse proxy headers.
 */
export function extractClientIp(req: NextRequest): string {
    const candidates = [
        req.headers.get("cf-connecting-ip"),
        req.headers.get("x-forwarded-for"),
        req.headers.get("x-real-ip"),
        req.headers.get("x-vercel-forwarded-for"),
    ];
    for (const raw of candidates) {
        const normalized = normalizeIpAddress(raw);
        if (normalized !== "unknown") {
            return normalized;
        }
    }
    return "unknown";
}

/**
 * Detect localhost or private RFC1918/ULA network IP addresses.
 */
export function isPrivateOrLocalIp(ip: string): boolean {
    const lower = (ip || "").trim().toLowerCase();
    if (!lower || lower === "unknown" || lower === "127.0.0.1" || lower === "::1" || lower === "localhost") {
        return true;
    }
    if (lower.startsWith("10.") || lower.startsWith("192.168.")) {
        return true;
    }
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(lower)) {
        return true;
    }
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:")) {
        return true;
    }
    return false;
}

/**
 * Read city/region/country geolocation injected by Vercel or Cloudflare edge headers.
 */
export function extractHeaderLocation(req: NextRequest): string | null {
    const vercelCity = safeDecode(req.headers.get("x-vercel-ip-city"));
    const vercelRegion = safeDecode(req.headers.get("x-vercel-ip-country-region"));
    const vercelCountry = safeDecode(req.headers.get("x-vercel-ip-country"));
    const fromVercel = formatLocation(vercelCity, vercelRegion, vercelCountry);
    if (fromVercel) {
        return fromVercel;
    }

    const cfCity = safeDecode(req.headers.get("cf-ipcity"));
    const cfRegion = safeDecode(req.headers.get("cf-region"));
    const cfCountry = safeDecode(req.headers.get("cf-ipcountry"));
    const cleanCfCountry = cfCountry.toUpperCase() === "XX" || cfCountry.toUpperCase() === "T1" ? "" : cfCountry;
    return formatLocation(cfCity, cfRegion, cleanCfCountry);
}

/**
 * Look up geographic location for a public IP with 24h in-memory caching and a 1.5s timeout.
 */
export async function lookupIpLocation(ip: string): Promise<string> {
    const cleanIp = normalizeIpAddress(ip);
    if (cleanIp === "unknown") {
        return "Unknown";
    }
    if (isPrivateOrLocalIp(cleanIp)) {
        return "Local / Dev";
    }

    const now = Date.now();
    const cached = geoCache.get(cleanIp);
    if (cached && cached.expiresAt > now) {
        return cached.location;
    }

    try {
        const res = await fetch(
            `https://ipwho.is/${encodeURIComponent(cleanIp)}?fields=success,city,region,country_code,country`,
            {
                cache: "no-store",
                signal: AbortSignal.timeout(1500),
            }
        );
        if (res.ok) {
            const data: any = await res.json().catch(() => null);
            if (data && data.success !== false) {
                const resolved =
                    formatLocation(data.city, data.region, data.country_code || data.country) || "Unknown";
                if (geoCache.size >= GEO_CACHE_MAX_ENTRIES) {
                    const firstKey = geoCache.keys().next().value;
                    if (firstKey) geoCache.delete(firstKey);
                }
                geoCache.set(cleanIp, { location: resolved, expiresAt: now + GEO_CACHE_TTL_MS });
                return resolved;
            }
        }
    } catch {
        // Never allow geo API timeouts or network errors to block pageview or stats responses
    }

    return "Unknown";
}

/**
 * Resolve location preferring zero-latency edge headers and falling back to public IP lookup.
 */
export async function resolveClientLocation(req: NextRequest, ip: string): Promise<string> {
    const headerLoc = extractHeaderLocation(req);
    if (headerLoc) {
        return headerLoc.slice(0, 128);
    }
    const lookedUp = await lookupIpLocation(ip);
    return lookedUp.slice(0, 128);
}
