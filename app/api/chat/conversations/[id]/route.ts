import { NextResponse, after } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkAndSendBookingReminders, isChatActive } from "@/lib/chat-reminders";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";
import { isChatMessageVisibleToUser } from "@/lib/chat-visibility";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";
import { notifyChatMessageReceived } from "@/lib/notifications";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const isPoll = new URL(req.url).searchParams.get("poll") === "1";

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

        // Trigger reminder check for this booking only on initial open/non-poll for spaces, NEVER for services
        if (!isPoll && !conversation.space?.isService) {
            checkAndSendBookingReminders(conversation.bookingId).catch((e) => console.error("Reminder check error:", e));
        }

        let safeSpacePhotos: { url: string }[] | undefined = undefined;
        if (!isPoll && conversation.space?.id) {
            const safePhotoMap = await fetchSafePhotosBySpaceIds([conversation.space.id], { firstOnly: true });
            safeSpacePhotos = (safePhotoMap.get(conversation.space.id) || []).map((p) => ({ url: p.url }));
        }

        const isService = Boolean(conversation.space?.isService);
        const activeStatus = isChatActive(conversation.booking.endTime, isService);
        const eligibility = isBookingChatEligible({
            status: conversation.booking.status,
            paymentId: conversation.booking.paymentId,
            space: { isService },
            transaction: conversation.booking.transaction,
        });

        // Mark messages as read independently for both roles (handles self-booked tests too)
        if (isOwner) {
            await prisma.chatMessage.updateMany({
                where: { conversationId: id, readByOwner: false },
                data: { readByOwner: true },
            });
        }
        if (isCustomer && eligibility.eligible) {
            await prisma.chatMessage.updateMany({
                where: { conversationId: id, readByCustomer: false },
                data: { readByCustomer: true },
            });
        }

        // Filter automated/service messages by role visibility and redact peer email for non-admins
        const filteredMessages = conversation.messages
            .filter((m) =>
                isChatMessageVisibleToUser(m, {
                    isOwner,
                    isCustomer,
                    isAdmin,
                    isService,
                })
            )
            .map((m) => {
                if (isAdmin || m.senderId === activeUserId) return m;
                return {
                    ...m,
                    sender: m.sender ? { id: m.sender.id, name: m.sender.name } : null,
                };
            });

        const sanitizeParty = (party: { id: string; name: string | null; email: string } | null, keepEmail: boolean) =>
            !party ? null : keepEmail ? party : { id: party.id, name: party.name };

        const sanitizedOwner = sanitizeParty(conversation.owner, isAdmin || isOwner);
        const sanitizedCustomer = sanitizeParty(conversation.customer, isAdmin || isCustomer);
        const otherParty = isOwner ? sanitizedCustomer : sanitizedOwner;
        const canRevealAccessSecrets = isOwner || isAdmin || eligibility.eligible;

        return NextResponse.json({
            conversation: {
                ...conversation,
                booking: {
                    ...conversation.booking,
                    accessCode: canRevealAccessSecrets ? conversation.booking.accessCode : null,
                },
                space: conversation.space
                    ? {
                          ...conversation.space,
                          accessCode: canRevealAccessSecrets ? conversation.space.accessCode : null,
                          reminder24hTemplate: isOwner || isAdmin ? conversation.space.reminder24hTemplate : null,
                          reminder12hTemplate: isOwner || isAdmin ? conversation.space.reminder12hTemplate : null,
                          ...(safeSpacePhotos !== undefined ? { photos: safeSpacePhotos } : {}),
                      }
                    : conversation.space,
                owner: sanitizedOwner,
                customer: sanitizedCustomer,
                messages: filteredMessages,
                activeStatus,
                isChatLocked: !eligibility.eligible,
                lockedReason: eligibility.reason,
                isUserOwner: isOwner,
                otherParty,
            },
        });
    } catch (err: any) {
        console.error("GET conversation [id] error:", err);
        return NextResponse.json({ message: "Server error" }, { status: 500 });
    }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const isPoll = new URL(req.url).searchParams.get("poll") === "1";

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
                        id: true,
                        endTime: true,
                        status: true,
                        paymentId: true,
                        transaction: { select: { paymentStatus: true } },
                    },
                },
                space: { select: { id: true, name: true, isService: true } },
                owner: { select: { id: true, name: true, email: true, role: true } },
                customer: { select: { id: true, name: true, email: true, role: true } },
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

        // Strict Chat Gating:
        // - Spaces: CONFIRMED/COMPLETED AND payment completed
        // - Services: CONFIRMED/COMPLETED (not linked to payment)
        if (!isAdmin) {
            const eligibility = isBookingChatEligible({
                status: conversation.booking.status,
                paymentId: conversation.booking.paymentId,
                space: { isService },
                transaction: conversation.booking.transaction,
            });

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

        const activeStatus = isChatActive(conversation.booking.endTime, isService);

        // Check active chat window:
        // For services: sending messages is permitted until 24 hours after the service date.
        // For spaces: permitted until 48 hours after check-out.
        if (activeStatus.isExpired) {
            return NextResponse.json(
                {
                    message: isService
                        ? "Acest chat a fost închis automat la 24 de ore după data serviciului."
                        : "Acest chat a fost închis automat la 48 de ore după check-out.",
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

        // Email notification strictly to recipient(s) receiving a message (never the sender)
        const recipients = isOwner && !isCustomer
            ? (conversation.customer && conversation.customer.id !== activeUserId
                  ? [conversation.customer]
                  : [])
            : isCustomer && !isOwner
            ? (conversation.owner && conversation.owner.id !== activeUserId
                  ? [conversation.owner]
                  : [])
            : isAdmin
            ? [conversation.owner, conversation.customer].filter(
                  (u): u is NonNullable<typeof u> => Boolean(u && u.id !== activeUserId)
              )
            : [];

        if (recipients.length > 0) {
            const senderName =
                message.sender?.name ||
                (isOwner
                    ? conversation.owner?.name || "Gazdă MyGenie"
                    : isCustomer
                    ? conversation.customer?.name || "Client MyGenie"
                    : "Suport MyGenie");
            const spaceName = conversation.space?.name || "Rezervare MyGenie";

            after(async () => {
                for (const recipient of recipients) {
                    await notifyChatMessageReceived({
                        conversationId: id,
                        bookingId: conversation.bookingId,
                        spaceName,
                        senderName,
                        recipient,
                        contentPreview: content,
                    });
                }
            });
        }

        return NextResponse.json({ message });
    } catch (err: any) {
        console.error("POST message error:", err);
        return NextResponse.json({ message: "Failed to send message" }, { status: 500 });
    }
}
