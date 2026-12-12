import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    try {
        const [space, session, bookings] = await Promise.all([
            prisma.space.findUnique({
                where: { id },
                select: { id: true, ownerId: true },
            }),
            getServerSession(authOptions),
            prisma.booking.findMany({
                where: {
                    spaceId: id,
                    status: { in: ["CONFIRMED", "PENDING", "COMPLETED"] },
                },
                orderBy: {
                    startTime: "asc",
                },
                select: {
                    id: true,
                    startTime: true,
                    endTime: true,
                    isHourly: true,
                    accessCode: true,
                    status: true,
                    totalPrice: true,
                },
            }),
        ]);

        if (!space) {
            return NextResponse.json({ error: "Space not found" }, { status: 404 });
        }

        const sessionUserId = (session?.user as any)?.id;
        const sessionUserRole = (session?.user as any)?.role;
        const isOwnerOrAdmin =
            sessionUserRole === "ADMIN" ||
            (Boolean(sessionUserId) && space.ownerId === sessionUserId);

        const sanitizedBookings = bookings.map((b) => ({
            id: b.id,
            startTime: b.startTime,
            endTime: b.endTime,
            isHourly: b.isHourly,
            status: b.status,
            accessCode: isOwnerOrAdmin
                ? b.accessCode
                : b.accessCode === "OWNER_BLOCK"
                ? "OWNER_BLOCK"
                : null,
            totalPrice: isOwnerOrAdmin ? b.totalPrice : null,
        }));

        return NextResponse.json(sanitizedBookings);
    } catch (error) {
        console.error("Fetch bookings error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
