import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { extractReferralCode } from "@/lib/referral-utils";
import {
    getEmailDomainErrorMessage,
    isDisposableEmail,
    normalizeEmail,
    strongPasswordSchema,
    validateEmailSyntaxAndDomain,
    verifiedEmailSchema,
} from "@/lib/auth-validation";
import {
    emailVerifyIdentifier,
    hashToken,
    verifyEmailDomainHasMx,
} from "@/lib/auth-server-utils";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { resolveRequestEmailLang } from "@/lib/email-i18n";

const registerSchema = z.object({
    name: z.string().trim().min(2, { error: "Name must be at least 2 characters" }).max(100),
    email: verifiedEmailSchema,
    password: strongPasswordSchema,
    role: z.enum(["OWNER", "RENTER", "SERVICE_OWNER"], {
        error: "Invalid user role",
    }),
    verificationCode: z
        .string()
        .trim()
        .regex(/^\d{6}$/, { error: "A valid 6-digit verification code is required" }),
    phone: z.string().trim().max(40).optional(),
    referralCode: z.string().trim().max(64).optional(),
});

// H1-03 fix: Track failed OTP verification attempts per email and invalidate OTP after 5 failed tries
const MAX_OTP_VERIFY_ATTEMPTS = 5;
const otpFailureMap = new Map<string, { count: number; resetAt: number }>();

function recordOtpFailure(identifier: string): number {
    const now = Date.now();
    const existing = otpFailureMap.get(identifier);
    if (!existing || existing.resetAt < now) {
        otpFailureMap.set(identifier, { count: 1, resetAt: now + 15 * 60 * 1000 });
        return 1;
    }
    existing.count += 1;
    return existing.count;
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const turnstileCheck = await verifyTurnstileToken({
            token: body?.turnstileToken,
            expectedAction: "register",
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

        const parsed = registerSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: parsed.error.issues[0]?.message || "Invalid registration details",
                    code: "VALIDATION_ERROR",
                },
                { status: 400 }
            );
        }

        const { name, password, role, verificationCode, phone, referralCode } = parsed.data;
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

        const identifier = emailVerifyIdentifier(normalizedEmail);
        const hashedCode = hashToken(`${normalizedEmail}:${verificationCode}`);

        const tokenRecord = await prisma.verificationToken.findUnique({
            where: {
                identifier_token: {
                    identifier,
                    token: hashedCode,
                },
            },
        });

        if (!tokenRecord) {
            const attempts = recordOtpFailure(identifier);
            if (attempts >= MAX_OTP_VERIFY_ATTEMPTS) {
                // Invalidate all active OTPs for this email after too many failed attempts
                await prisma.verificationToken.deleteMany({ where: { identifier } });
                otpFailureMap.delete(identifier);
                return NextResponse.json(
                    {
                        error: "Too many invalid verification attempts. Please request a new code.",
                        code: "VERIFICATION_CODE_LOCKED",
                    },
                    { status: 429 }
                );
            }
            return NextResponse.json(
                {
                    error: "Invalid verification code",
                    code: "INVALID_VERIFICATION_CODE",
                },
                { status: 400 }
            );
        }
        otpFailureMap.delete(identifier);

        if (tokenRecord.expires.getTime() < Date.now()) {
            await prisma.verificationToken.deleteMany({
                where: { identifier, token: hashedCode },
            });
            return NextResponse.json(
                {
                    error: "Verification code has expired. Please request a new one.",
                    code: "VERIFICATION_CODE_EXPIRED",
                },
                { status: 400 }
            );
        }

        let validReferralCodeRecord: any = null;
        if (referralCode && referralCode.trim().length > 0) {
            const cleanRefCode = extractReferralCode(referralCode);
            validReferralCodeRecord = await prisma.referralCode.findUnique({
                where: { code: cleanRefCode },
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const newUser = await prisma.$transaction(async (tx) => {
            await tx.verificationToken.deleteMany({
                where: { identifier },
            });

            const preferredLanguage = resolveRequestEmailLang(req, body?.language);
            const created = await tx.user.create({
                data: {
                    name,
                    email: normalizedEmail,
                    password: hashedPassword,
                    role,
                    phone: phone || null,
                    preferredLanguage,
                    emailVerified: new Date(),
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    createdAt: true,
                },
            });

            if (validReferralCodeRecord && validReferralCodeRecord.referrerId !== created.id) {
                await tx.referral.create({
                    data: {
                        referrerId: validReferralCodeRecord.referrerId,
                        refereeId: created.id,
                        referralCodeId: validReferralCodeRecord.id,
                        status: "PENDING",
                    },
                });
            }

            return created;
        });

        return NextResponse.json(
            {
                user: newUser,
                message: "Account created successfully",
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("[REGISTER ERROR]:", error);
        return NextResponse.json(
            { error: "Failed to register user" },
            { status: 500 }
        );
    }
}
