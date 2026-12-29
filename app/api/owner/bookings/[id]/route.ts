import { NextResponse, after } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { checkAndQualifyReferralsForBooking } from "@/lib/referral";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import {
    notifyAlternativeIntervalProposed,
    notifyOwnerCancelledBooking,
    notifyReservationApproved,
    notifyReservationRejected,
} from "@/lib/notifications";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;

    // Strictly only OWNER and SERVICE_OWNER profiles are allowed to approve or propose alternatives (ADMIN is never allowed)
    if (!session || !session.user || (role !== "OWNER" && role !== "SERVICE_OWNER")) {
        return NextResponse.json(
            { error: "Only the owner profile of this space can approve booking requests." },
            { status: 403 }
        );
    }

    try {
        const body = await req.json();
        const { action, proposedStartTime, proposedEndTime, reason } = body;
        const resolvedParams = await params;
        const bookingId = resolvedParams.id;

        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: {
                space: {
                    include: {
                        owner: { select: { id: true, email: true, name: true, role: true } },
                    },
                },
                renter: { select: { id: true, email: true, name: true, role: true } },
            },
        });

        if (!booking) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const ownerUserId = resolvedUser?.id || (session.user as any)?.id;
        const sessionEmail = session.user.email?.trim().toLowerCase();
        const isSpaceOwner =
            Boolean(ownerUserId && booking.space.ownerId === ownerUserId) ||
            Boolean(sessionEmail && booking.space.owner?.email?.trim().toLowerCase() === sessionEmail);

        if (!isSpaceOwner) {
            return NextResponse.json(
                { error: "Forbidden: Only the owner of this space can approve this booking." },
                { status: 403 }
            );
        }

        // Ensure conversation exists so chat communication is immediately connected to the renter profile
        const conversation = await prisma.conversation.upsert({
            where: { bookingId },
            create: {
                bookingId,
                spaceId: booking.spaceId,
                ownerId: booking.space.ownerId,
                customerId: booking.renterId,
                status: "ACTIVE",
            },
            update: {},
        });

        if (action === "APPROVE") {
            // H2-07 fix: Only PENDING bookings can be approved, and check for overlapping CONFIRMED bookings
            if (booking.status !== "PENDING") {
                return NextResponse.json(
                    { error: `Cannot approve booking in status ${booking.status}` },
                    { status: 409 }
                );
            }
            const overlap = await prisma.booking.findFirst({
                where: {
                    id: { not: bookingId },
                    spaceId: booking.spaceId,
                    status: { in: ["CONFIRMED", "COMPLETED"] },
                    startTime: { lt: booking.endTime },
                    endTime: { gt: booking.startTime },
                },
                select: { id: true },
            });
            if (overlap) {
                return NextResponse.json(
                    { error: "Cannot approve: another confirmed booking or block overlaps this slot." },
                    { status: 409 }
                );
            }
            const updated = await prisma.booking.update({
                where: { id: bookingId },
                data: { status: "CONFIRMED" },
            });

            // Send notification message into chat to renter
            try {
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "BOOKING_APPROVED",
                        content: `🎉 Gazda a aprobat cererea de rezervare pentru ${booking.space.name}! Te rugăm să continui cu plata pentru a finaliza rezervarea.`,
                        readByCustomer: false,
                        readByOwner: true,
                    },
                });
            } catch (chatErr) {
                console.error("Chat message create error:", chatErr);
            }

            // Send email notification to renter and confirmation to owner with direct profile links
            after(async () => {
                await notifyReservationApproved({
                    booking: updated,
                    space: booking.space,
                    owner: booking.space.owner,
                    renter: booking.renter,
                });
            });

            // Trigger referral qualification check
            try {
                await checkAndQualifyReferralsForBooking({
                    renterId: booking.renterId,
                    ownerId: booking.space.ownerId,
                    bookingId: updated.id,
                });
            } catch (err) {
                console.error("Referral qualification error:", err);
            }

            return NextResponse.json({
                success: true,
                status: updated.status,
                message: "Reservation request approved. Renter notified to proceed with payment.",
            });
        }

        if (action === "REJECT") {
            // H2-07 fix: Only PENDING or OWNER_PROPOSED bookings can be rejected
            if (booking.status !== "PENDING" && booking.status !== "OWNER_PROPOSED") {
                return NextResponse.json(
                    { error: `Cannot reject booking in status ${booking.status}. Use CANCEL_BY_OWNER for confirmed bookings.` },
                    { status: 409 }
                );
            }
            const updated = await prisma.booking.update({
                where: { id: bookingId },
                data: { status: "REJECTED" },
            });

            try {
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "BOOKING_REJECTED",
                        content: `❌ Cererea de rezervare pentru ${booking.space.name} a fost respinsă de gazdă pentru intervalul selectat.`,
                        readByCustomer: false,
                        readByOwner: true,
                    },
                });
            } catch (chatErr) {
                console.error("Chat message create error:", chatErr);
            }

            after(async () => {
                await notifyReservationRejected({
                    booking: updated,
                    space: booking.space,
                    renter: booking.renter,
                });
            });

            return NextResponse.json({
                success: true,
                status: updated.status,
            });
        }

        if (action === "SUGGEST") {
            await prisma.booking.update({
                where: { id: bookingId },
                data: {
                    status: "OWNER_PROPOSED",
                    proposedStartTime: new Date(proposedStartTime),
                    proposedEndTime: new Date(proposedEndTime),
                },
            });

            try {
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "PROPOSAL_SENT",
                        content: `📅 Gazda a propus un nou interval: ${new Date(proposedStartTime).toLocaleString()} - ${new Date(proposedEndTime).toLocaleString()}. Te rugăm să accepți sau să comunici pe chat.`,
                        readByCustomer: false,
                        readByOwner: true,
                    },
                });
            } catch (chatErr) {
                console.error("Chat message create error:", chatErr);
            }

            after(async () => {
                await notifyAlternativeIntervalProposed({
                    booking,
                    space: booking.space,
                    owner: booking.space.owner,
                    renter: booking.renter,
                    proposedStartTime,
                    proposedEndTime,
                });
            });

            return NextResponse.json({ success: true });
        }

        if (action === "CANCEL_BY_OWNER") {
            const cleanReason = String(reason || "").trim();
            if (!cleanReason) {
                return NextResponse.json(
                    { error: "Cancellation reason is required." },
                    { status: 400 }
                );
            }

            const updated = await prisma.booking.update({
                where: { id: bookingId },
                data: {
                    status: "CANCELLED",
                    cancellationReason: cleanReason,
                    cancelledBy: "OWNER",
                    ownerSupportsPaymentFees: true,
                },
            });

            try {
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "OWNER_CANCELLED",
                        content: `❌ Proprietarul a anulat rezervarea. Motiv: ${cleanReason}. Comisioanele de plată sunt suportate de proprietar conform politicii de anulare.`,
                        readByCustomer: false,
                        readByOwner: true,
                    },
                });
            } catch (chatErr) {
                console.error("Chat message create error:", chatErr);
            }

            after(async () => {
                await notifyOwnerCancelledBooking({
                    booking: updated,
                    space: booking.space,
                    renter: booking.renter,
                    reason: cleanReason,
                });
            });

            return NextResponse.json({
                success: true,
                status: updated.status,
                cancellationReason: cleanReason,
                ownerSupportsPaymentFees: true,
            });
        }

        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
