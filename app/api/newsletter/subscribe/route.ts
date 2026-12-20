import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isCloudflareD1Configured } from "@/lib/cloudflare-d1";
import { extractClientIp, subscribeNewsletter } from "@/lib/newsletter";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
    getEmailDomainErrorMessage,
    normalizeEmail,
    validateEmailSyntaxAndDomain,
} from "@/lib/auth-validation";
import { verifyEmailDomainHasMx } from "@/lib/auth-server-utils";
import { resolveRequestEmailLang } from "@/lib/email-i18n";

const subscribeSchema = z.object({
    email: z.string().trim().email("Invalid email address").max(255),
    marketingConsent: z.literal(true, {
        error: "Marketing consent is required",
    }),
    privacyAcknowledged: z.literal(true, {
        error: "Privacy Policy acknowledgement is required",
    }),
    language: z.string().trim().max(10).optional(),
});

export async function POST(req: NextRequest) {
    try {
        if (!isCloudflareD1Configured()) {
            return NextResponse.json(
                {
                    error: "Newsletter storage (Cloudflare D1) is not configured yet.",
                    code: "D1_NOT_CONFIGURED",
                },
                { status: 503 }
            );
        }

        const body = await req.json();

        const turnstileCheck = await verifyTurnstileToken({
            token: body?.turnstileToken,
            expectedAction: "newsletter",
            req,
        });
        if (!turnstileCheck.ok) {
            return NextResponse.json(
                {
                    error: turnstileCheck.error || "Security verification failed",
                    code: "TURNSTILE_FAILED",
                },
                { status: 403 }
            );
        }

        const parsed = subscribeSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid input" },
                { status: 400 }
            );
        }

        const reqLang = resolveRequestEmailLang(req, parsed.data.language);
        const normalizedEmail = normalizeEmail(parsed.data.email);
        const syntaxCheck = validateEmailSyntaxAndDomain(normalizedEmail);
        if (!syntaxCheck.valid) {
            return NextResponse.json(
                {
                    error: getEmailDomainErrorMessage(reqLang, syntaxCheck.reason || "invalid_format", {
                        domain: syntaxCheck.domain,
                        suggestedDomain: syntaxCheck.suggestedDomain,
                    }),
                    code: "INVALID_EMAIL_DOMAIN",
                },
                { status: 400 }
            );
        }

        const hasMx = await verifyEmailDomainHasMx(normalizedEmail);
        if (!hasMx) {
            return NextResponse.json(
                {
                    error: getEmailDomainErrorMessage(reqLang, "no_mx", {
                        domain: syntaxCheck.domain,
                    }),
                    code: "INVALID_EMAIL_DOMAIN",
                },
                { status: 400 }
            );
        }

        const ipAddress = extractClientIp(req);
        const result = await subscribeNewsletter({
            email: parsed.data.email,
            ipAddress,
            language: parsed.data.language,
            originFallback: req.nextUrl.origin,
            source: "Website Footer",
        });

        return NextResponse.json({
            success: true,
            status: result.status,
        });
    } catch (err: any) {
        console.error("[NEWSLETTER SUBSCRIBE ERROR]:", err);
        return NextResponse.json(
            { error: err?.message || "Failed to process subscription" },
            { status: 500 }
        );
    }
}
