import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return NextResponse.json({ unreadCount: 0, conversationCounts: {} });
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const activeUserId = resolvedUser?.id || (session.user as any)?.id;
        if (!activeUserId) {
            return NextResponse.json({ unreadCount: 0, conversationCounts: {} });
        }

        // Count unread messages for this user:
        // 1. User is owner of the conversation and message is not read by owner (and message is not sent by this user)
        // 2. User is customer of the conversation and message is not read by customer (and message is not sent by this user)
        const unreadMessages = await prisma.chatMessage.findMany({
            where: {
                OR: [
                    {
                        conversation: { ownerId: activeUserId },
                        readByOwner: false,
                        OR: [
                            { senderId: null },
                            { senderId: { not: activeUserId } },
                        ],
                    },
                    {
                        conversation: { customerId: activeUserId },
                        readByCustomer: false,
                        OR: [
                            { senderId: null },
                            { senderId: { not: activeUserId } },
                        ],
                    },
                ],
            },
            select: {
                id: true,
                conversationId: true,
                conversation: {
                    select: {
                        booking: {
                            select: {
                                status: true,
                                paymentId: true,
                                transaction: { select: { paymentStatus: true } },
                            },
                        },
                        space: {
                            select: {
                                isService: true,
                            },
                        },
                    },
                },
            },
        });

        // Only count unread messages from conversations where chat is eligible
        const eligibleUnreadMessages = unreadMessages.filter((m) => {
            const booking = m.conversation?.booking;
            const space = m.conversation?.space;
            if (!booking) return false;
            const eligibility = isBookingChatEligible({
                status: booking.status,
                paymentId: booking.paymentId,
                space: { isService: space?.isService },
                transaction: booking.transaction,
            });
            return eligibility.eligible;
        });

        const unreadCount = eligibleUnreadMessages.length;
        const conversationCounts: Record<string, number> = {};
        for (const m of eligibleUnreadMessages) {
            conversationCounts[m.conversationId] = (conversationCounts[m.conversationId] || 0) + 1;
        }

        return NextResponse.json({
            unreadCount,
            conversationCounts,
        });
    } catch (err: any) {
        console.error("GET /api/chat/unread-count error:", err);
        return NextResponse.json({ unreadCount: 0, conversationCounts: {} }, { status: 500 });
    }
}
