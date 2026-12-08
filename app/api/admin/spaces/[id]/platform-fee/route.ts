import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
    platformFeePercent: z.coerce.number().min(0).max(15),
});

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if ((session.user as any)?.role !== "ADMIN") {
        return NextResponse.json(
            { message: "Forbidden: Only ADMIN can modify platform fee" },
            { status: 403 }
        );
    }

    const { id } = await params;

    try {
        const body = await req.json();
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { message: parsed.error.issues[0]?.message || "Invalid fee (0-15% required)" },
                { status: 400 }
            );
        }

        const feePercent = Math.round(parsed.data.platformFeePercent * 10) / 10;

        const existing = await prisma.space.findUnique({
            where: { id },
            select: { id: true, isService: true },
        });
        if (!existing) {
            return NextResponse.json({ message: "Space not found" }, { status: 404 });
        }
        if (existing.isService) {
            return NextResponse.json(
                { message: "Services do not carry a platform fee" },
                { status: 400 }
            );
        }

        const updated = await prisma.space.update({
            where: { id },
            data: { platformFeePercent: feePercent },
            select: { id: true, platformFeePercent: true },
        });

        revalidateTag("top-categories-and-cities");
        revalidatePath("/");
        revalidatePath("/explore");
        revalidatePath(`/spaces/${id}`);

        return NextResponse.json({
            id: updated.id,
            platformFeePercent: updated.platformFeePercent,
        });
    } catch (error) {
        console.error("PATCH /api/admin/spaces/[id]/platform-fee error:", error);
        return NextResponse.json(
            { message: "Failed to update platform fee" },
            { status: 500 }
        );
    }
}
