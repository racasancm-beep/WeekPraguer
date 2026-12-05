export interface DarkerGenieStats {
    totalGeneratedCodes: number;
    pendingReferrals: number;
    confirmedReferrals: number;
    genieLevel: number; // 0 to 7
    progressToNext: number; // 0 to 9
    referralsNeededForNext: number;
    isMaxLevel: boolean;
    colorHex: string;
    levelName: string;
}

export function calculateGenieLevel(confirmedCount: number): DarkerGenieStats {
    const safeCount = Math.max(0, Number(confirmedCount) || 0);
    const genieLevel = Math.min(7, Math.floor(safeCount / 10));
    const progressToNext = safeCount % 10;
    const isMaxLevel = genieLevel >= 7;

    const colors = [
        "#008080", // Level 0: Standard Vibrant Teal
        "#006666", // Level 1: Deep Teal
        "#054e4e", // Level 2: Oceanic Dark Teal
        "#0b3c49", // Level 3: Midnight Teal-Blue
        "#142c44", // Level 4: Deep Sapphire
        "#241738", // Level 5: Dark Mystic Violet
        "#1c1524", // Level 6: Obsidian Charcoal
        "#d4af37", // Level 7: Golden Awakened Dark Genie
    ];

    const names = [
        "Genie Lumina (Level 0)",
        "Genie Întunecat I (Level 1)",
        "Genie Întunecat II (Level 2)",
        "Genie Întunecat III (Level 3)",
        "Genie Safir IV (Level 4)",
        "Genie Mistic V (Level 5)",
        "Genie Obsidian VI (Level 6)",
        "Genie Suprem de Aur VII (Level 7)",
    ];

    return {
        totalGeneratedCodes: 0,
        pendingReferrals: 0,
        confirmedReferrals: safeCount,
        genieLevel,
        progressToNext: isMaxLevel ? 10 : progressToNext,
        referralsNeededForNext: isMaxLevel ? 0 : 10 - progressToNext,
        isMaxLevel,
        colorHex: colors[genieLevel] || colors[0],
        levelName: names[genieLevel] || names[0],
    };
}

/**
 * Parses raw decoded QR string or URL into clean referral code (client-safe).
 */
export function extractReferralCode(raw: string): string {
    const trimmed = (raw || "").trim();
    if (!trimmed) return "";

    // Check if it's a URL like https://.../register?ref=MG-OWN-1234
    try {
        if (trimmed.includes("ref=")) {
            const parsedUrl = new URL(trimmed.startsWith("http") ? trimmed : `https://example.com/${trimmed}`);
            const refParam = parsedUrl.searchParams.get("ref");
            if (refParam) return refParam.trim().toUpperCase();
        }
    } catch {
        // Not a URL
    }

    // Check JSON payload
    try {
        const parsedJson = JSON.parse(trimmed);
        if (parsedJson?.code) return String(parsedJson.code).trim().toUpperCase();
        if (parsedJson?.ref) return String(parsedJson.ref).trim().toUpperCase();
    } catch {
        // Not JSON
    }

    // Direct code pattern
    return trimmed.toUpperCase();
}

export const REFERRAL_STORAGE_KEY = "mygenie_ref_code";
export const REFERRAL_COOKIE_NAME = "mygenie_ref";
export const REFERRAL_TTL_DAYS = 30;
const REFERRAL_TTL_MS = REFERRAL_TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Persists referral code in both 30-day cookie and localStorage for browse-first attribution.
 */
export function saveReferralAttribution(rawCode: string): string | null {
    const clean = extractReferralCode(rawCode);
    if (!clean || typeof window === "undefined") return null;

    try {
        document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(clean)}; max-age=${REFERRAL_TTL_DAYS * 24 * 60 * 60}; path=/; SameSite=Lax`;
    } catch {
        // ignore cookie write errors
    }

    try {
        window.localStorage.setItem(
            REFERRAL_STORAGE_KEY,
            JSON.stringify({ code: clean, savedAt: Date.now() })
        );
    } catch {
        // ignore storage errors
    }

    return clean;
}

/**
 * Reads stored referral code from localStorage (respecting 30-day TTL) or fallback cookie.
 */
export function getStoredReferralCode(): string | null {
    if (typeof window === "undefined") return null;

    try {
        const raw = window.localStorage.getItem(REFERRAL_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.code && typeof parsed.savedAt === "number") {
                if (Date.now() - parsed.savedAt <= REFERRAL_TTL_MS) {
                    return extractReferralCode(String(parsed.code));
                }
                window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
            }
        }
    } catch {
        // ignore storage errors
    }

    try {
        const cookies = document.cookie ? document.cookie.split(";") : [];
        for (const c of cookies) {
            const [name, ...rest] = c.trim().split("=");
            if (name === REFERRAL_COOKIE_NAME) {
                const decoded = decodeURIComponent(rest.join("=") || "");
                const clean = extractReferralCode(decoded);
                if (clean) return clean;
            }
        }
    } catch {
        // ignore cookie errors
    }

    return null;
}

/**
 * Clears referral attribution after registration or when an invalid code is detected.
 */
export function clearStoredReferralCode(): void {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
    } catch {
        // ignore
    }
    try {
        document.cookie = `${REFERRAL_COOKIE_NAME}=; max-age=0; path=/; SameSite=Lax`;
    } catch {
        // ignore
    }
}

/**
 * Copies text reliably via Clipboard API with hidden textarea fallback.
 */
export async function copyTextWithFallback(text: string): Promise<boolean> {
    if (!text || typeof window === "undefined") return false;
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // fallback below
    }

    try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.pointerEvents = "none";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        return ok;
    } catch {
        return false;
    }
}

/**
 * Formats a WhatsApp 1-tap share URL combining the localized invite text and personal link.
 */
export function buildWhatsAppShareUrl(url: string, inviteText: string): string {
    const cleanText = `${inviteText.trim()} ${url}`.trim();
    return `https://wa.me/?text=${encodeURIComponent(cleanText)}`;
}
