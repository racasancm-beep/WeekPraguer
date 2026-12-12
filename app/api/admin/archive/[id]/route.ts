import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
    _req: Request,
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
        const archiveId = String(id || "").trim();
        if (!archiveId) {
            return NextResponse.json({ error: "Missing archive id" }, { status: 400 });
        }

        const existing = await (prisma as any).archivedProfile.findUnique({
            where: { id: archiveId },
        });
        if (!existing) {
            return NextResponse.json({ error: "Archive entry not found" }, { status: 404 });
        }

        // Admin-only Archive deletion: scrubs personal contact & space details,
        // while permanently retaining userName and lifetime platform earnings.
        const updated = await (prisma as any).archivedProfile.update({
            where: { id: archiveId },
            data: {
                email: null,
                phone: null,
                companyName: null,
                vatId: null,
                billingAddress: null,
                spacesSnapshot: null,
                detailsPurged: true,
                detailsPurgedAt: new Date(),
            },
        });

        return NextResponse.json({
            success: true,
            archivedProfile: updated,
        });
    } catch (error: any) {
        console.error("[ADMIN ARCHIVE PURGE ERROR]:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to purge archived profile details" },
            { status: 500 }
        );
    }
}
