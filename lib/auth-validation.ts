import { z } from "zod";

export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
    "mailinator.com",
    "guerrillamail.com",
    "guerrillamail.info",
    "guerrillamail.net",
    "guerrillamail.org",
    "sharklasers.com",
    "10minutemail.com",
    "10minutemail.net",
    "tempmail.com",
    "temp-mail.org",
    "temp-mail.io",
    "yopmail.com",
    "yopmail.fr",
    "yopmail.net",
    "throwawaymail.com",
    "trashmail.com",
    "trashmail.net",
    "getnada.com",
    "nada.email",
    "maildrop.cc",
    "dispostable.com",
    "fakeinbox.com",
    "mohmal.com",
    "mintemail.com",
    "emailondeck.com",
    "burnermail.io",
    "mailnesia.com",
    "spamgourmet.com",
    "tempr.email",
    "moakt.com",
    "anonbox.net",
    "mytemp.email",
    "example.com",
    "example.org",
    "example.net",
    "test.com",
    "invalid.com",
    "domain.com",
    "yourdomain.com",
    "exemplu.ro",
    "exemplu.com",
]);

export const DOMAIN_TYPO_SUGGESTIONS: Record<string, string> = {
    "gmial.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gmal.com": "gmail.com",
    "gnail.com": "gmail.com",
    "gmai.com": "gmail.com",
    "gimail.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "gmail.con": "gmail.com",
    "gmail.cmo": "gmail.com",
    "gmail.cm": "gmail.com",
    "gmail.co": "gmail.com",
    "gmail.comm": "gmail.com",
    "gmail.om": "gmail.com",
    "gmail.ocm": "gmail.com",
    "gmail.ro": "gmail.com",
    "yaho.com": "yahoo.com",
    "yhoo.com": "yahoo.com",
    "yaoo.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "yahoo.con": "yahoo.com",
    "yahoo.cmo": "yahoo.com",
    "yahoo.cm": "yahoo.com",
    "yahoo.comm": "yahoo.com",
    "yahoo.om": "yahoo.com",
    "yaho.ro": "yahoo.ro",
    "outlok.com": "outlook.com",
    "outllok.com": "outlook.com",
    "oulook.com": "outlook.com",
    "outlook.con": "outlook.com",
    "outlook.cmo": "outlook.com",
    "outlook.cm": "outlook.com",
    "hotmal.com": "hotmail.com",
    "hotmai.com": "hotmail.com",
    "homail.com": "hotmail.com",
    "hotmial.com": "hotmail.com",
    "hotmail.con": "hotmail.com",
    "hotmail.cmo": "hotmail.com",
    "hotmail.cm": "hotmail.com",
    "iclod.com": "icloud.com",
    "icoud.com": "icloud.com",
    "icloud.con": "icloud.com",
    "icloud.cmo": "icloud.com",
    "icloud.cm": "icloud.com",
    "protonmal.com": "protonmail.com",
    "protonmail.con": "protonmail.com",
};

export type EmailValidationReason =
    | "invalid_format"
    | "invalid_domain"
    | "typo_domain"
    | "disposable_domain"
    | "no_mx";

export type SupportedPlatformLang = "ro" | "en" | "hu" | "de";

export function normalizePlatformLang(lang?: string | null): SupportedPlatformLang {
    const clean = String(lang || "").trim().toLowerCase().slice(0, 2);
    if (clean === "en" || clean === "hu" || clean === "de" || clean === "ro") {
        return clean;
    }
    return "ro";
}

