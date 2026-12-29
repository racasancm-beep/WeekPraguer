import type { NextRequest } from "next/server";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function getTurnstileSecret(): string {
    return (process.env.TURNSTILE_SECRET_KEY || process.env.TURNSTILE_SECRET || "").trim();
}

function getTurnstileSiteKey(): string {
    return (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();
}

function getAllowedHostnames(): Set<string> {
    const raw = (process.env.TURNSTILE_HOSTNAMES || "").trim();
    if (raw) {
        return new Set(
            raw
                .split(",")
                .map((h) => h.trim().toLowerCase())
                .filter(Boolean)
        );
    }

    if (process.env.NODE_ENV === "production") {
        return new Set(["www.mygenieurope.com", "mygenieurope.com"]);
    }

    return new Set(["localhost", "127.0.0.1", "www.mygenieurope.com", "mygenieurope.com"]);
}

export function isTurnstileEnabled(): boolean {
    return Boolean(getTurnstileSecret() && getTurnstileSiteKey());
}

export function extractTurnstileClientIp(req: NextRequest): string | undefined {
    const cfIp = req.headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded) return forwarded;
    return undefined;
}

export async function verifyTurnstileToken(params: {
    token: unknown;
    expectedAction: string;
    req: NextRequest;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
    if (!isTurnstileEnabled()) {
        // H1-03 fix: Fail closed in production if Turnstile secrets are misconfigured
        if (process.env.NODE_ENV === "production") {
            console.error("[TURNSTILE] Missing Turnstile configuration in production.");
            return {
                ok: false,
                error: "Security verification is temporarily unavailable. Please try again later.",
            };
        }
        return { ok: true, skipped: true };
    }

    const token = typeof params.token === "string" ? params.token.trim() : "";
    if (!token || token.length > 2048) {
        return { ok: false, error: "Security verification is required. Please complete the check." };
    }

    const secret = getTurnstileSecret();
    const allowedHostnames = getAllowedHostnames();
    const remoteip = extractTurnstileClientIp(params.req);

    const formBody = new URLSearchParams({
        secret,
        response: token,
    });
    if (remoteip) {
        formBody.set("remoteip", remoteip);
    }

    try {
        const res = await fetch(SITEVERIFY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: formBody,
            signal: AbortSignal.timeout(10_000),
        });

        if (!res.ok) {
            return { ok: false, error: "Security verification failed. Please try again." };
        }

        const result = (await res.json()) as {
            success?: boolean;
            action?: string;
            hostname?: string;
        };

        const hostname = (result.hostname || "").trim().toLowerCase();
        if (
            !result.success ||
            result.action !== params.expectedAction ||
            !hostname ||
            !allowedHostnames.has(hostname)
        ) {
            return { ok: false, error: "Security verification failed. Please refresh and try again." };
        }

        return { ok: true };
    } catch {
        return { ok: false, error: "Security verification timed out. Please try again." };
    }
}
