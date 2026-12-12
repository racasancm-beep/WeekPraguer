import { NextResponse, after } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { checkAndQualifyReferralsForBooking } from "@/lib/referral";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import { notifyPaymentConfirmed, notifyProposalResponded } from "@/lib/notifications";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await params;
        const body = await req.json();
        const { action, proofOfPayment, paymentMethod } = body;

        const booking = await prisma.booking.findUnique({
            where: { id },
            include: {
                transaction: true,
                renter: { select: { id: true, email: true, name: true, role: true } },
                space: {
                    include: {
                        owner: { select: { id: true, email: true, name: true, role: true } },
                    },
                },
            },
        });

        if (!booking) {
            return NextResponse.json({ error: "Booking not found" }, { status: 404 });
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const userId = resolvedUser?.id || (session.user as any)?.id;
        const isAdmin = (session.user as any)?.role === "ADMIN";
        if (!isAdmin && booking.renterId !== userId && booking.renterId !== (session.user as any).id) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Submit Proof of Payment -> transitions a CONFIRMED booking into RESERVED status
        if (action === "submit_payment_proof") {
            if (booking.status !== "CONFIRMED" && booking.status !== "COMPLETED") {
                return NextResponse.json(
                    { error: "Booking must be approved/confirmed by the owner before submitting payment proof." },
                    { status: 400 }
                );
            }

            const cleanProof = String(proofOfPayment || "").trim();
            if (!cleanProof) {
                return NextResponse.json(
                    { error: "Please provide a valid proof of payment reference." },
                    { status: 400 }
                );
            }

            const methodPrefix = paymentMethod ? `${paymentMethod}:` : "PROOF:";
            const paymentIdentifier = cleanProof.startsWith("PROOF:") || cleanProof.includes(":")
                ? cleanProof
                : `${methodPrefix}${cleanProof}`;

            const generatedPin =
                booking.accessCode && booking.accessCode !== "OWNER_BLOCK"
                    ? booking.accessCode
                    : String(Math.floor(100000 + Math.random() * 900000));

            const updatedBooking = await prisma.$transaction(async (tx) => {
                await tx.transaction.upsert({
                    where: { bookingId: id },
                    create: {
                        bookingId: id,
                        amount: booking.totalPrice,
                        currency: "RON",
                        stripePaymentId: paymentIdentifier,
                        paymentStatus: "COMPLETED",
                    },
                    update: {
                        amount: booking.totalPrice,
                        stripePaymentId: paymentIdentifier,
                        paymentStatus: "COMPLETED",
                    },
                });

                return tx.booking.update({
                    where: { id },
                    data: {
                        paymentId: paymentIdentifier,
                        accessCode: generatedPin,
                    },
                    include: {
                        space: true,
                        transaction: true,
                    },
                });
            });

            // Post concise post-confirmation note into chat for spaces (with payment timestamp for cancellation countdown)
            if (!updatedBooking.space?.isService) {
                try {
                    const conv = await prisma.conversation.findUnique({ where: { bookingId: id }, select: { id: true } });
                    if (conv) {
                        const paidAt = new Date().toLocaleString("ro-RO", { dateStyle: "short", timeStyle: "short" });
                        await prisma.chatMessage.create({
                            data: {
                                conversationId: conv.id,
                                senderRole: "SYSTEM",
                                isAutomated: true,
                                automatedType: "PAYMENT_CONFIRMED",
                                content: `✅ Plată procesată (${paidAt}). Termenul de anulare pornește de la această dată și oră.`,
                                readByCustomer: true,
                                readByOwner: true,
                            },
                        });
                    }
                } catch (chatErr) {
                    console.error("Chat payment confirmation note error:", chatErr);
                }
            }

            // Trigger referral qualification check
            try {
                await checkAndQualifyReferralsForBooking({
                    renterId: updatedBooking.renterId,
                    ownerId: updatedBooking.space.ownerId,
                    bookingId: updatedBooking.id,
                });
            } catch (err) {
                console.error("Referral qualification check error:", err);
            }

            after(async () => {
                await notifyPaymentConfirmed({
                    booking: updatedBooking,
                    space: updatedBooking.space,
                    owner: booking.space.owner,
                    renter: booking.renter,
                });
            });

            return NextResponse.json({
                success: true,
                effectiveStatus: "RESERVED",
                booking: updatedBooking,
            });
        }

        if (booking.status !== "OWNER_PROPOSED") {
            return NextResponse.json({ error: "Invalid status transition" }, { status: 400 });
        }

        if (action === "approve") {
            const updatedBooking = await prisma.booking.update({
                where: { id },
                data: {
                    status: "CONFIRMED",
                    startTime: booking.proposedStartTime!,
                    endTime: booking.proposedEndTime!,
                    proposedStartTime: null,
                    proposedEndTime: null,
                },
                include: {
                    space: true,
                },
            });

            // Trigger referral qualification check
            try {
                await checkAndQualifyReferralsForBooking({
                    renterId: updatedBooking.renterId,
                    ownerId: updatedBooking.space.ownerId,
                    bookingId: updatedBooking.id,
                });
            } catch (err) {
                console.error("Referral qualification check error:", err);
            }

            after(async () => {
                await notifyProposalResponded({
                    booking: updatedBooking,
                    space: updatedBooking.space,
                    owner: booking.space.owner,
                    renter: booking.renter,
                    accepted: true,
                });
            });

            return NextResponse.json({ success: true, booking: updatedBooking });
        } else if (action === "reject") {
            const updatedBooking = await prisma.booking.update({
                where: { id },
                data: {
                    status: "REJECTED",
                    proposedStartTime: null,
                    proposedEndTime: null,
                },
            });

            after(async () => {
                await notifyProposalResponded({
                    booking: updatedBooking,
                    space: booking.space,
                    owner: booking.space.owner,
                    renter: booking.renter,
                    accepted: false,
                });
            });

            return NextResponse.json({ success: true, booking: updatedBooking });
        }

        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } catch (error: any) {
        console.error("Renter booking update error:", error);
        return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
    }
}
