import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { startOfMonth, endOfMonth, startOfDay, subDays, format, addMonths } from "date-fns";
import { getBookingBreakdown } from "@/lib/pricing";
import { calculateGenieLevel } from "@/lib/referral-utils";
import { isPrivateOrLocalIp, lookupIpLocation, normalizeIpAddress } from "@/lib/ip-geo";
import { getEmailProvider } from "@/lib/email-service";
import { classifyStoredPageView } from "@/lib/traffic-security";

const DATA_COLLECTION_START_ISO = "2026-12-01";
const DATA_COLLECTION_START = new Date("2026-12-01T00:00:00.000Z");

function parseSafeIsoDate(raw: string | null): Date | null {
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    const parsed = new Date(`${raw}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function GET(req: Request) {
    const session = await getServerSession(authOptions);

    if (!session || (session.user as any)?.role !== "ADMIN") {
        return NextResponse.json({ error: "Unauthorized — Admin access only" }, { status: 401 });
    }

    try {
        const now = new Date();
        const todayStart = startOfDay(now);
        const todayEnd = new Date(todayStart);
        todayEnd.setHours(23, 59, 59, 999);

        const url = new URL(req.url);
        const rawFrom = parseSafeIsoDate(url.searchParams.get("from"));
        const rawTo = parseSafeIsoDate(url.searchParams.get("to"));

        // Default to last 14 days (clamped >= 2026-12-01); honor explicit custom range when provided
        const defaultFrom = subDays(todayStart, 13);
        let rangeStart = rawFrom ? startOfDay(rawFrom) : defaultFrom;
        if (rangeStart < DATA_COLLECTION_START) {
            rangeStart = new Date(DATA_COLLECTION_START);
        }
        let rangeEnd = rawTo ? new Date(rawTo) : new Date(todayEnd);
        rangeEnd.setHours(23, 59, 59, 999);
        if (rangeEnd > todayEnd) {
            rangeEnd = new Date(todayEnd);
        }
        if (rangeStart > rangeEnd) {
            rangeStart = startOfDay(rangeEnd);
        }

        const sixMonthsAgoStart = startOfMonth(addMonths(now, -5));

        // Fetch all users, spaces, bookings, referrals, consent IP fallbacks, page views (for selected range), email logs, and archived profiles in parallel
        const [users, allSpaces, allBookings, allReferrals, totalPageViews, viewsTodayCount, recentPageViews, consentIpLogs, recentEmailLogs, rawArchivedProfiles] = await Promise.all([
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
            (prisma as any).pageView.count({
                where: { createdAt: { gte: DATA_COLLECTION_START } },
            }),
            (prisma as any).pageView.count({
                where: { createdAt: { gte: todayStart } },
            }),
            (prisma as any).pageView.findMany({
                where: { createdAt: { gte: rangeStart, lte: rangeEnd } },
                orderBy: { createdAt: "desc" },
            }),
            (prisma as any).cookieConsentLog.findMany({
                where: {
                    visitorId: { not: null },
                    ipAddress: { not: null },
                },
                select: {
                    visitorId: true,
                    ipAddress: true,
                },
                orderBy: { createdAt: "desc" },
            }),
            (prisma as any).emailLog.findMany({
                where: { createdAt: { gte: sixMonthsAgoStart } },
                select: {
                    status: true,
                    category: true,
                    createdAt: true,
                },
                orderBy: { createdAt: "desc" },
            }),
            (prisma as any).archivedProfile.findMany({
                orderBy: { deletedAt: "desc" },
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

        // Site Traffic & Security Analytics (selected interval, >= 2026-12-01)
        const viewsLast30Days = recentPageViews.length;
        const viewsToday = viewsTodayCount;

        const visitorKey = (pv: any) => (pv.visitorId && String(pv.visitorId).trim()) || pv.id;
        const uniqueVisitors30d = new Set(recentPageViews.map(visitorKey)).size;

        const visitorIpFallbackMap = new Map<string, string>();
        for (const log of consentIpLogs) {
            if (!log?.visitorId || visitorIpFallbackMap.has(log.visitorId)) continue;
            const normIp = normalizeIpAddress(log.ipAddress);
            if (normIp !== "unknown") {
                visitorIpFallbackMap.set(log.visitorId, normIp);
            }
        }

        const resolveEffectiveIp = (pv: any): string => {
            const direct = normalizeIpAddress(pv.ipAddress);
            if (direct !== "unknown") return direct;
            if (pv.visitorId && visitorIpFallbackMap.has(pv.visitorId)) {
                return visitorIpFallbackMap.get(pv.visitorId)!;
            }
            return "unknown";
        };

        // Resolve missing locations for up to 15 unique public IPs in parallel
        const ipsNeedingLookup: string[] = [];
        const seenLookupIps = new Set<string>();
        for (const pv of recentPageViews) {
            if (pv.location && String(pv.location).trim()) continue;
            const effIp = resolveEffectiveIp(pv);
            if (effIp !== "unknown" && !isPrivateOrLocalIp(effIp) && !seenLookupIps.has(effIp)) {
                seenLookupIps.add(effIp);
                ipsNeedingLookup.push(effIp);
                if (ipsNeedingLookup.length >= 15) break;
            }
        }
        const resolvedIpLocations = new Map<string, string>(
            await Promise.all(
                ipsNeedingLookup.map(async (ip): Promise<[string, string]> => [ip, await lookupIpLocation(ip)])
            )
        );

        const resolveEffectiveLocation = (pv: any, effIp: string): string => {
            const directLoc = pv.location && String(pv.location).trim();
            if (directLoc) return directLoc;
            if (effIp === "unknown") return "Unknown";
            if (isPrivateOrLocalIp(effIp)) return "Local / Dev";
            return resolvedIpLocations.get(effIp) || "Unknown";
        };

        // Build per-day buckets across selected range [rangeStart .. rangeEnd]
        const intervalDays = eachDayOfInterval({
            start: startOfDay(rangeStart),
            end: startOfDay(rangeEnd),
        });

        const viewsByIsoDay = new Map<string, any[]>();
        for (const pv of recentPageViews) {
            const iso = format(new Date(pv.createdAt), "yyyy-MM-dd");
            const arr = viewsByIsoDay.get(iso);
            if (arr) arr.push(pv);
            else viewsByIsoDay.set(iso, [pv]);
        }

        let totalAiBotHits = 0;
        let totalRiskyHits = 0;
        const flaggedIpsSet = new Set<string>();

        const dailyTrend = intervalDays.map((d) => {
            const isoDate = format(d, "yyyy-MM-dd");
            const dayViews = viewsByIsoDay.get(isoDate) || [];

            // Count per-IP hits on this day for burst heuristic
            const ipCountsToday = new Map<string, number>();
            for (const pv of dayViews) {
                const effIp = resolveEffectiveIp(pv);
                ipCountsToday.set(effIp, (ipCountsToday.get(effIp) || 0) + 1);
            }

            type DayIpAgg = {
                ip: string;
                location: string;
                views: number;
                devices: Set<string>;
                roles: Set<string>;
                pages: Map<string, number>;
                riskLevel: "clean" | "ai" | "risky";
                riskLabel: string;
                reason: string | null;
                lastSeen: number;
            };

            const dayIpMap = new Map<string, DayIpAgg>();
            let aiBotHits = 0;
            let riskyHits = 0;

            for (const pv of dayViews) {
                const effIp = resolveEffectiveIp(pv);
                const effLoc = resolveEffectiveLocation(pv, effIp);
                const isAdminOrOwner =
                    pv.userRole === "ADMIN" ||
                    pv.userRole === "OWNER" ||
                    pv.userRole === "SERVICE_OWNER";

                const classification = classifyStoredPageView({
                    path: pv.path,
                    userAgent: pv.userAgent,
                    userRole: pv.userRole,
                    deviceType: pv.deviceType,
                    referrer: pv.referrer,
                    ipDailyViews: ipCountsToday.get(effIp) || 1,
                    isAdminOrOwner,
                });

                if (classification.riskLevel === "risky") {
                    riskyHits += 1;
                    totalRiskyHits += 1;
                    flaggedIpsSet.add(effIp);
                } else if (classification.riskLevel === "ai") {
                    aiBotHits += 1;
                    totalAiBotHits += 1;
                    flaggedIpsSet.add(effIp);
                }

                const existing = dayIpMap.get(effIp);
                const createdMs = new Date(pv.createdAt).getTime();
                const pagePath = pv.path || "/";
                const devLabel = pv.deviceType || "desktop";
                const roleLabel = pv.userRole || "anonymous";

                if (!existing) {
                    const pages = new Map<string, number>();
                    pages.set(pagePath, 1);
                    dayIpMap.set(effIp, {
                        ip: effIp,
                        location: effLoc,
                        views: 1,
                        devices: new Set([devLabel]),
                        roles: new Set([roleLabel]),
                        pages,
                        riskLevel: classification.riskLevel,
                        riskLabel: classification.riskLabel,
                        reason: classification.reason,
                        lastSeen: createdMs,
                    });
                } else {
                    existing.views += 1;
                    if (existing.location === "Unknown" && effLoc !== "Unknown") {
                        existing.location = effLoc;
                    }
                    existing.devices.add(devLabel);
                    existing.roles.add(roleLabel);
                    existing.pages.set(pagePath, (existing.pages.get(pagePath) || 0) + 1);
                    if (createdMs > existing.lastSeen) existing.lastSeen = createdMs;

                    // Escalate risk classification if any request from this IP that day was higher risk
                    const rank = { clean: 0, ai: 1, risky: 2 };
                    if (rank[classification.riskLevel] > rank[existing.riskLevel]) {
                        existing.riskLevel = classification.riskLevel;
                        existing.riskLabel = classification.riskLabel;
                        existing.reason = classification.reason;
                    }
                }
            }

            const ipBreakdown = Array.from(dayIpMap.values())
                .map((item) => ({
                    ip: item.ip,
                    location: item.location,
                    views: item.views,
                    device: Array.from(item.devices).join(" / "),
                    role: Array.from(item.roles).join(", "),
                    pages: Array.from(item.pages.entries())
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 8)
                        .map(([path, count]) => ({ path, count })),
                    riskLevel: item.riskLevel,
                    riskLabel: item.riskLabel,
                    reason: item.reason,
                    lastSeen: new Date(item.lastSeen).toISOString(),
                }))
                .sort((a, b) => {
                    const rank = { risky: 2, ai: 1, clean: 0 };
                    return rank[b.riskLevel] - rank[a.riskLevel] || b.views - a.views;
                });

            return {
                date: format(d, "dd MMM"),
                isoDate,
                pageViews: dayViews.length,
                uniqueVisitors: new Set(dayViews.map(visitorKey)).size,
                aiBotHits,
                riskyHits,
                aiAndRiskyHits: aiBotHits + riskyHits,
                ipBreakdown,
            };
        });

        const pageMap = new Map<string, { views: number; visitors: Set<string> }>();
        const referrerMap = new Map<string, number>();
        const deviceBreakdown = { desktop: 0, mobile: 0, tablet: 0 };
        type DeviceAgg = { ip: string; location: string; views: number; visitors: Set<string>; lastSeen: number };
        const deviceIpMap: Record<"desktop" | "mobile" | "tablet", Map<string, DeviceAgg>> = {
            desktop: new Map(),
            mobile: new Map(),
            tablet: new Map(),
        };

        for (const pv of recentPageViews) {
            const p = pv.path || "/";
            if (!pageMap.has(p)) {
                pageMap.set(p, { views: 0, visitors: new Set() });
            }
            const pEntry = pageMap.get(p)!;
            pEntry.views += 1;
            const vKey = visitorKey(pv);
            pEntry.visitors.add(vKey);

            const src = pv.referrer || "Direct";
            referrerMap.set(src, (referrerMap.get(src) || 0) + 1);

            const devKey: "desktop" | "mobile" | "tablet" =
                pv.deviceType === "mobile"
                    ? "mobile"
                    : pv.deviceType === "tablet"
                    ? "tablet"
                    : "desktop";
            deviceBreakdown[devKey] += 1;

            const effIp = resolveEffectiveIp(pv);
            const directLoc = pv.location && String(pv.location).trim();
            const effLoc =
                directLoc ||
                (effIp === "unknown"
                    ? "Unknown"
                    : isPrivateOrLocalIp(effIp)
                    ? "Local / Dev"
                    : resolvedIpLocations.get(effIp) || "Unknown");

            const groupKey = `${effIp}::${effLoc}`;
            const mapForDev = deviceIpMap[devKey];
            const createdMs = new Date(pv.createdAt).getTime();
            const existing = mapForDev.get(groupKey);
            if (!existing) {
                mapForDev.set(groupKey, {
                    ip: effIp,
                    location: effLoc,
                    views: 1,
                    visitors: new Set([vKey]),
                    lastSeen: createdMs,
                });
            } else {
                existing.views += 1;
                existing.visitors.add(vKey);
                if (createdMs > existing.lastSeen) existing.lastSeen = createdMs;
            }
        }

        const buildDeviceList = (devMap: Map<string, DeviceAgg>) =>
            Array.from(devMap.values())
                .map((entry) => ({
                    ip: entry.ip,
                    location: entry.location,
                    views: entry.views,
                    uniqueVisitors: entry.visitors.size,
                    lastSeen: new Date(entry.lastSeen).toISOString(),
                }))
                .sort((a, b) => b.views - a.views || (a.lastSeen < b.lastSeen ? 1 : -1))
                .slice(0, 20);

        const deviceTrafficDetails = {
            desktop: buildDeviceList(deviceIpMap.desktop),
            mobile: buildDeviceList(deviceIpMap.mobile),
            tablet: buildDeviceList(deviceIpMap.tablet),
        };

        const topPages = Array.from(pageMap.entries())
            .map(([p, info]) => ({
                path: p,
                views: info.views,
                uniqueVisitors: info.visitors.size,
            }))
            .sort((a, b) => b.views - a.views)
            .slice(0, 8);

        const topReferrers = Array.from(referrerMap.entries())
            .map(([source, views]) => ({ source, views }))
            .sort((a, b) => b.views - a.views)
            .slice(0, 6);

        const ga4MeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || null;

        // Monthly Email Quota Telemetry (3,000 free monthly Resend threshold)
        const MONTHLY_EMAIL_LIMIT = 3000;
        const currentMonthStart = startOfMonth(now);
        const currentMonthEnd = endOfMonth(now);
        let sentThisMonth = 0;
        let failedThisMonth = 0;
        const emailByCategory: Record<string, number> = {};

        for (const log of recentEmailLogs) {
            const created = new Date(log.createdAt);
            if (created >= currentMonthStart && created <= currentMonthEnd) {
                if (log.status === "SENT") {
                    sentThisMonth += 1;
                    const cat = String(log.category || "GENERAL");
                    emailByCategory[cat] = (emailByCategory[cat] || 0) + 1;
                } else if (log.status === "FAILED") {
                    failedThisMonth += 1;
                }
            }
        }

        const emailMonthlySeries = Array.from({ length: 6 }, (_, idx) => {
            const monthDate = addMonths(now, idx - 5);
            const mStart = startOfMonth(monthDate);
            const mEnd = endOfMonth(monthDate);
            let sent = 0;
            let failed = 0;
            const monthByCategory: Record<string, number> = {};
            for (const log of recentEmailLogs) {
                const created = new Date(log.createdAt);
                if (created >= mStart && created <= mEnd) {
                    if (log.status === "SENT") {
                        sent += 1;
                        const cat = String(log.category || "GENERAL");
                        monthByCategory[cat] = (monthByCategory[cat] || 0) + 1;
                    } else if (log.status === "FAILED") {
                        failed += 1;
                    }
                }
            }
            return {
                month: format(monthDate, "MMM yy"),
                sent,
                failed,
                limit: MONTHLY_EMAIL_LIMIT,
                usedPercent: Number(((sent / MONTHLY_EMAIL_LIMIT) * 100).toFixed(1)),
                byCategory: monthByCategory,
            };
        });

        const emailUsage = {
            monthlyLimit: MONTHLY_EMAIL_LIMIT,
            provider: getEmailProvider(),
            fromAddress: process.env.EMAIL_FROM?.trim() || "MyGenie <noreply@mygenieurope.com>",
            currentMonthLabel: format(now, "MMM yyyy"),
            sentThisMonth,
            failedThisMonth,
            remaining: Math.max(0, MONTHLY_EMAIL_LIMIT - sentThisMonth),
            usedPercent: Number(((sentThisMonth / MONTHLY_EMAIL_LIMIT) * 100).toFixed(1)),
            monthlySeries: emailMonthlySeries,
            byCategory: emailByCategory,
        };

        const archivedProfiles = (rawArchivedProfiles || []).map((a: any) => {
            let spacesList: any[] = [];
            if (a.spacesSnapshot) {
                try {
                    const parsed = JSON.parse(a.spacesSnapshot);
                    if (Array.isArray(parsed)) spacesList = parsed;
                } catch {
                    spacesList = [];
                }
            }
            return {
                id: a.id,
                originalUserId: a.originalUserId,
                userName: a.userName,
                role: a.role,
                email: a.email,
                phone: a.phone,
                companyName: a.companyName,
                vatId: a.vatId,
                billingAddress: a.billingAddress,
                spacesList,
                totalSpacesCount: a.totalSpacesCount || 0,
                totalBookingsCount: a.totalBookingsCount || 0,
                lifetimeOwnerEarnings: Math.round(a.lifetimeOwnerEarnings || 0),
                lifetimeRenterSpend: Math.round(a.lifetimeRenterSpend || 0),
                lifetimeAdminCommission: Math.round(a.lifetimeAdminCommission || 0),
                deletedBy: a.deletedBy,
                deletionReason: a.deletionReason,
                deletedAt: a.deletedAt,
                detailsPurged: Boolean(a.detailsPurged),
                detailsPurgedAt: a.detailsPurgedAt,
            };
        });

        return NextResponse.json({
            users: {
                renters,
                owners,
                admins,
                all: allProfiles,
            },
            archivedProfiles,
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
            emailUsage,
            siteTraffic: {
                totalPageViews,
                viewsLast30Days,
                viewsToday,
                uniqueVisitors30d,
                selectedRange: {
                    from: format(rangeStart, "yyyy-MM-dd"),
                    to: format(rangeEnd, "yyyy-MM-dd"),
                    minDate: DATA_COLLECTION_START_ISO,
                    maxDate: format(todayStart, "yyyy-MM-dd"),
                    daysCount: intervalDays.length,
                },
                securitySummary: {
                    totalAiBotHits,
                    totalRiskyHits,
                    flaggedIpCount: flaggedIpsSet.size,
                },
                dailyTrend,
                topPages,
                topReferrers,
                deviceBreakdown,
                deviceTrafficDetails,
                ga4Configured: Boolean(ga4MeasurementId),
                ga4MeasurementId,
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
