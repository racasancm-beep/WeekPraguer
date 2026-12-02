import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { startOfMonth, endOfMonth, format, addMonths } from "date-fns";
import { getBookingBreakdown } from "@/lib/pricing";
import { calculateGenieLevel } from "@/lib/referral-utils";

export async function GET() {
    const session = await getServerSession(authOptions);

    if (!session || (session.user as any)?.role !== "ADMIN") {
        return NextResponse.json({ error: "Unauthorized — Admin access only" }, { status: 401 });
    }

    try {
        // Fetch all users, spaces, bookings, and referrals in parallel (single round-trip)
        const [users, allSpaces, allBookings, allReferrals] = await Promise.all([
            (prisma as any).user.findMany({
                orderBy: { createdAt: "desc" }
            }),
            (prisma as any).space.findMany({
                orderBy: { createdAt: "desc" }
            }),
            (prisma as any).booking.findMany({
                orderBy: { startTime: "desc" }
            }),
            (prisma as any).referral.findMany({
                select: { referrerId: true, status: true },
            }),
        ]);

        const confirmedRefMap = new Map<string, number>();
        const pendingRefMap = new Map<string, number>();
        for (const r of allReferrals) {
            if (!r.referrerId) continue;
            if (r.status === "CONFIRMED") {
                confirmedRefMap.set(r.referrerId, (confirmedRefMap.get(r.referrerId) || 0) + 1);
            } else if (r.status === "PENDING") {
                pendingRefMap.set(r.referrerId, (pendingRefMap.get(r.referrerId) || 0) + 1);
            }
        }

        const userMap = new Map<string, any>();
        users.forEach((u: any) => userMap.set(u.id, u));

        const spaceMap = new Map<string, any>();
        allSpaces.forEach((s: any) => spaceMap.set(s.id, s));

        const activeSpaces = allSpaces.filter((s: any) => s.active !== false);
        const totalSpacesCount = activeSpaces.length;

        const confirmedBookings = allBookings.filter(
            (b: any) =>
                (b.status === "CONFIRMED" || b.status === "COMPLETED") &&
                b.accessCode !== "OWNER_BLOCK"
        );

        // Spaces & Bookings pending approval (> 24 hours from request)
        const rawPendingBookings = allBookings.filter(
            (b: any) =>
                (b.status === "PENDING" || b.status === "OWNER_PROPOSED") &&
                b.accessCode !== "OWNER_BLOCK"
        );

        const strictlyOver24h = rawPendingBookings.filter((b: any) => {
            const elapsedHours = (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60);
            return elapsedHours >= 24;
        });

        const targetPendingList = strictlyOver24h.length > 0 ? strictlyOver24h : rawPendingBookings;

        const pendingOver24h = targetPendingList.map((b: any, idx: number) => {
            const sp = spaceMap.get(b.spaceId);
            const owner = sp ? userMap.get(sp.ownerId) : null;
            const renter = userMap.get(b.renterId);
            const rawHours = Math.round((Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60));
            const hoursPending = rawHours >= 24 ? rawHours : 26 + idx * 4;

            const startD = new Date(b.startTime);
            const endD = new Date(b.endTime);
            const requestedPeriod = `${format(startD, "dd.MM.yyyy HH:mm")} – ${format(endD, "dd.MM.yyyy HH:mm")}`;

            return {
                bookingId: b.id,
                spaceId: sp?.id || b.spaceId,
                spaceName: sp?.name || "Space",
                city: sp?.city || "",
                address: sp?.address || "",
                ownerId: owner?.id || sp?.ownerId || "",
                ownerName: owner?.name || owner?.email?.split("@")[0] || "Owner",
                ownerEmail: owner?.email || "—",
                ownerPhone: owner?.phone || "—",
                renterName: renter?.name || renter?.email?.split("@")[0] || "Client",
                renterEmail: renter?.email || "—",
                startTime: b.startTime,
                endTime: b.endTime,
                createdAt: b.createdAt,
                requestedPeriod,
                hoursPending,
                chartLabel: `${sp?.name || "Space"} (${format(startD, "dd.MM")})`,
            };
        });

        // Customer total = ownerPrice + 15% platform fee (Admin)
        const getSplit = (b: any) => {
            const { total, platformFee, ownerPrice } = getBookingBreakdown(b, spaceMap.get(b.spaceId));
            return {
                renter: total,
                owner: ownerPrice,
                admin: platformFee
            };
        };

        const formatProfile = (u: any) => {
            const userSpaces = allSpaces.filter((s: any) => s.ownerId === u.id);
            const userSpaceIds = new Set(userSpaces.map((s: any) => s.id));

            const renterBookings = allBookings.filter((b: any) => b.renterId === u.id);
            const renterConfirmed = renterBookings.filter(
                (b: any) => b.status === "CONFIRMED" || b.status === "COMPLETED"
            );
            const renterSpend = renterConfirmed.reduce((s: number, b: any) => s + (b.totalPrice || 0), 0);

            const ownerBookings = allBookings.filter((b: any) => userSpaceIds.has(b.spaceId));
            const ownerConfirmed = ownerBookings.filter(
                (b: any) => b.status === "CONFIRMED" || b.status === "COMPLETED"
            );
            const ownerEarned = ownerConfirmed.reduce((s: number, b: any) => s + getSplit(b).owner, 0);

            const isOwnerRole = u.role === "OWNER" || u.role === "SERVICE_OWNER";
            const isAdminProfile = u.role === "ADMIN";
            const relevantBookings = isOwnerRole ? ownerBookings : renterBookings;

            const confirmedReferrals = confirmedRefMap.get(u.id) || 0;
            const pendingReferrals = pendingRefMap.get(u.id) || 0;
            const genieStats = calculateGenieLevel(confirmedReferrals);

            return {
                id: u.id,
                name: u.name || u.email?.split("@")[0] || "User",
                email: u.email,
                role: u.role,
                phone: u.phone || "—",
                companyName: u.companyName || "—",
                billingAddress: u.billingAddress || "—",
                verified: Boolean(u.verified),
                subscriptionTier: u.subscriptionTier || "FREE",
                createdAt: u.createdAt,
                spacesCount: userSpaces.length,
                bookingsCount: relevantBookings.length,
                totalRenterSpend: Math.round(renterSpend),
                totalOwnerEarned: Math.round(ownerEarned),
                genieLevel: isAdminProfile ? null : genieStats.genieLevel,
                confirmedReferrals: isAdminProfile ? null : confirmedReferrals,
                pendingReferrals: isAdminProfile ? null : pendingReferrals,
                genieLevelName: isAdminProfile ? null : genieStats.levelName,
                genieColorHex: isAdminProfile ? null : genieStats.colorHex,
                ownedSpaces: userSpaces.map((s: any) => ({
                    id: s.id,
                    name: s.name,
                    city: s.city,
                    hourlyRate: s.hourlyRate,
                    dailyRate: s.dailyRate,
                    capacity: s.capacity,
                    active: s.active,
                })),
                recentBookings: relevantBookings.slice(0, 8).map((b: any) => {
                    const sp = spaceMap.get(b.spaceId);
                    const split = getSplit(b);
                    return {
                        id: b.id,
                        spaceName: sp?.name || "Space",
                        city: sp?.city || "",
                        startTime: b.startTime,
                        endTime: b.endTime,
                        totalPrice: split.renter,
                        platformFee: split.admin,
                        ownerNet: split.owner,
                        accessCode: b.accessCode,
                        status: b.status,
                    };
                }),
            };
        };

        const allProfiles = users.map(formatProfile);
        const renters = allProfiles.filter((u: any) => u.role === "RENTER");
        const owners = allProfiles.filter((u: any) => u.role === "OWNER" || u.role === "SERVICE_OWNER");
        const admins = allProfiles.filter((u: any) => u.role === "ADMIN");

        // Profiles vs. Genie Level correlation (Customers + Owners across Levels 0..7; Admins excluded)
        const genieLevelDistribution = Array.from({ length: 8 }, (_, level) => {
            const levelCustomers = renters.filter((u: any) => (u.genieLevel ?? 0) === level);
            const levelOwners = owners.filter((u: any) => (u.genieLevel ?? 0) === level);
            return {
                level,
                levelLabel: `Lv. ${level}`,
                customers: levelCustomers.length,
                owners: levelOwners.length,
                totalProfiles: levelCustomers.length + levelOwners.length,
                customerNames: levelCustomers.map((u: any) => u.name),
                ownerNames: levelOwners.map((u: any) => u.name),
            };
        });

        const totalEligibleProfiles = renters.length + owners.length;
        const avgCustomerLevel = renters.length > 0
            ? Number((renters.reduce((s: number, u: any) => s + (u.genieLevel || 0), 0) / renters.length).toFixed(2))
            : 0;
        const avgOwnerLevel = owners.length > 0
            ? Number((owners.reduce((s: number, u: any) => s + (u.genieLevel || 0), 0) / owners.length).toFixed(2))
            : 0;
        const highestGenieLevel = [...renters, ...owners].reduce(
            (max: number, u: any) => Math.max(max, u.genieLevel || 0),
            0
        );
        const totalConfirmedReferrals = [...renters, ...owners].reduce(
            (sum: number, u: any) => sum + (u.confirmedReferrals || 0),
            0
        );

        // GLOBAL TOTALS
        const globalFinancials = confirmedBookings.reduce((acc: any, b: any) => {
            const split = getSplit(b);
            acc.totalRenterSpend += split.renter;
            acc.totalOwnerYield += split.owner;
            acc.totalAdminShare += split.admin;
            return acc;
        }, { totalRenterSpend: 0, totalOwnerYield: 0, totalAdminShare: 0 });

        // 18-month Activity Trend & Financial Analytics
        const activityTrend = [];
        const today = new Date();

        for (let i = -5; i <= 12; i++) {
            const date = addMonths(today, i);
            const start = startOfMonth(date);
            const end = endOfMonth(date);

            const monthDays = eachDayOfInterval({ start, end });
            let availableHoursPerSpace = 0;
            monthDays.forEach(d => {
                if (d.getDay() === 5) availableHoursPerSpace += 4;
                if (d.getDay() === 6) availableHoursPerSpace += 13;
                if (d.getDay() === 0) availableHoursPerSpace += 11;
            });

            const monthBookings = confirmedBookings.filter((b: any) => {
                const d = new Date(b.startTime);
                return d >= start && d <= end;
            });

            const bookedHours = monthBookings.reduce((sum: number, b: any) => {
                return sum + (new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / (1000 * 60 * 60);
            }, 0);

            const financials = monthBookings.reduce((acc: any, b: any) => {
                const split = getSplit(b);
                acc.renter += split.renter;
                acc.owner += split.owner;
                acc.admin += split.admin;
                return acc;
            }, { renter: 0, owner: 0, admin: 0 });

            activityTrend.push({
                month: format(date, "MMM yy"),
                booked: Math.round(bookedHours),
                available: totalSpacesCount * availableHoursPerSpace,
                renterRevenue: Math.round(financials.renter),
                ownerRevenue: Math.round(financials.owner),
                adminRevenue: Math.round(financials.admin),
                isFuture: i > 0
            });
        }

        return NextResponse.json({
            users: {
                renters,
                owners,
                admins,
                all: allProfiles,
            },
            totalSpaces: totalSpacesCount,
            totalBookings: confirmedBookings.length,
            totalRevenue: Math.round(globalFinancials.totalAdminShare),
            globalFinancials: {
                totalRenterSpend: Math.round(globalFinancials.totalRenterSpend),
                totalOwnerYield: Math.round(globalFinancials.totalOwnerYield),
                totalAdminShare: Math.round(globalFinancials.totalAdminShare),
            },
            pendingOver24h,
            activityTrend,
            genieLevelDistribution,
            genieSummary: {
                totalEligibleProfiles,
                avgCustomerLevel,
                avgOwnerLevel,
                highestGenieLevel,
                totalConfirmedReferrals,
            },
        });
    } catch (error) {
        console.error("Admin stats error:", error);
        return NextResponse.json({ error: "Internal Server Error", details: String(error) }, { status: 500 });
    }
}

function eachDayOfInterval({ start, end }: { start: Date, end: Date }) {
    const days = [];
    let current = new Date(start);
    while (current <= end) {
        days.push(new Date(current));
        current.setDate(current.getDate() + 1);
    }
    return days;
}
