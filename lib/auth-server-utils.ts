import crypto from "crypto";
import { resolve4, resolve6, resolveMx } from "dns/promises";
import { normalizeEmail } from "./auth-validation";

export const EMAIL_VERIFY_PREFIX = "email-verify:";
export const PASSWORD_RESET_PREFIX = "password-reset:";

export function emailVerifyIdentifier(email: string): string {
    return `${EMAIL_VERIFY_PREFIX}${normalizeEmail(email)}`;
}

export function passwordResetIdentifier(email: string): string {
    return `${PASSWORD_RESET_PREFIX}${normalizeEmail(email)}`;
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

/**
 * Checks whether the email's domain has valid MX (or fallback A/AAAA) DNS records
 * so typos and nonexistent domains are rejected at verification/registration time.
 * Transient DNS timeouts/network errors fail open so legitimate signups are not blocked.
 */
export async function verifyEmailDomainHasMx(email: string): Promise<boolean> {
    const normalized = normalizeEmail(email);
    const atIdx = normalized.lastIndexOf("@");
    if (atIdx < 1) return false;
    const domain = normalized.slice(atIdx + 1);
    if (!domain) return false;

    try {
        const mxRecords = await withTimeout(resolveMx(domain), 3000);
        if (Array.isArray(mxRecords) && mxRecords.length > 0) {
            return true;
        }
    } catch (err: any) {
        const code = err?.code;
        if (code === "ENOTFOUND" || code === "ESERVFAIL" || code === "EREFUSED") {
            return false;
        }
        if (code === "ETIMEOUT" || code === "EAI_AGAIN") {
            return true;
        }
        // For ENODATA / ENOENT, fall through to check A/AAAA records
    }

    try {
        const aRecords = await withTimeout(resolve4(domain), 2000);
        if (Array.isArray(aRecords) && aRecords.length > 0) return true;
    } catch (err: any) {
        const code = err?.code;
        if (code === "ENOTFOUND") return false;
        if (code === "ETIMEOUT" || code === "EAI_AGAIN") return true;
    }

    try {
        const aaaaRecords = await withTimeout(resolve6(domain), 2000);
        if (Array.isArray(aaaaRecords) && aaaaRecords.length > 0) return true;
    } catch (err: any) {
        const code = err?.code;
        if (code === "ETIMEOUT" || code === "EAI_AGAIN") return true;
    }

    return false;
}
