import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { archiveAndDeleteUserProfile } from "@/lib/profile-archive";

export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((session.user as any)?.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden: Admin access only" }, { status: 403 });
    }

    try {
        const { id } = await params;
        const targetId = String(id || "").trim();
        if (!targetId) {
            return NextResponse.json({ error: "Missing user id" }, { status: 400 });
        }

        const currentAdminId = (session.user as any)?.id;
        const currentAdminEmail = session.user.email?.trim().toLowerCase();

        const targetUser = await prisma.user.findUnique({
            where: { id: targetId },
            select: { id: true, email: true },
        });
        if (!targetUser) {
            return NextResponse.json({ error: "Profile not found" }, { status: 404 });
        }

        if (
            (currentAdminId && targetUser.id === currentAdminId) ||
            (currentAdminEmail && targetUser.email.trim().toLowerCase() === currentAdminEmail)
        ) {
            return NextResponse.json(
                { error: "Cannot delete your own currently active Admin account" },
                { status: 400 }
            );
        }

        let deletionReason = "Șters din panoul de administrare";
        try {
            const body = await req.json();
            if (body?.reason && typeof body.reason === "string" && body.reason.trim()) {
                deletionReason = body.reason.trim().slice(0, 300);
            }
        } catch {
            // Optional JSON body on DELETE
        }

        const archivedProfile = await archiveAndDeleteUserProfile({
            userId: targetId,
            deletedBy: "ADMIN",
            deletionReason,
        });

        return NextResponse.json({
            success: true,
            archivedProfile,
        });
    } catch (error: any) {
        console.error("[ADMIN DELETE PROFILE ERROR]:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to delete profile" },
            { status: 500 }
        );
    }
}
