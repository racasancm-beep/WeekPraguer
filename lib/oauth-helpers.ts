import crypto from "node:crypto";

export const OAUTH_INTENT_COOKIE_NAME = "mygenie_oauth_intent";
export const ALLOWED_OAUTH_ROLES = ["RENTER", "OWNER", "SERVICE_OWNER"] as const;
export type AllowedOAuthRole = (typeof ALLOWED_OAUTH_ROLES)[number];

const OAUTH_INTENT_TTL_MS = 10 * 60 * 1000; // 10 minutes

function base64UrlEncode(input: Buffer | string): string {
    const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
    return buf
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
}

function getIntentHmacSecret(): string {
    const secret = process.env.NEXTAUTH_SECRET?.trim();
    if (secret) {
        return secret;
    }
    if (process.env.NODE_ENV === "production") {
        throw new Error("NEXTAUTH_SECRET must be configured in production");
    }
    return "dev-oauth-intent-secret";
}

let cachedAppleSecret: { token: string; issuedAtSec: number } | null = null;
const APPLE_REFRESH_AFTER_SEC = 150 * 24 * 60 * 60; // Refresh before 180-day Apple max lifetime

/**
 * Returns Apple Sign In client secret:
 * - Either pre-generated APPLE_SECRET
 * - Or dynamically signed ES256 JWT from APPLE_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY
 */
export function generateAppleClientSecret(): string | null {
    const directSecret = process.env.APPLE_SECRET?.trim();
    if (directSecret) {
        return directSecret;
    }

    const clientId = process.env.APPLE_ID?.trim();
    const teamId = process.env.APPLE_TEAM_ID?.trim();
    const keyId = process.env.APPLE_KEY_ID?.trim();
    const rawPrivateKey = process.env.APPLE_PRIVATE_KEY?.trim();

    if (!clientId || !teamId || !keyId || !rawPrivateKey) {
        return null;
    }

    try {
        const now = Math.floor(Date.now() / 1000);
        if (cachedAppleSecret && now - cachedAppleSecret.issuedAtSec < APPLE_REFRESH_AFTER_SEC) {
            return cachedAppleSecret.token;
        }

        const privateKey = rawPrivateKey.replace(/\\n/g, "\n");
        const exp = now + 180 * 24 * 60 * 60; // 180 days (Apple max lifetime)

        const header = base64UrlEncode(JSON.stringify({ alg: "ES256", kid: keyId }));
        const payload = base64UrlEncode(
            JSON.stringify({
                iss: teamId,
                iat: now,
                exp,
                aud: "https://appleid.apple.com",
                sub: clientId,
            })
        );

        const signingInput = `${header}.${payload}`;
        const signature = crypto.sign("sha256", Buffer.from(signingInput, "utf8"), {
            key: privateKey,
            dsaEncoding: "ieee-p1363",
        });

        const token = `${signingInput}.${base64UrlEncode(signature)}`;
        cachedAppleSecret = { token, issuedAtSec: now };
        return token;
    } catch (err) {
        console.error("[APPLE OAUTH SECRET ERROR]: Failed to sign ES256 client secret:", err);
        return null;
    }
}

export function getConfiguredOAuthProviders(): { google: boolean; apple: boolean; facebook: boolean } {
    const google = Boolean(
        process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
    );
    const apple = Boolean(process.env.APPLE_ID?.trim() && generateAppleClientSecret());
    const facebook = Boolean(
        process.env.FACEBOOK_CLIENT_ID?.trim() && process.env.FACEBOOK_CLIENT_SECRET?.trim()
    );
    return { google, apple, facebook };
}

export interface OAuthIntentData {
    role: AllowedOAuthRole;
    referralCode?: string;
}

export function signOAuthIntentPayload(payload: OAuthIntentData): string {
    const safeRole: AllowedOAuthRole = ALLOWED_OAUTH_ROLES.includes(payload.role)
        ? payload.role
        : "RENTER";
    const body = base64UrlEncode(
        JSON.stringify({
            role: safeRole,
            referralCode: payload.referralCode?.trim() || undefined,
            exp: Date.now() + OAUTH_INTENT_TTL_MS,
        })
    );
    const sig = crypto
        .createHmac("sha256", getIntentHmacSecret())
        .update(body)
        .digest("hex");
    return `${body}.${sig}`;
}

export function verifyOAuthIntentPayload(
    token: string | undefined
): OAuthIntentData | null {
    if (!token || typeof token !== "string") return null;
    const dotIndex = token.indexOf(".");
    if (dotIndex <= 0) return null;

    const body = token.slice(0, dotIndex);
    const sig = token.slice(dotIndex + 1);
    if (!body || !sig) return null;

    const expectedSig = crypto
        .createHmac("sha256", getIntentHmacSecret())
        .update(body)
        .digest("hex");

    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    try {
        const padded = body.replace(/-/g, "+").replace(/_/g, "/");
        const parsed = JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
        if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
            return null;
        }
        if (!ALLOWED_OAUTH_ROLES.includes(parsed.role)) {
            return null;
        }
        return {
            role: parsed.role,
            referralCode:
                typeof parsed.referralCode === "string" && parsed.referralCode.trim()
                    ? parsed.referralCode.trim()
                    : undefined,
        };
    } catch {
        return null;
    }
}
