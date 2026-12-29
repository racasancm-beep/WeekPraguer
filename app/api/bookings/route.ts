import { NextResponse, after } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { calculatePricing } from "@/lib/pricing";
import { notifyInstantBookingConfirmed, notifyReservationPending } from "@/lib/notifications";
import { checkAndQualifyReferralsForBooking } from "@/lib/referral";
import {
    resolveSpaceTimeZone,
    usesSpaceTimezoneRule,
    wallClockToUtcDate,
} from "@/lib/booking-time";

async function resolveSessionUserId(session: any): Promise<string | null> {
    const rawId = (session?.user as any)?.id;
    const rawEmail = session?.user?.email;

    if (rawId) {
        const byId = await prisma.user.findUnique({ where: { id: rawId }, select: { id: true } });
        if (byId) return byId.id;
    }

    if (rawEmail) {
        const byEmail = await prisma.user.findFirst({
            where: { email: { equals: String(rawEmail).trim(), mode: "insensitive" } },
            select: { id: true },
        });
        if (byEmail) return byEmail.id;
    }

    return null;
}

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const forwardedFor = req.headers.get("x-forwarded-for");
    const ip = forwardedFor ? forwardedFor.split(",")[0] : "127.0.0.1";

    try {
        const body = await req.json();
        const { spaceId, isOwnerBlock } = body;

        let slots = body.slots;
        if (!slots && body.startTime) {
            slots = [
                {
                    date: body.startTime,
                    isFullDay: body.isHourly === false,
                    startTime: "09:00",
                    endTime: "18:00",
                },
            ];
        }

        if (!slots || slots.length === 0) {
            return NextResponse.json({ error: "No slots provided" }, { status: 400 });
        }

        const space = await prisma.space.findUnique({
            where: { id: spaceId },
            include: { owner: { select: { id: true, email: true, name: true, role: true } } },
        });
        if (!space) {
            return NextResponse.json({ error: "Space not found", message: "Space not found" }, { status: 404 });
        }

        const resolvedUserId = await resolveSessionUserId(session);
        // H2-04 fix: Never fall back to space.ownerId when session user cannot be resolved
        if (!resolvedUserId) {
            return NextResponse.json({ error: "Unauthorized", message: "Unauthorized" }, { status: 401 });
        }
        const userId = resolvedUserId;
        const userRole = (session.user as any)?.role;
        const sessionEmail = session.user?.email?.trim().toLowerCase();
        const isOwnerUser =
            (userRole === "OWNER" || userRole === "SERVICE_OWNER") &&
            (userId === space.ownerId ||
                (Boolean(sessionEmail) && space.owner?.email?.trim().toLowerCase() === sessionEmail));

        if (!isOwnerUser && !space.active) {
            return NextResponse.json(
                { error: "Space is currently inactive", message: "Space is currently inactive" },
                { status: 400 }
            );
        }

        if (isOwnerBlock === true && !isOwnerUser) {
            return NextResponse.json(
                { error: "Forbidden: only the owner of this space can block dates", message: "Forbidden: only the owner of this space can block dates" },
                { status: 403 }
            );
        }

        // OWNER CALENDAR BLOCK MODE (No approval needed, immediate CONFIRMED block, 100% occupancy from other sources)
        if (isOwnerUser && isOwnerBlock !== false) {
            const createdBlocks = await prisma.$transaction(async (tx) => {
                const blocks = [];

                for (const slot of slots) {
                    const dateStr = typeof slot.date === "string" ? slot.date : String(slot.date);
                    const datePart = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
                    const [y, m, d] = datePart.split("-").map(Number);

                    // Block entire day in UTC (00:00:00 to 23:59:59) so 100% of the day is unavailable
                    const start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
                    const end = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));

                    const existingBlock = await tx.booking.findFirst({
                        where: {
                            spaceId,
                            status: { notIn: ["CANCELLED", "REJECTED"] },
                            accessCode: "OWNER_BLOCK",
                            startTime: { lte: end },
                            endTime: { gte: start },
                        },
                    });

                    if (existingBlock) {
                        blocks.push(existingBlock);
                        continue;
                    }

                    const block = await tx.booking.create({
                        data: {
                            spaceId,
                            renterId: userId,
                            startTime: start,
                            endTime: end,
                            isHourly: false,
                            basePrice: 0,
                            cleaningFee: 0,
                            insurance: 0,
                            totalPrice: 0,
                            commission: 0,
                            ownerEarnings: 0,
                            adminEarnings: 0,
                            status: "CONFIRMED",
                            accessCode: "OWNER_BLOCK",
                            termsAcceptedAt: new Date(),
                            termsAcceptedIp: ip,
                        },
                    });

                    blocks.push(block);
                }

                return blocks;
            });

            return NextResponse.json({
                success: true,
                isOwnerBlock: true,
                count: createdBlocks.length,
                blocks: createdBlocks,
            });
        }

        // STANDARD RENTER BOOKING MODE
        const isServiceBooking = Boolean(space.isService);
        let validatedGuestCount: number | null = null;
        if (!isServiceBooking) {
            const parsedGuestCount = Number(body.guestCount);
            if (!Number.isInteger(parsedGuestCount) || parsedGuestCount < 1) {
                return NextResponse.json(
                    {
                        error: "Te rugăm să introduci numărul de persoane (minim 1).",
                        message: "Te rugăm să introduci numărul de persoane (minim 1).",
                    },
                    { status: 400 }
                );
            }
            if (space.capacity > 0 && parsedGuestCount > space.capacity) {
                return NextResponse.json(
                    {
                        error: `Numărul de persoane nu poate depăși capacitatea maximă de ${space.capacity}.`,
                        message: `Numărul de persoane nu poate depăși capacitatea maximă de ${space.capacity}.`,
                    },
                    { status: 400 }
                );
            }
            validatedGuestCount = parsedGuestCount;
        }

        const result = await prisma.$transaction(async (tx) => {
            const bookings = [];

            for (const slot of slots) {
                const dateStr = typeof slot.date === "string" ? slot.date : String(slot.date);
                const datePart = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
                const [y, m, d] = datePart.split("-").map(Number);
                const [sH, sM] = (slot.startTime || "09:00").split(":").map(Number);
                const [eH, eM] = (slot.endTime || "18:00").split(":").map(Number);

                const useSpaceTz = usesSpaceTimezoneRule(space.createdAt);
                const spaceTz = useSpaceTz ? resolveSpaceTimeZone(space) : null;

                const start = spaceTz
                    ? wallClockToUtcDate(datePart, slot.isFullDay ? "08:00" : (slot.startTime || "09:00"), spaceTz)
                    : slot.isFullDay
                    ? new Date(Date.UTC(y, m - 1, d, 8, 0, 0))
                    : new Date(Date.UTC(y, m - 1, d, sH, sM));
                const end = spaceTz
                    ? wallClockToUtcDate(datePart, slot.isFullDay ? "20:00" : (slot.endTime || "18:00"), spaceTz)
                    : slot.isFullDay
                    ? new Date(Date.UTC(y, m - 1, d, 20, 0, 0))
                    : new Date(Date.UTC(y, m - 1, d, eH, eM));

                // H2-03 fix: Strictly validate time bounds so inverted/invalid ranges cannot produce zero-price bookings or bypass overlap checks
                if (
                    Number.isNaN(start.getTime()) ||
                    Number.isNaN(end.getTime()) ||
                    end.getTime() <= start.getTime()
                ) {
                    throw new Error(`Invalid booking time range on ${datePart}`);
                }
                const durationMinutes = (end.getTime() - start.getTime()) / (60 * 1000);
                if (!slot.isFullDay && durationMinutes < 60) {
                    throw new Error(`Minimum booking duration is 1 hour on ${datePart}`);
                }

                const dayStart = spaceTz
                    ? wallClockToUtcDate(datePart, "00:00", spaceTz, 0, 0)
                    : new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
                const dayEnd = spaceTz
                    ? wallClockToUtcDate(datePart, "23:59", spaceTz, 59, 999)
                    : new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999));

                // Preparation buffer between consecutive bookings (ONLY for INSTANT_BOOK spaces & services)
                const prepBufferMinutes =
                    space.bookingMode === "INSTANT_BOOK"
                        ? Math.min(720, Math.max(0, Math.round(Number((space as any).prepBufferMinutes) || 0)))
                        : 0;
                const bufferMs = prepBufferMinutes * 60 * 1000;
                const startMinusBuffer = new Date(start.getTime() - bufferMs);
                const endPlusBuffer = new Date(end.getTime() + bufferMs);

                // Check if the day is blocked by Owner or has overlapping confirmed/pending bookings (+ prep buffer)
                const overlapping = await tx.booking.findFirst({
                    where: {
                        spaceId,
                        status: { notIn: ["CANCELLED", "REJECTED"] },
                        OR: [
                            { startTime: { lt: end }, endTime: { gt: start } },
                            ...(bufferMs > 0
                                ? [
                                      {
                                          AND: [
                                              {
                                                  OR: [
                                                      { accessCode: null },
                                                      { accessCode: { not: "OWNER_BLOCK" } },
                                                  ],
                                              },
                                              { startTime: { lt: endPlusBuffer } },
                                              { endTime: { gt: startMinusBuffer } },
                                          ],
                                      },
                                  ]
                                : []),
                            {
                                accessCode: "OWNER_BLOCK",
                                startTime: { lte: dayEnd },
                                endTime: { gte: dayStart },
                            },
                        ],
                    },
                });

                if (overlapping) {
                    const isDirectOverlap =
                        overlapping.startTime.getTime() < end.getTime() &&
                        overlapping.endTime.getTime() > start.getTime();
                    throw new Error(
                        overlapping.accessCode === "OWNER_BLOCK"
                            ? `Space is blocked and not available for booking on ${datePart} (100% occupancy from other sources)`
                            : !isDirectOverlap && prepBufferMinutes > 0
                            ? `This time slot falls within the owner's ${prepBufferMinutes}-minute preparation buffer between consecutive bookings on ${datePart}`
                            : `Space is already booked on ${datePart} between ${slot.startTime} - ${slot.endTime}`
                    );
                }

                const isService = Boolean(space.isService);
                const chosenPolicy = body.pricingOption || "FLEXIBLE";
                let effectiveHourlyRate = space.hourlyRate;
                let effectiveDailyRate = space.dailyRate;

                if (!isService) {
                    if (chosenPolicy === "NON_REFUNDABLE" && Number((space as any).priceNonRefundable) > 0) {
                        effectiveHourlyRate = Number((space as any).priceNonRefundable);
                        effectiveDailyRate = Math.round(effectiveHourlyRate * 8);
                    } else if (chosenPolicy === "MODERATE" && Number((space as any).priceModerate) > 0) {
                        effectiveHourlyRate = Number((space as any).priceModerate);
                        effectiveDailyRate = Math.round(effectiveHourlyRate * 8);
                    } else if (chosenPolicy === "FLEXIBLE" && Number((space as any).priceFlexible) > 0) {
                        effectiveHourlyRate = Number((space as any).priceFlexible);
                        effectiveDailyRate = Math.round(effectiveHourlyRate * 8);
                    }
                }

                const pricing = calculatePricing(
                    slot.isFullDay
                        ? effectiveDailyRate
                        : ((end.getTime() - start.getTime()) / (1000 * 60 * 60)) * effectiveHourlyRate,
                    Boolean((space as any).selfCleaning),
                    isService,
                    (space as any).platformFeePercent
                );

                const isInstantBook = (space as any).bookingMode === "INSTANT_BOOK";
                const generatedAccessCode = isInstantBook
                    ? (space.accessCode && space.accessCode.trim()
                          ? space.accessCode.trim()
                          : String(Math.floor(100000 + Math.random() * 900000)))
                    : null;
                const instantPaymentId = isInstantBook
                    ? `INSTANT_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`
                    : null;

                const booking = await tx.booking.create({
                    data: {
                        spaceId,
                        renterId: userId,
                        startTime: start,
                        endTime: end,
                        isHourly: !slot.isFullDay,
                        guestCount: validatedGuestCount,
                        basePrice: pricing.basePrice,
                        cleaningFee: pricing.cleaningFee,
                        insurance: pricing.insurance,
                        totalPrice: pricing.totalPrice,
                        commission: pricing.commission,
                        ownerEarnings: pricing.ownerPayout,
                        adminEarnings: pricing.commission,
                        status: isInstantBook ? "CONFIRMED" : "PENDING",
                        bookingMode: isInstantBook ? "INSTANT_BOOK" : "REQUEST_APPROVAL",
                        accessCode: generatedAccessCode,
                        paymentId: instantPaymentId,
                        cancellationPolicy: isService ? null : chosenPolicy,
                        pricingOption: isService ? null : chosenPolicy,
                        termsAcceptedAt: new Date(),
                        termsAcceptedIp: ip,
                    },
                });

                if (isInstantBook) {
                    await tx.transaction.upsert({
                        where: { bookingId: booking.id },
                        create: {
                            bookingId: booking.id,
                            amount: pricing.totalPrice,
                            currency: "RON",
                            stripePaymentId: instantPaymentId,
                            paymentStatus: "COMPLETED",
                        },
                        update: {
                            amount: pricing.totalPrice,
                            stripePaymentId: instantPaymentId,
                            paymentStatus: "COMPLETED",
                        },
                    });
                }

                // Auto-create conversation so customer and space/service owner can immediately message each other
                await tx.conversation.upsert({
                    where: { bookingId: booking.id },
                    create: {
                        bookingId: booking.id,
                        spaceId: booking.spaceId,
                        ownerId: space.ownerId,
                        customerId: booking.renterId,
                        status: "ACTIVE",
                    },
                    update: {},
                });

                bookings.push(booking);
            }

            return bookings;
        });

        const isInstantBook = (space as any).bookingMode === "INSTANT_BOOK";

        if (result.length > 0) {
            const renterUser = await prisma.user.findUnique({
                where: { id: userId },
                select: { id: true, email: true, name: true, role: true },
            });
            const spaceMeta = {
                id: space.id,
                name: space.name,
                isService: space.isService,
                city: space.city,
                latitude: space.latitude,
                longitude: space.longitude,
                createdAt: space.createdAt,
            };
            after(async () => {
                if (isInstantBook) {
                    await notifyInstantBookingConfirmed({
                        bookings: result,
                        space: spaceMeta,
                        owner: space.owner,
                        renter: renterUser,
                    });
                    for (const bk of result) {
                        await checkAndQualifyReferralsForBooking({
                            renterId: session.user.id,
                            ownerId: space.ownerId,
                            bookingId: bk.id,
                        }).catch(() => {});
                    }
                } else {
                    await notifyReservationPending({
                        bookings: result,
                        space: spaceMeta,
                        owner: space.owner,
                        renter: renterUser,
                    });
                }
            });
        }

        return NextResponse.json({
            success: true,
            count: result.length,
            bookingMode: isInstantBook ? "INSTANT_BOOK" : "REQUEST_APPROVAL",
            instantConfirmed: isInstantBook,
            bookingId: result[0]?.id || null,
        });
    } catch (error: any) {
        console.error("Booking error:", error);
        return NextResponse.json(
            { error: error.message || "Internal Server Error", message: error.message || "Internal Server Error" },
            { status: 400 }
        );
    }
}

