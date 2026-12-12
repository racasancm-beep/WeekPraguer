import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeEmail, strongPasswordSchema } from "@/lib/auth-validation";
import { hashToken, passwordResetIdentifier } from "@/lib/auth-server-utils";

const resetSchema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email({ error: "Invalid email address" })),
    token: z.string().trim().min(16, { error: "Invalid reset token" }).max(256),
    password: strongPasswordSchema,
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = resetSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: parsed.error.issues[0]?.message || "Invalid reset request",
                    code: "VALIDATION_ERROR",
                },
                { status: 400 }
            );
        }

        const normalizedEmail = normalizeEmail(parsed.data.email);
        const { token, password } = parsed.data;
        const identifier = passwordResetIdentifier(normalizedEmail);
        const hashedToken = hashToken(token);

        const tokenRecord = await prisma.verificationToken.findUnique({
            where: {
                identifier_token: {
                    identifier,
                    token: hashedToken,
                },
            },
        });

        if (!tokenRecord) {
            return NextResponse.json(
                {
                    error: "This password reset link is invalid or has already been used.",
                    code: "INVALID_RESET_TOKEN",
                },
                { status: 400 }
            );
        }

        if (tokenRecord.expires.getTime() < Date.now()) {
            await prisma.verificationToken.deleteMany({
                where: { identifier, token: hashedToken },
            });
            return NextResponse.json(
                {
                    error: "This password reset link has expired. Please request a new one.",
                    code: "RESET_TOKEN_EXPIRED",
                },
                { status: 400 }
            );
        }

        const user = await prisma.user.findFirst({
            where: {
                email: {
                    equals: normalizedEmail,
                    mode: "insensitive",
                },
            },
            select: { id: true, emailVerified: true },
        });

        if (!user) {
            return NextResponse.json(
                {
                    error: "This password reset link is invalid.",
                    code: "INVALID_RESET_TOKEN",
                },
                { status: 400 }
            );
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: user.id },
                data: {
                    password: hashedPassword,
                    emailVerified: user.emailVerified ?? new Date(),
                },
            });

            await tx.verificationToken.deleteMany({
                where: { identifier },
            });
        });

        return NextResponse.json({
            success: true,
            message: "Password updated successfully",
        });
    } catch (error) {
        console.error("[RESET PASSWORD ERROR]:", error);
        return NextResponse.json(
            { error: "Failed to reset password" },
            { status: 500 }
        );
    }
}
