import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkAndSendBookingReminders, isChatActive, isChatUnlockedForBooking } from "@/lib/chat-reminders";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;

    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ message: "Trebuie să fii autentificat." }, { status: 401 });
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const activeUserId = resolvedUser?.id || (session.user as any)?.id;
        const userRole = resolvedUser?.role || (session.user as any)?.role;

        const conversation = await prisma.conversation.findUnique({
            where: { id },
            include: {
                space: {
                    select: {
                        id: true,
                        name: true,
                        address: true,
                        city: true,
                        accessCode: true,
                        isService: true,
                        serviceCategory: true,
                        reminder24hTemplate: true,
                        reminder12hTemplate: true,
                        photos: { take: 1, select: { url: true } },
                    },
                },
                booking: {
                    select: {
                        id: true,
                        startTime: true,
                        endTime: true,
                        status: true,
                        totalPrice: true,
                        accessCode: true,
                        paymentId: true,
                        transaction: {
                            select: {
                                paymentStatus: true,
                            },
                        },
                    },
                },
                owner: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                customer: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                messages: {
                    orderBy: { createdAt: "asc" },
                    include: {
                        sender: { select: { id: true, name: true, email: true } },
                    },
                },
            },
        });

        if (!conversation) {
            return NextResponse.json({ message: "Conversația nu a fost găsită" }, { status: 404 });
        }

        const isOwner = conversation.ownerId === activeUserId;
        const isCustomer = conversation.customerId === activeUserId;
        const isAdmin = userRole === "ADMIN";

        if (!isOwner && !isCustomer && !isAdmin) {
            return NextResponse.json({ message: "Nu aveți permisiunea de a vizualiza această conversație" }, { status: 403 });
        }

        // Trigger reminder check for this booking only for spaces, NEVER for services
        if (!conversation.space?.isService) {
            checkAndSendBookingReminders(conversation.bookingId).catch((e) => console.error("Reminder check error:", e));
        }

        // Mark messages as read
        if (isOwner) {
            await prisma.chatMessage.updateMany({
                where: { conversationId: id, readByOwner: false },
                data: { readByOwner: true },
            });
        } else if (isCustomer) {
            await prisma.chatMessage.updateMany({
                where: { conversationId: id, readByCustomer: false },
                data: { readByCustomer: true },
            });
        }

        const isService = Boolean(conversation.space?.isService);
        const activeStatus = isChatActive(conversation.booking.endTime, isService);
        const unlockStatus = isChatUnlockedForBooking(conversation.booking, isService, activeStatus);

        // For services, ensure all automated messages are removed so communication is strictly free between profiles
        const filteredMessages = isService
            ? conversation.messages.filter((m) => !m.isAutomated)
            : conversation.messages;

        return NextResponse.json({
            conversation: {
                ...conversation,
                messages: filteredMessages,
                activeStatus,
                unlockStatus,
                isUserOwner: isOwner,
                otherParty: isOwner ? conversation.customer : conversation.owner,
            },
        });
    } catch (err: any) {
        console.error("GET conversation [id] error:", err);
        return NextResponse.json({ message: "Server error" }, { status: 500 });
    }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;

    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ message: "Trebuie să fii autentificat pentru a trimite mesaje." }, { status: 401 });
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const activeUserId = resolvedUser?.id || (session.user as any)?.id;
        const userRole = resolvedUser?.role || (session.user as any)?.role;

        const conversation = await prisma.conversation.findUnique({
            where: { id },
            include: {
                booking: {
                    select: {
                        status: true,
                        endTime: true,
                        paymentId: true,
                        transaction: {
                            select: { paymentStatus: true },
                        },
                    },
                },
                space: { select: { isService: true } },
            },
        });

        if (!conversation) {
            return NextResponse.json({ message: "Conversația nu a fost găsită" }, { status: 404 });
        }

        const isOwner = conversation.ownerId === activeUserId;
        const isCustomer = conversation.customerId === activeUserId;
        const isAdmin = userRole === "ADMIN";

        if (!isOwner && !isCustomer && !isAdmin) {
            return NextResponse.json({ message: "Nu aveți permisiunea de a trimite mesaje în această conversație" }, { status: 403 });
        }

        const isService = Boolean(conversation.space?.isService);
        const activeStatus = isChatActive(conversation.booking.endTime, isService);
        const unlockStatus = isChatUnlockedForBooking(conversation.booking, isService, activeStatus);

        // Enforce chat unlock rules:
        // - Services: open ONLY after reservation confirmation (not linked with payment)
        // - Spaces: open ONLY after reservation confirmation AND payment was completed
        // - In addition, neither can send messages if expired (24h post-service / 48h post-checkout)
        if (!unlockStatus.isUnlocked) {
            return NextResponse.json(
                {
                    message: unlockStatus.message || "Chatul nu este deschis pentru această rezervare.",
                    reason: unlockStatus.reason,
                },
                { status: 400 }
            );
        }

        const body = await req.json();
        const content = body.content?.trim();

        if (!content) {
            return NextResponse.json({ message: "Mesajul nu poate fi gol" }, { status: 400 });
        }

        const senderRole = isOwner ? (userRole === "SERVICE_OWNER" ? "SERVICE_OWNER" : "OWNER") : isCustomer ? "CUSTOMER" : "ADMIN";

        const message = await prisma.chatMessage.create({
            data: {
                conversationId: id,
                senderId: activeUserId,
                senderRole,
                content,
                isAutomated: false,
                readByCustomer: isCustomer,
                readByOwner: isOwner,
            },
            include: {
                sender: { select: { id: true, name: true, email: true } },
            },
        });

        await prisma.conversation.update({
            where: { id },
            data: { lastMessageAt: new Date() },
        });

        return NextResponse.json({ message });
    } catch (err: any) {
        console.error("POST message error:", err);
        return NextResponse.json({ message: "Failed to send message" }, { status: 500 });
    }
}
