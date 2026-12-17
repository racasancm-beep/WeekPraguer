import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/auth-validation";
import {
    generateResetToken,
    hashToken,
    passwordResetIdentifier,
} from "@/lib/auth-server-utils";
import { isEmailServiceConfigured, sendEmail } from "@/lib/email-service";
import { escapeHtml } from "@/lib/email-sanitize";
import { verifyTurnstileToken } from "@/lib/turnstile";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
const RESEND_COOLDOWN_MS = 60 * 1000;

const forgotSchema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email({ error: "Please enter a valid email address" })),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const turnstileCheck = await verifyTurnstileToken({
            token: body?.turnstileToken,
            expectedAction: "forgot_password",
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
        const parsed = forgotSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: parsed.error.issues[0]?.message || "Please enter a valid email address",
                    code: "INVALID_EMAIL",
                },
                { status: 400 }
            );
        }

        const normalizedEmail = normalizeEmail(parsed.data.email);

        if (!isEmailServiceConfigured()) {
            return NextResponse.json(
                {
                    error: "Automated password reset emails are not yet configured. Please contact MyGenie support to recover access to your account.",
                    code: "EMAIL_SERVICE_NOT_CONFIGURED",
                },
                { status: 503 }
            );
        }

        const user = await prisma.user.findFirst({
            where: {
                email: {
                    equals: normalizedEmail,
                    mode: "insensitive",
                },
            },
            select: { id: true, email: true, password: true },
        });

        // Always respond generically if account does not exist or has no password
        if (!user) {
            return NextResponse.json({ success: true });
        }

        const identifier = passwordResetIdentifier(normalizedEmail);
        const existingTokens = await prisma.verificationToken.findMany({
            where: { identifier },
            orderBy: { expires: "desc" },
            take: 1,
        });

        if (existingTokens.length > 0) {
            const createdAtMs = existingTokens[0].expires.getTime() - RESET_TTL_MS;
            const elapsedMs = Date.now() - createdAtMs;
            if (elapsedMs < RESEND_COOLDOWN_MS) {
                const retryAfterSeconds = Math.max(
                    1,
                    Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000)
                );
                return NextResponse.json(
                    {
                        error: `Please wait ${retryAfterSeconds}s before requesting another reset email`,
                        code: "RATE_LIMITED",
                        retryAfterSeconds,
                    },
                    { status: 429 }
                );
            }
        }

        const rawToken = generateResetToken();
        const hashedToken = hashToken(rawToken);
        const expires = new Date(Date.now() + RESET_TTL_MS);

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

        const baseUrl = (process.env.NEXTAUTH_URL || req.nextUrl.origin).replace(/\/$/, "");
        const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(normalizedEmail)}`;

        const sendResult = await sendEmail({
            to: normalizedEmail,
            subject: "MyGenie — Reset your password",
            category: "PASSWORD_RESET",
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
                    <h2 style="margin: 0 0 12px; color: #0F4C5C;">Reset your MyGenie password</h2>
                    <p style="margin: 0 0 16px; line-height: 1.5;">
                        We received a request to reset the password for your MyGenie account.
                        Click the button below to choose a new password. This link expires in 1 hour.
                    </p>
                    <p style="margin: 20px 0;">
                        <a href="${escapeHtml(resetUrl)}" style="display: inline-block; background: #0F4C5C; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 10px;">
                            Reset Password
                        </a>
                    </p>
                    <p style="margin: 0; font-size: 13px; color: #64748b;">
                        If you did not request a password reset, you can safely ignore this email.
                    </p>
                </div>
            `,
            text: `Reset your MyGenie password using this link (valid for 1 hour): ${resetUrl}`,
        });

        if (!sendResult.success) {
            await prisma.verificationToken.deleteMany({
                where: { identifier, token: hashedToken },
            });
            return NextResponse.json(
                {
                    error: sendResult.error || "Failed to send password reset email",
                    code: sendResult.notConfigured
                        ? "EMAIL_SERVICE_NOT_CONFIGURED"
                        : "EMAIL_SEND_FAILED",
                },
                { status: sendResult.notConfigured ? 503 : 502 }
            );
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[FORGOT PASSWORD ERROR]:", error);
        return NextResponse.json(
            { error: "Failed to process password reset request" },
            { status: 500 }
        );
    }
}
