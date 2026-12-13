export const COOKIE_POLICY_VERSION = "1.0.0";
export const CONSENT_COOKIE_NAME = "mygenie_cookie_consent";
export const CONSENT_STORAGE_KEY = "mygenie_cookie_consent_v1";

export type CookieCategoryKey = "necessary" | "functional" | "analytics" | "marketing" | "referral";

export interface CookieCategories {
    necessary: true;
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
    referral: boolean;
}

export type ConsentStatus = "ACCEPTED_ALL" | "REJECTED_NON_ESSENTIAL" | "CUSTOM";

export interface StoredCookieConsent {
    version: string;
    visitorId: string;
    consentStatus: ConsentStatus;
    categories: CookieCategories;
    updatedAt: string;
}

export const DEFAULT_COOKIE_CATEGORIES: CookieCategories = {
    necessary: true,
    functional: false,
    analytics: false,
    marketing: false,
    referral: false,
};

export const ALL_ACCEPTED_CATEGORIES: CookieCategories = {
    necessary: true,
    functional: true,
    analytics: true,
    marketing: true,
    referral: true,
};

let inMemoryVisitorId: string | null = null;

function generateVisitorId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return `mgv_${crypto.randomUUID()}`;
    }
    return `mgv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateVisitorId(): string {
    const existing = readStoredConsent();
    if (existing?.visitorId) {
        inMemoryVisitorId = existing.visitorId;
        return existing.visitorId;
    }
    if (!inMemoryVisitorId) {
        inMemoryVisitorId = generateVisitorId();
    }
    return inMemoryVisitorId;
}

export function normalizeCategories(input?: Partial<CookieCategories> | null): CookieCategories {
    return {
        necessary: true,
        functional: Boolean(input?.functional),
        analytics: Boolean(input?.analytics),
        marketing: Boolean(input?.marketing),
        referral: Boolean(input?.referral),
    };
}

export function parseConsentCookieValue(rawValue: string | undefined | null): StoredCookieConsent | null {
    if (!rawValue) return null;
    try {
        let decoded = rawValue.startsWith("{") ? rawValue : decodeURIComponent(rawValue);
        if (!decoded.startsWith("{") && decoded.includes("%7B")) {
            decoded = decodeURIComponent(decoded);
        }
        const parsed = JSON.parse(decoded);
        if (!parsed || typeof parsed !== "object" || typeof parsed.version !== "string") {
            return null;
        }
        return {
            version: parsed.version,
            visitorId: typeof parsed.visitorId === "string" ? parsed.visitorId : "",
            consentStatus:
                parsed.consentStatus === "ACCEPTED_ALL" ||
                parsed.consentStatus === "REJECTED_NON_ESSENTIAL" ||
                parsed.consentStatus === "CUSTOM"
                    ? parsed.consentStatus
                    : "CUSTOM",
            categories: normalizeCategories(parsed.categories),
            updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
        };
    } catch {
        return null;
    }
}

function readCookieByName(name: string): string | null {
    if (typeof document === "undefined") return null;
    const prefix = `${name}=`;
    const parts = document.cookie.split(";");
    for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.startsWith(prefix)) {
            return trimmed.slice(prefix.length);
        }
    }
    return null;
}

export function readStoredConsent(): StoredCookieConsent | null {
    if (typeof window === "undefined") return null;

    const fromCookie = parseConsentCookieValue(readCookieByName(CONSENT_COOKIE_NAME));
    if (fromCookie) {
        return fromCookie;
    }

    try {
        const fromStorage = window.localStorage.getItem(CONSENT_STORAGE_KEY);
        if (fromStorage) {
            return parseConsentCookieValue(fromStorage);
        }
    } catch {
        // Ignore storage access errors
    }
    return null;
}

export function isConsentCurrent(stored: StoredCookieConsent | null): boolean {
    return Boolean(stored && stored.version === COOKIE_POLICY_VERSION);
}

export function hasCookieConsent(category: CookieCategoryKey): boolean {
    if (category === "necessary") return true;
    const stored = readStoredConsent();
    if (!isConsentCurrent(stored)) return false;
    return Boolean(stored?.categories?.[category]);
}

function deleteClientCookie(cookieName: string): void {
    if (typeof document === "undefined") return;
    document.cookie = `${cookieName}=; Path=/; Max-Age=0; SameSite=Lax`;
    if (typeof window !== "undefined" && window.location.hostname.includes(".")) {
        document.cookie = `${cookieName}=; Path=/; Domain=.${window.location.hostname}; Max-Age=0; SameSite=Lax`;
    }
}

export function clearNonEssentialCookies(categories: CookieCategories): void {
    if (typeof window === "undefined") return;

    if (!categories.functional) {
        try {
            window.localStorage.removeItem("tido_language");
        } catch {
            // Ignore storage errors
        }
        deleteClientCookie("tido_language");
        deleteClientCookie("mg_currency");
    }

    if (!categories.analytics) {
        deleteClientCookie("_ga");
        deleteClientCookie("_gid");
        deleteClientCookie("_gat");
    }

    if (!categories.marketing) {
        deleteClientCookie("_fbp");
        deleteClientCookie("_gcl_au");
    }

    if (!categories.referral) {
        deleteClientCookie("mg_ref_track");
        try {
            window.localStorage.removeItem("mg_ref_track");
        } catch {
            // Ignore storage errors
        }
    }
}

export function writeClientConsentCookie(stored: StoredCookieConsent): void {
    if (typeof document === "undefined") return;
    const serialized = encodeURIComponent(JSON.stringify(stored));
    const maxAge = 60 * 60 * 24 * 365; // 12 months
    const secureFlag = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CONSENT_COOKIE_NAME}=${serialized}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secureFlag}`;

    try {
        window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(stored));
    } catch {
        // Ignore storage errors
    }

    clearNonEssentialCookies(stored.categories);

    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("mygenie:cookie-consent-updated", { detail: stored }));
    }
}

/**
 * Clears stored cookie consent on explicit logout so the cookie prompt / icon
 * is shown again the next time the user accesses the platform after signing out.
 */
export function resetCookieConsentOnLogout(): void {
    if (typeof window === "undefined") return;
    deleteClientCookie(CONSENT_COOKIE_NAME);
    try {
        window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
    window.dispatchEvent(new CustomEvent("mygenie:cookie-consent-reset"));
}
