import crypto from "crypto";
import { resolveMx } from "dns/promises";
import { normalizeEmail, validateEmailSyntaxAndDomain } from "./auth-validation";

export const EMAIL_VERIFY_PREFIX = "email-verify:";
export const PASSWORD_RESET_PREFIX = "password-reset:";
export const MAGIC_LOGIN_PREFIX = "magic-login:";
export const MAGIC_LOGIN_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours

export function emailVerifyIdentifier(email: string): string {
    return `${EMAIL_VERIFY_PREFIX}${normalizeEmail(email)}`;
}

export function passwordResetIdentifier(email: string): string {
    return `${PASSWORD_RESET_PREFIX}${normalizeEmail(email)}`;
}

export function sanitizeInternalRedirectPath(path: string, fallback: string = "/portal"): string {
    const trimmed = String(path || "").trim();
    if (
        !trimmed.startsWith("/") ||
        trimmed.startsWith("//") ||
        trimmed.includes("\r") ||
        trimmed.includes("\n") ||
        trimmed.includes("|") ||
        trimmed.startsWith("/admin")
    ) {
        return fallback;
    }
    return trimmed;
}

export function magicLoginIdentifier(userId: string, targetPath: string): string {
    return `${MAGIC_LOGIN_PREFIX}${userId}|${sanitizeInternalRedirectPath(targetPath)}`;
}

export function parseMagicLoginIdentifier(
    identifier: string
): { userId: string; targetPath: string } | null {
    if (!identifier.startsWith(MAGIC_LOGIN_PREFIX)) {
        return null;
    }
    const rest = identifier.slice(MAGIC_LOGIN_PREFIX.length);
    const sepIndex = rest.indexOf("|");
    if (sepIndex <= 0) {
        return null;
    }
    const userId = rest.slice(0, sepIndex).trim();
    const rawTarget = rest.slice(sepIndex + 1);
    if (!userId) {
        return null;
    }
    return {
        userId,
        targetPath: sanitizeInternalRedirectPath(rawTarget),
    };
}

export function hashToken(rawToken: string): string {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOtpCode(): string {
    return crypto.randomInt(100000, 1000000).toString();
}

export function generateResetToken(): string {
    return crypto.randomBytes(32).toString("hex");
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            const err: any = new Error("DNS lookup timed out");
            err.code = "ETIMEOUT";
            reject(err);
        }, ms);
        promise.then(
            (val) => {
                clearTimeout(timer);
                resolve(val);
            },
            (err) => {
                clearTimeout(timer);
                reject(err);
            }
        );
    });
}

const DOMAIN_MX_CACHE = new Map<string, { valid: boolean; expiresAt: number }>();
const DOMAIN_MX_TTL_MS = 10 * 60 * 1000; // 10 minutes

async function checkDomainMxViaDoh(domain: string): Promise<boolean | null> {
    try {
        const res = await fetch(
            `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=MX`,
            {
                headers: { Accept: "application/dns-json" },
                signal: AbortSignal.timeout(2500),
                cache: "no-store",
            }
        );
        if (!res.ok) return null;
        const data: any = await res.json();
        // Status 3 = NXDOMAIN
        if (data?.Status === 3 || data?.Status === 2) {
            return false;
        }
        const answers: any[] = Array.isArray(data?.Answer) ? data.Answer : [];
        const mxAnswers = answers.filter((a) => a?.type === 15 && typeof a?.data === "string");
        if (mxAnswers.length === 0) return false;
        return mxAnswers.some((a) => {
            const parts = String(a.data).trim().split(/\s+/);
            const exchange = (parts[1] || "").replace(/\.$/, "").trim();
            return exchange.length > 0;
        });
    } catch {
        return null;
    }
}

/**
 * Verifies that an email address passes syntax/typo/disposable rules AND
 * that its domain has at least one real (non-null) DNS MX record capable of receiving mail.
 */
export async function verifyEmailDomainHasMx(email: string): Promise<boolean> {
    const syntax = validateEmailSyntaxAndDomain(email);
    if (!syntax.valid || !syntax.domain) {
        return false;
    }
    const domain = syntax.domain;

    const now = Date.now();
    const cached = DOMAIN_MX_CACHE.get(domain);
    if (cached && cached.expiresAt > now) {
        return cached.valid;
    }

    const remember = (valid: boolean) => {
        if (DOMAIN_MX_CACHE.size > 1000) {
            DOMAIN_MX_CACHE.clear();
        }
        DOMAIN_MX_CACHE.set(domain, { valid, expiresAt: now + DOMAIN_MX_TTL_MS });
        return valid;
    };

    try {
        const mxRecords = await withTimeout(resolveMx(domain), 2500);
        const hasRealMx =
            Array.isArray(mxRecords) &&
            mxRecords.some((r) => {
                const ex = String(r?.exchange || "").replace(/\.$/, "").trim();
                return ex.length > 0;
            });
        return remember(hasRealMx);
    } catch (err: any) {
        const code = err?.code;
        if (
            code === "ENOTFOUND" ||
            code === "ENODATA" ||
            code === "ENOENT" ||
            code === "ESERVFAIL" ||
            code === "EREFUSED"
        ) {
            return remember(false);
        }

        // On local UDP DNS timeout, verify over Cloudflare DNS-over-HTTPS before failing open
        const dohResult = await checkDomainMxViaDoh(domain);
        if (typeof dohResult === "boolean") {
            return remember(dohResult);
        }

        return true;
    }
}
