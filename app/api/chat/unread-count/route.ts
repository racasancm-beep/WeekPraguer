import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";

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
            },
        });

        const unreadCount = unreadMessages.length;
        const conversationCounts: Record<string, number> = {};
        for (const m of unreadMessages) {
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
