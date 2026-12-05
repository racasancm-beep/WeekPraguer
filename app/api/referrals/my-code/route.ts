import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
    getOrCreateActiveReferralCode,
    generateQrDataUrl,
    getUserReferralStats,
} from "@/lib/referral";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true, role: true, name: true },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        if (user.role === "ADMIN") {
            return NextResponse.json(
                { error: "Genie level is not applicable for admin accounts" },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(req.url);
        const forceNew = searchParams.get("refresh") === "true";

        const referralCode = await getOrCreateActiveReferralCode(
            user.id,
            user.role,
            forceNew
        );

        // Build browse-first landing URL with ref parameter (persisted via 30-day attribution cookie)
        const host = req.headers.get("host") || "localhost:3000";
        const protocol = host.includes("localhost") ? "http" : "https";
        const baseUrl = process.env.NEXTAUTH_URL || `${protocol}://${host}`;
        const shareUrl = `${baseUrl}/?ref=${referralCode.code}`;

        // Generate QR code data URL encoding the share link
        const qrDataUrl = await generateQrDataUrl(shareUrl);

        // Fetch Darker Genie stats
        const stats = await getUserReferralStats(user.id);

        return NextResponse.json({
            code: referralCode.code,
            shareUrl,
            registrationUrl: shareUrl,
            qrDataUrl,
            referrerRole: user.role,
            createdAt: referralCode.createdAt,
            stats,
        });
    } catch (error) {
        console.error("Error fetching referral code:", error);
        return NextResponse.json(
            { error: "Failed to get active referral QR code" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user?.email) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const user = await prisma.user.findUnique({
            where: { email: session.user.email },
            select: { id: true, role: true },
        });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        if (user.role === "ADMIN") {
            return NextResponse.json(
                { error: "Genie level is not applicable for admin accounts" },
                { status: 403 }
            );
        }

        // Force generate a fresh unique personal referral code
        const newCode = await getOrCreateActiveReferralCode(user.id, user.role, true);

        const host = req.headers.get("host") || "localhost:3000";
        const protocol = host.includes("localhost") ? "http" : "https";
        const baseUrl = process.env.NEXTAUTH_URL || `${protocol}://${host}`;
        const shareUrl = `${baseUrl}/?ref=${newCode.code}`;

        const qrDataUrl = await generateQrDataUrl(shareUrl);
        const stats = await getUserReferralStats(user.id);

        return NextResponse.json({
            code: newCode.code,
            shareUrl,
            registrationUrl: shareUrl,
            qrDataUrl,
            referrerRole: user.role,
            createdAt: newCode.createdAt,
            stats,
        });
    } catch (error) {
        console.error("Error generating new referral code:", error);
        return NextResponse.json(
            { error: "Failed to generate new referral QR code" },
            { status: 500 }
        );
    }
}
