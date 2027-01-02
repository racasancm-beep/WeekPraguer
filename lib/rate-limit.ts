/**
 * Shared in-memory sliding-window IP rate limiter for serverless API routes.
 * Provides a lightweight per-instance guard against single-IP bursts.
 * Pair with Vercel Firewall / Cloudflare WAF or Upstash Redis for global enforcement.
 */

export function getClientIpFromRequest(req: Request): string {
    const cfIp = req.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
    const realIp = req.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    return "unknown";
}

export interface IpRateLimiterOptions {
    windowMs: number;
    maxRequests: number;
    maxBuckets?: number;
}

export interface RateLimitResult {
    allowed: boolean;
    retryAfterSeconds: number;
}

export function createIpRateLimiter(options: IpRateLimiterOptions) {
    const { windowMs, maxRequests, maxBuckets = 500 } = options;
    const buckets = new Map<string, number[]>();

    return function checkRateLimit(ip: string): RateLimitResult {
        const now = Date.now();
        const cutoff = now - windowMs;
        const recent = (buckets.get(ip) || []).filter((ts) => ts > cutoff);

        if (recent.length >= maxRequests) {
            buckets.set(ip, recent);
            const oldest = recent[0] ?? now;
            const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
            return { allowed: false, retryAfterSeconds };
        }

        recent.push(now);
        buckets.set(ip, recent);

        if (buckets.size > maxBuckets) {
            for (const [key, timestamps] of buckets.entries()) {
                if (timestamps.every((ts) => ts <= cutoff)) {
                    buckets.delete(key);
                }
            }
        }

        return { allowed: true, retryAfterSeconds: 0 };
    };
}