export async function DELETE(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) {
            return NextResponse.json({ error: "Missing booking ID" }, { status: 400 });
        }

        const booking = await prisma.booking.findUnique({
            where: { id },
            include: { space: { include: { owner: { select: { email: true } } } } },
        });

        if (!booking) {
            return NextResponse.json({ error: "Block not found" }, { status: 404 });
        }

        // H2-11 fix: Only allow deleting OWNER_BLOCK entries — real customer bookings must use CANCEL_BY_OWNER
        if (booking.accessCode !== "OWNER_BLOCK") {
            return NextResponse.json(
                { error: "Only owner calendar blocks can be deleted. Use cancellation for customer bookings." },
                { status: 400 }
            );
        }

        const userId = await resolveSessionUserId(session);
        const role = (session.user as any)?.role;
        const sessionEmail = session.user?.email?.trim().toLowerCase();
        const isAuthorized =
            (role === "OWNER" || role === "SERVICE_OWNER") &&
            Boolean(
                (userId && booking.space.ownerId === userId) ||
                (sessionEmail && booking.space.owner?.email?.trim().toLowerCase() === sessionEmail)
            );

        if (!isAuthorized) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        await prisma.booking.delete({ where: { id } });
        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Delete block error:", error);
        return NextResponse.json({ error: error.message || "Failed to remove block" }, { status: 500 });
    }
}
