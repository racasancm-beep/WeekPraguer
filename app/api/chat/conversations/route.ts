import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkAndSendBookingReminders, isChatActive } from "@/lib/chat-reminders";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";

export async function GET(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ message: "Trebuie să fii autentificat pentru a accesa conversațiile." }, { status: 401 });
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const activeUserId = resolvedUser?.id || (session.user as any)?.id;
        const userRole = resolvedUser?.role || (session.user as any)?.role;

        const conversations = await prisma.conversation.findMany({
            where: userRole === "ADMIN" ? {} : {
                OR: [
                    { ownerId: activeUserId },
                    { customerId: activeUserId },
                ],
            },
            take: 25,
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
                    orderBy: { createdAt: "desc" },
                    take: 1,
                },
            },
            orderBy: { lastMessageAt: "desc" },
        });

        const mapped = conversations
            .filter((conv) => {
                if (userRole === "ADMIN") return true;
                const eligibility = isBookingChatEligible({
                    status: conv.booking?.status,
                    paymentId: (conv.booking as any)?.paymentId,
                    space: { isService: Boolean(conv.space?.isService) },
                    transaction: (conv.booking as any)?.transaction,
                });
                return eligibility.eligible;
            })
            .map((conv) => {
            const isService = Boolean(conv.space?.isService);
            const activeStatus = isChatActive(conv.booking.endTime, isService);
            const isUserOwner = conv.ownerId === activeUserId;
            const rawOtherParty = isUserOwner ? conv.customer : conv.owner;
            const otherParty = userRole === "ADMIN"
                ? rawOtherParty
                : rawOtherParty
                ? { id: rawOtherParty.id, name: rawOtherParty.name }
                : null;
            const validMessages = isService
                ? conv.messages.filter((m) => !m.isAutomated)
                : conv.messages;

            const unreadCount = conv.messages.filter((m) => {
                if (m.senderId === activeUserId) return false;
                return isUserOwner ? !m.readByOwner : !m.readByCustomer;
            }).length;

            return {
                id: conv.id,
                bookingId: conv.bookingId,
                space: conv.space,
                booking: conv.booking,
                otherParty,
                isUserOwner,
                lastMessage: validMessages[0] || null,
                activeStatus,
                status: activeStatus.isExpired ? "CLOSED" : conv.status,
                unreadCount,
            };
        });

        return NextResponse.json({ conversations: mapped });
    } catch (err: any) {
        console.error("GET conversations error:", err);
        return NextResponse.json({ message: "Failed to fetch conversations" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ message: "Trebuie să fii autentificat." }, { status: 401 });
        }

        const { bookingId } = await req.json();
        if (!bookingId) {
            return NextResponse.json({ message: "bookingId este obligatoriu" }, { status: 400 });
        }

        const userId = (session.user as any)?.id;
        const userEmail = session.user?.email?.trim().toLowerCase();
        const userRole = (session.user as any)?.role;

        const orClauses: any[] = [];
        if (userId) orClauses.push({ id: userId });
        if (userEmail) orClauses.push({ email: { equals: userEmail, mode: "insensitive" } });

        const dbUser = orClauses.length > 0 ? await prisma.user.findFirst({
            where: { OR: orClauses },
            select: { id: true },
        }) : null;

        const activeUserId = dbUser?.id || userId;

        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: {
                space: { select: { id: true, ownerId: true, isService: true } },
                transaction: { select: { paymentStatus: true } },
            },
        });

        if (!booking) {
            return NextResponse.json({ message: "Rezervarea nu a fost găsită" }, { status: 404 });
        }

        const isOwner = booking.space.ownerId === activeUserId;
        const isCustomer = booking.renterId === activeUserId;
        const isAdmin = userRole === "ADMIN";

        if (!isOwner && !isCustomer && !isAdmin) {
            return NextResponse.json({ message: "Nu aveți permisiunea de a accesa această conversație" }, { status: 403 });
        }

        if (!isAdmin) {
            const eligibility = isBookingChatEligible(booking);
            if (!eligibility.eligible) {
                return NextResponse.json(
                    {
                        message: eligibility.reason,
                        isChatLocked: true,
                        lockedReason: eligibility.reason,
                    },
                    { status: 403 }
                );
            }
        }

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
            include: {
                space: true,
                booking: true,
            },
        });

        return NextResponse.json({ conversation });
    } catch (err: any) {
        console.error("POST conversation error:", err);
        return NextResponse.json({ message: "Failed to create conversation" }, { status: 500 });
    }
}