export function getEmailDomainErrorMessage(
    langInput: string | null | undefined,
    reason: EmailValidationReason,
    opts?: { domain?: string; suggestedDomain?: string }
): string {
    const lang = normalizePlatformLang(langInput);
    const domain = opts?.domain || "";
    const suggested = opts?.suggestedDomain || "";

    if (lang === "en") {
        switch (reason) {
            case "typo_domain":
                return suggested
                    ? `The email domain "@${domain}" is incorrect. Did you mean "@${suggested}"?`
                    : `The email domain "@${domain}" is incorrect. Please check and fix it.`;
            case "disposable_domain":
                return "Temporary, disposable, or placeholder email domains are not allowed.";
            case "invalid_domain":
            case "no_mx":
                return domain
                    ? `The domain "@${domain}" is invalid or cannot receive emails. Please fix the domain to continue.`
                    : "The email domain is invalid or cannot receive emails. Please fix it to continue.";
            case "invalid_format":
            default:
                return "Please enter a valid email address with a complete domain (e.g. name@gmail.com).";
        }
    }

    if (lang === "hu") {
        switch (reason) {
            case "typo_domain":
                return suggested
                    ? `Az email-domain („@${domain}”) hibás. Erre gondoltál: „@${suggested}”?`
                    : `Az email-domain („@${domain}”) hibás. Kérjük, javítsd a folytatáshoz.`;
            case "disposable_domain":
                return "Ideiglenes vagy teszt email-domainek nem engedélyezettek.";
            case "invalid_domain":
            case "no_mx":
                return domain
                    ? `A(z) „@${domain}” domain nem érvényes vagy nem tud emaileket fogadni. Kérjük, javítsd a folytatáshoz.`
                    : "Az email-domain nem érvényes. Kérjük, javítsd a folytatáshoz.";
            case "invalid_format":
            default:
                return "Kérjük, adj meg egy érvényes email-címet teljes domainnel (pl. nev@gmail.com).";
        }
    }

    if (lang === "de") {
        switch (reason) {
            case "typo_domain":
                return suggested
                    ? `Die E-Mail-Domain „@${domain}“ ist fehlerhaft. Meintest du „@${suggested}“?`
                    : `Die E-Mail-Domain „@${domain}“ ist fehlerhaft. Bitte korrigiere sie.`;
            case "disposable_domain":
                return "Temporäre oder Platzhalter-E-Mail-Domains sind nicht erlaubt.";
            case "invalid_domain":
            case "no_mx":
                return domain
                    ? `Die Domain „@${domain}“ ist ungültig oder kann keine E-Mails empfangen. Bitte korrigiere sie, um fortzufahren.`
                    : "Die E-Mail-Domain ist ungültig. Bitte korrigiere sie, um fortzufahren.";
            case "invalid_format":
            default:
                return "Bitte gib eine gültige E-Mail-Adresse mit vollständiger Domain ein (z. B. name@gmail.com).";
        }
    }

    // Default: Romanian ("ro")
    switch (reason) {
        case "typo_domain":
            return suggested
                ? `Domeniul „@${domain}” nu este corect. Ai vrut să scrii „@${suggested}”?`
                : `Domeniul „@${domain}” nu este corect. Verifică și corectează domeniul pentru a continua.`;
        case "disposable_domain":
            return "Domeniile de email temporare sau de test nu sunt permise.";
        case "invalid_domain":
        case "no_mx":
            return domain
                ? `Domeniul „@${domain}” nu există sau nu poate primi emailuri. Corectează domeniul pentru a continua.`
                : "Domeniul adresei de email nu este valid. Corectează domeniul pentru a continua.";
        case "invalid_format":
        default:
            return "Te rugăm să introduci o adresă de email validă cu domeniu complet (ex. nume@gmail.com).";
    }
}

export type PasswordRuleId =
    | "minLength"
    | "uppercase"
    | "lowercase"
    | "number"
    | "special";

export interface PasswordRule {
    id: PasswordRuleId;
    labelKey: string;
    test: (password: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
    {
        id: "minLength",
        labelKey: "auth.passwordRuleMinLength",
        test: (pw) => pw.length >= 8 && pw.length <= 128,
    },
    {
        id: "uppercase",
        labelKey: "auth.passwordRuleUppercase",
        test: (pw) => /[A-Z]/.test(pw),
    },
    {
        id: "lowercase",
        labelKey: "auth.passwordRuleLowercase",
        test: (pw) => /[a-z]/.test(pw),
    },
    {
        id: "number",
        labelKey: "auth.passwordRuleNumber",
        test: (pw) => /[0-9]/.test(pw),
    },
    {
        id: "special",
        labelKey: "auth.passwordRuleSpecial",
        test: (pw) => /[^A-Za-z0-9]/.test(pw),
    },
];

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

export function extractEmailDomain(email: string): string {
    const normalized = normalizeEmail(email);
    const atIdx = normalized.lastIndexOf("@");
    if (atIdx < 1) return "";
    return normalized.slice(atIdx + 1);
}

export function getSuggestedTypoDomain(domain: string): string | undefined {
    const clean = domain.trim().toLowerCase();
    return DOMAIN_TYPO_SUGGESTIONS[clean];
}

export function isDisposableEmail(email: string): boolean {
    const domain = extractEmailDomain(email);
    if (!domain) return false;
    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
    for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
        if (domain.endsWith(`.${blocked}`)) {
            return true;
        }
    }
    return false;
}

