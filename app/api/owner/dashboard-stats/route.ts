import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { startOfMonth, endOfMonth, format, addMonths, subDays } from "date-fns";
import { getBookingBreakdown } from "@/lib/pricing";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";

export async function GET(req: Request) {
    const session = await getServerSession(authOptions);
    const role = (session?.user as any)?.role;

    if (!session || (role !== "OWNER" && role !== "ADMIN" && role !== "SERVICE_OWNER")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const targetUserId = searchParams.get("userId");

        // If ADMIN is viewing without a specific userId, show aggregated stats across ALL owners/spaces
        const resolvedUser = await resolveAuthenticatedUser(session);
        const resolvedOwnerId = resolvedUser?.id || (session.user as any).id;

        const ownerOrClauses: any[] = [];
        if (resolvedOwnerId) ownerOrClauses.push({ ownerId: resolvedOwnerId });
        if ((session.user as any)?.id && (session.user as any).id !== resolvedOwnerId) {
            ownerOrClauses.push({ ownerId: (session.user as any).id });
        }
        if (session.user?.email) {
            ownerOrClauses.push({ owner: { email: { equals: session.user.email.trim(), mode: "insensitive" } } });
        }

        const spaceFilter =
            role === "ADMIN"
                ? targetUserId
                    ? { ownerId: targetUserId }
                    : {}
                : { OR: ownerOrClauses };

        const spaces = await (prisma as any).space.findMany({
            where: spaceFilter,
            orderBy: { createdAt: "desc" },
        });
        const spaceIds = spaces.map((s: any) => s.id);

        let inspectedUser = null;
        if (role === "ADMIN" && targetUserId) {
            inspectedUser = await (prisma as any).user.findUnique({
                where: { id: targetUserId },
                select: { id: true, name: true, email: true, role: true }
            });
        }

        const pendingBookings = await (prisma as any).booking.findMany({
            where: {
                spaceId: { in: spaceIds },
                status: { in: ["PENDING", "OWNER_PROPOSED"] },
                OR: [{ accessCode: null }, { accessCode: { not: "OWNER_BLOCK" } }],
            },
            include: {
                space: {
                    include: {
                        owner: {
                            select: {
                                id: true,
                                name: true,
                                ...(role === "ADMIN" ? { email: true, phone: true } : {}),
                            },
                        },
                    },
                },
                renter: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                        ...(role === "ADMIN" ? { email: true, phone: true } : {}),
                    },
                },
                transaction: true,
            },
            orderBy: { createdAt: "desc" }
        });

        const rawBookings = await (prisma as any).booking.findMany({
            where: { spaceId: { in: spaceIds }, status: { in: ["CONFIRMED", "COMPLETED", "REJECTED"] } },
            include: {
                space: true,
                renter: {
                    select: {
                        id: true,
                        name: true,
                        companyName: true,
                        ...(role === "ADMIN" ? { email: true, phone: true } : {}),
                    },
                },
                transaction: true,
            },
            orderBy: { startTime: "asc" }
        });

        // Owner earnings = the amount the owner put for the space (rejected bookings and owner blocks earn 0)
        const calculateOwnerEarnings = (b: any) => {
            if (b.accessCode === "OWNER_BLOCK" || b.status === "REJECTED" || b.status === "CANCELLED") return 0;
            return getBookingBreakdown(b).ownerPrice;
        };

        const normalizeBookingWithPlatformFee = (b: any) => {
            const { total, platformFee, ownerPrice } = getBookingBreakdown(b);
            return {
                ...b,
                basePrice: ownerPrice,
                ownerPrice,
                totalPrice: total,
                platformFee,
                commission: platformFee,
                ownerEarnings: ownerPrice,
                adminEarnings: platformFee,
            };
        };

        const normalizedPendingBookings = pendingBookings.map(normalizeBookingWithPlatformFee);
        const normalizedRawBookings = rawBookings.map(normalizeBookingWithPlatformFee);

        const totalRevenue = normalizedRawBookings.reduce((sum: number, b: any) => sum + calculateOwnerEarnings(b), 0);
        const totalCount = normalizedRawBookings.filter((b: any) => b.accessCode !== "OWNER_BLOCK").length;

        const lastWeekDate = subDays(new Date(), 7);
        const newBookingsLastWeek = await (prisma as any).booking.count({
            where: {
                spaceId: { in: spaceIds },
                createdAt: { gte: lastWeekDate }
            }
        });

        const chartData = [];
        const today = new Date();

        for (let i = -3; i <= 3; i++) {
            const date = addMonths(today, i);
            const start = startOfMonth(date);
            const end = endOfMonth(date);

            const monthBookings = normalizedRawBookings.filter((b: any) => {
                const d = new Date(b.startTime);
                return d >= start && d <= end;
            });

            const amount = monthBookings.reduce((sum: number, b: any) => sum + calculateOwnerEarnings(b), 0);

            chartData.push({
                name: format(date, "MMM"),
                total: amount,
                isActual: i <= 0 || amount > 0,
                isProjection: i > 0 && amount === 0
            });
        }

        const currentMonthIdx = 3;
        const revenueThisMonth = chartData[currentMonthIdx].total;
        const revenueLastMonth = chartData[currentMonthIdx - 1].total;

        let growth = 0;
        if (revenueLastMonth > 0) {
            growth = ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100;
        } else if (revenueThisMonth > 0) {
            growth = 100;
        }

        const activeMonths = chartData.filter(d => d.total > 0 && d.isActual);
        const avgRevenue = activeMonths.length > 0
            ? activeMonths.reduce((sum, item) => sum + item.total, 0) / activeMonths.length
            : 0;

        chartData.forEach(d => {
            if (d.isProjection) d.total = avgRevenue;
        });

        // Fetch bookings where the current owner is the CUSTOMER (booked another space/service)
        const customerOrClauses: any[] = [];
        if (resolvedOwnerId) customerOrClauses.push({ renterId: resolvedOwnerId });
        if (session.user?.email) customerOrClauses.push({ renter: { email: { equals: session.user.email.trim(), mode: "insensitive" } } });

        const rawCustomerBookings = customerOrClauses.length > 0 ? await (prisma as any).booking.findMany({
            where: {
                OR: customerOrClauses,
                space: { ownerId: { not: resolvedOwnerId } },
                AND: [
                    {
                        OR: [{ accessCode: null }, { accessCode: { not: "OWNER_BLOCK" } }],
                    },
                ],
            },
            include: {
                space: {
                    include: {
                        owner: {
                            select: {
                                id: true,
                                name: true,
                                ...(role === "ADMIN" ? { email: true, phone: true } : {}),
                            },
                        },
                    },
                },
                transaction: true,
                conversation: { select: { id: true } },
            },
            orderBy: { createdAt: "desc" },
        }) : [];

        const allPhotoSpaceIds = Array.from(
            new Set([
                ...spaceIds,
                ...rawCustomerBookings
                    .map((b: any) => b.space?.id)
                    .filter((sid: any): sid is string => Boolean(sid)),
            ])
        );
        const safePhotoMap = await fetchSafePhotosBySpaceIds(allPhotoSpaceIds, { firstOnly: true });

        const spacesWithSafePhotos = spaces.map((s: any) => ({
            ...s,
            photos: safePhotoMap.get(s.id) || [],
        }));

        const normalizedCustomerBookings = rawCustomerBookings
            .map(normalizeBookingWithPlatformFee)
            .map((b: any) => ({
                ...b,
                space: b.space
                    ? {
                          ...b.space,
                          photos: safePhotoMap.get(b.space.id) || [],
                      }
                    : b.space,
            }));

        return NextResponse.json({
            revenue: totalRevenue,
            revenueThisMonth,
            revenueLastMonth,
            growth: growth.toFixed(1),
            count: totalCount,
            newBookingsTrend: newBookingsLastWeek,
            pendingBookings: normalizedPendingBookings,
            inspectedUser,
            bookings: [...normalizedRawBookings].sort((a: any, b: any) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            ),
            myCustomerBookings: normalizedCustomerBookings,
            chartData,
            spaces: spacesWithSafePhotos
        });
    } catch (error) {
        console.error("Owner stats error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
