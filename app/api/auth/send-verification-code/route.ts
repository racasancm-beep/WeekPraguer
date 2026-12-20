import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
    getEmailDomainErrorMessage,
    isDisposableEmail,
    normalizeEmail,
    validateEmailSyntaxAndDomain,
    verifiedEmailSchema,
} from "@/lib/auth-validation";
import {
    emailVerifyIdentifier,
    generateOtpCode,
    hashToken,
    verifyEmailDomainHasMx,
} from "@/lib/auth-server-utils";
import { isEmailServiceConfigured, sendEmail } from "@/lib/email-service";
import { buildAuthOtpEmail, resolveRequestEmailLang } from "@/lib/email-i18n";
import { verifyTurnstileToken } from "@/lib/turnstile";

const OTP_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const sendCodeSchema = z.object({
    email: verifiedEmailSchema,
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const turnstileCheck = await verifyTurnstileToken({
            token: body?.turnstileToken,
            expectedAction: body?.isResend === true ? "register" : "register_otp",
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

        const reqLang = resolveRequestEmailLang(req, body?.language);
        const rawEmail = typeof body?.email === "string" ? body.email : "";
        const syntaxCheck = validateEmailSyntaxAndDomain(rawEmail);
        if (!syntaxCheck.valid) {
            return NextResponse.json(
                {
                    error: getEmailDomainErrorMessage(reqLang, syntaxCheck.reason || "invalid_format", {
                        domain: syntaxCheck.domain,
                        suggestedDomain: syntaxCheck.suggestedDomain,
                    }),
                    code:
                        syntaxCheck.reason === "disposable_domain" || isDisposableEmail(rawEmail)
                            ? "DISPOSABLE_EMAIL"
                            : "INVALID_EMAIL",
                },
                { status: 400 }
            );
        }

        const parsed = sendCodeSchema.safeParse({ email: rawEmail });
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: getEmailDomainErrorMessage(reqLang, "invalid_format"),
                    code: "INVALID_EMAIL",
                },
                { status: 400 }
            );
        }

        const normalizedEmail = normalizeEmail(parsed.data.email);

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

        const existingUser = await prisma.user.findFirst({
            where: {
                email: {
                    equals: normalizedEmail,
                    mode: "insensitive",
                },
            },
            select: { id: true },
        });

        if (existingUser) {
            return NextResponse.json(
                {
                    error: "An account with this email already exists",
                    code: "EMAIL_ALREADY_REGISTERED",
                },
                { status: 409 }
            );
        }

        if (!isEmailServiceConfigured()) {
            return NextResponse.json(
                {
                    error: "Email verification service is not configured yet. Please contact support or configure RESEND_API_KEY.",
                    code: "EMAIL_SERVICE_NOT_CONFIGURED",
                },
                { status: 503 }
            );
        }

        const identifier = emailVerifyIdentifier(normalizedEmail);
        const existingTokens = await prisma.verificationToken.findMany({
            where: { identifier },
            orderBy: { expires: "desc" },
            take: 1,
        });

        if (existingTokens.length > 0) {
            const createdAtMs = existingTokens[0].expires.getTime() - OTP_TTL_MS;
            const elapsedMs = Date.now() - createdAtMs;
            if (elapsedMs < RESEND_COOLDOWN_MS) {
                const retryAfterSeconds = Math.max(
                    1,
                    Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000)
                );
                return NextResponse.json(
                    {
                        error: `Please wait ${retryAfterSeconds}s before requesting another verification code`,
                        code: "RATE_LIMITED",
                        retryAfterSeconds,
                    },
                    { status: 429 }
                );
            }
        }

        const code = generateOtpCode();
        const hashedToken = hashToken(`${normalizedEmail}:${code}`);
        const expires = new Date(Date.now() + OTP_TTL_MS);

        await prisma.verificationToken.deleteMany({
            where: { identifier },
        });

        await prisma.verificationToken.create({
            data: {
                identifier,
                token: hashedToken,
                expires,
            },
        });

        const emailLang = resolveRequestEmailLang(req, body?.language);
        const otpEmail = buildAuthOtpEmail(emailLang, code);
        const sendResult = await sendEmail({
            to: normalizedEmail,
            subject: otpEmail.subject,
            category: "AUTH_OTP",
            html: otpEmail.html,
            text: otpEmail.text,
        });

        if (!sendResult.success) {
            await prisma.verificationToken.deleteMany({
                where: { identifier, token: hashedToken },
            });
            return NextResponse.json(
                {
                    error: sendResult.error || "Failed to send verification email",
                    code: sendResult.notConfigured
                        ? "EMAIL_SERVICE_NOT_CONFIGURED"
                        : "EMAIL_SEND_FAILED",
                },
                { status: sendResult.notConfigured ? 503 : 502 }
            );
        }

        return NextResponse.json({
            success: true,
            expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        });
    } catch (error) {
        console.error("[SEND VERIFICATION CODE ERROR]:", error);
        return NextResponse.json(
            { error: "Failed to process verification request" },
            { status: 500 }
        );
    }
}