const STRICT_EMAIL_REGEX =
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function validateEmailSyntaxAndDomain(email: string): {
    valid: boolean;
    reason?: "invalid_format" | "invalid_domain" | "typo_domain" | "disposable_domain";
    domain?: string;
    suggestedDomain?: string;
} {
    const normalized = normalizeEmail(email);
    if (!normalized || normalized.length > 254 || normalized.includes("..")) {
        return { valid: false, reason: "invalid_format" };
    }

    const parts = normalized.split("@");
    if (parts.length !== 2) {
        return { valid: false, reason: "invalid_format" };
    }
    const [localPart, domain] = parts;
    if (!localPart || !domain || localPart.length > 64 || domain.length > 253) {
        return { valid: false, reason: "invalid_format" };
    }
    if (localPart.startsWith(".") || localPart.endsWith(".")) {
        return { valid: false, reason: "invalid_format" };
    }

    if (!domain.includes(".") || !STRICT_EMAIL_REGEX.test(normalized)) {
        return { valid: false, reason: domain.includes(".") ? "invalid_domain" : "invalid_format", domain };
    }

    const labels = domain.split(".");
    if (labels.some((lbl) => !lbl || lbl.length > 63 || lbl.startsWith("-") || lbl.endsWith("-"))) {
        return { valid: false, reason: "invalid_domain", domain };
    }

    const tld = labels[labels.length - 1] || "";
    const validTld = /^[a-z]{2,24}$/i.test(tld) || /^xn--[a-z0-9]{2,20}$/i.test(tld);
    if (!validTld) {
        return { valid: false, reason: "invalid_domain", domain };
    }

    const suggestedDomain = getSuggestedTypoDomain(domain);
    if (suggestedDomain) {
        return {
            valid: false,
            reason: "typo_domain",
            domain,
            suggestedDomain,
        };
    }

    if (isDisposableEmail(normalized)) {
        return { valid: false, reason: "disposable_domain", domain };
    }

    return { valid: true, domain };
}

export const verifiedEmailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Please enter a valid email address" }))
    .refine((val) => validateEmailSyntaxAndDomain(val).valid, {
        error: "Please enter a valid email address with a valid domain",
    });

export const strongPasswordSchema = z
    .string()
    .min(8, { error: "Password must be at least 8 characters" })
    .max(128, { error: "Password must be at most 128 characters" })
    .refine((pw) => /[A-Z]/.test(pw), {
        error: "Password must include at least one uppercase letter",
    })
    .refine((pw) => /[a-z]/.test(pw), {
        error: "Password must include at least one lowercase letter",
    })
    .refine((pw) => /[0-9]/.test(pw), {
        error: "Password must include at least one number",
    })
    .refine((pw) => /[^A-Za-z0-9]/.test(pw), {
        error: "Password must include at least one special character",
    });

export function evaluatePasswordStrength(password: string): {
    valid: boolean;
    checks: Record<PasswordRuleId, boolean>;
    passedCount: number;
} {
    const checks: Record<PasswordRuleId, boolean> = {
        minLength: false,
        uppercase: false,
        lowercase: false,
        number: false,
        special: false,
    };
    let passedCount = 0;
    for (const rule of PASSWORD_RULES) {
        const passed = rule.test(password);
        checks[rule.id] = passed;
        if (passed) passedCount += 1;
    }
    return {
        valid: passedCount === PASSWORD_RULES.length,
        checks,
        passedCount,
    };
}
