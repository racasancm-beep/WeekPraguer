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
]);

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

export function isDisposableEmail(email: string): boolean {
    const normalized = normalizeEmail(email);
    const atIdx = normalized.lastIndexOf("@");
    if (atIdx < 1) return false;
    const domain = normalized.slice(atIdx + 1);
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
    reason?: "invalid_format" | "disposable_domain";
} {
    const normalized = normalizeEmail(email);
    if (
        !normalized ||
        normalized.length > 254 ||
        normalized.includes("..") ||
        !STRICT_EMAIL_REGEX.test(normalized)
    ) {
        return { valid: false, reason: "invalid_format" };
    }
    const [localPart, domain] = normalized.split("@");
    if (!localPart || !domain || localPart.length > 64) {
        return { valid: false, reason: "invalid_format" };
    }
    const tld = domain.split(".").pop() || "";
    if (tld.length < 2 || /^\d+$/.test(tld)) {
        return { valid: false, reason: "invalid_format" };
    }
    if (isDisposableEmail(normalized)) {
        return { valid: false, reason: "disposable_domain" };
    }
    return { valid: true };
}

export const verifiedEmailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Please enter a valid email address" }))
    .refine((val) => validateEmailSyntaxAndDomain(val).reason !== "invalid_format", {
        error: "Please enter a valid email address",
    })
    .refine((val) => !isDisposableEmail(val), {
        error: "Disposable or temporary email addresses are not allowed",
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
