import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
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
import { escapeHtml } from "@/lib/email-sanitize";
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

        const rawEmail = typeof body?.email === "string" ? body.email : "";
        const syntaxCheck = validateEmailSyntaxAndDomain(rawEmail);
        if (!syntaxCheck.valid) {
            if (syntaxCheck.reason === "disposable_domain" || isDisposableEmail(rawEmail)) {
                return NextResponse.json(
                    {
                        error: "Disposable or temporary email addresses are not allowed",
                        code: "DISPOSABLE_EMAIL",
                    },
                    { status: 400 }
                );
            }
            return NextResponse.json(
                {
                    error: "Please enter a valid email address",
                    code: "INVALID_EMAIL",
                },
                { status: 400 }
            );
        }

        const parsed = sendCodeSchema.safeParse({ email: rawEmail });
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: parsed.error.issues[0]?.message || "Invalid email address",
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
                    error: "This email domain cannot receive emails. Please use a valid email address.",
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

        const sendResult = await sendEmail({
            to: normalizedEmail,
            subject: "MyGenie — Email Verification Code",
            category: "AUTH_OTP",
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
                    <h2 style="margin: 0 0 12px; color: #0F4C5C;">Verify your MyGenie email</h2>
                    <p style="margin: 0 0 16px; line-height: 1.5;">
                        Enter the following 6-digit verification code to complete your registration on MyGenie.
                        This code expires in 15 minutes.
                    </p>
                    <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0F4C5C; margin-bottom: 16px;">
                        ${escapeHtml(code)}
                    </div>
                    <p style="margin: 0; font-size: 13px; color: #64748b;">
                        If you did not request this code, you can safely ignore this email.
                    </p>
                </div>
            `,
            text: `Your MyGenie verification code is: ${code} (valid for 15 minutes).`,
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
