import { expandBookingDateKeys } from "./utils";

export interface SpaceOccupancyResult {
    isOccupiedNow: boolean;
    isCurrentlyBlockedByOwner: boolean;
    isCurrentlyFullyBooked: boolean;
    activeOwnerBlocks: any[];
    upcomingOwnerBlocks: any[];
    activeFullyBookedBookings: any[];
    activeBlockedPeriods: string[];
    activeFullyBookedPeriods: string[];
    occupancyPercentToday: number;
}

function formatKeyDmy(key: string): string {
    const [y, m, d] = key.split("-");
    return `${d}.${m}.${y}`;
}

function formatBookingDateRanges(bookings: any[]): string[] {
    const allKeysSet = new Set<string>();
    for (const bk of bookings) {
        if (bk?.status === "CANCELLED" || bk?.status === "REJECTED") continue;
        for (const k of expandBookingDateKeys(bk)) {
            allKeysSet.add(k);
        }
    }

    const sortedKeys = Array.from(allKeysSet).sort();
    if (sortedKeys.length === 0) return [];

    const ranges: { start: string; end: string }[] = [];
    let rangeStart = sortedKeys[0];
    let prevKey = sortedKeys[0];

    for (let i = 1; i < sortedKeys.length; i++) {
        const currKey = sortedKeys[i];
        const prevDate = new Date(`${prevKey}T00:00:00Z`);
        const currDate = new Date(`${currKey}T00:00:00Z`);
        const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / 86400000);

        if (diffDays === 1) {
            prevKey = currKey;
        } else {
            ranges.push({ start: rangeStart, end: prevKey });
            rangeStart = currKey;
            prevKey = currKey;
        }
    }
    ranges.push({ start: rangeStart, end: prevKey });

    return ranges.map((r) =>
        r.start === r.end
            ? formatKeyDmy(r.start)
            : `${formatKeyDmy(r.start)} - ${formatKeyDmy(r.end)}`
    );
}

/**
 * Computes whether a space is currently blocked or fully booked RIGHT NOW.
 * Past blocks/bookings and future blocks that haven't started yet never trigger the "100% OCCUPIED" banner.
 */
export function getActiveSpaceOccupancy(
    bookings: any[] = [],
    now: Date = new Date()
): SpaceOccupancyResult {
    const validBookings = (bookings || []).filter(
        (b: any) => b && b.status !== "CANCELLED" && b.status !== "REJECTED"
    );

    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const todayUtcStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
    );
    const todayUtcEnd = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
    );
    const todayLocalKey = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
    ].join("-");

    // 1. Owner blocks currently in effect (must cover today AND not yet expired)
    const activeOwnerBlocks = validBookings.filter((b: any) => {
        if (b.accessCode !== "OWNER_BLOCK") return false;
        const start = new Date(b.startTime);
        const end = new Date(b.endTime);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
        if (now > end) return false;
        const keys = expandBookingDateKeys(b);
        return keys.includes(todayLocalKey) || (start <= todayEnd && end >= todayStart) || (start <= todayUtcEnd && end >= todayUtcStart);
    });

    // Upcoming or currently active owner blocks (for Owner's unblock manager only)
    const upcomingOwnerBlocks = validBookings.filter((b: any) => {
        if (b.accessCode !== "OWNER_BLOCK") return false;
        const end = new Date(b.endTime);
        if (isNaN(end.getTime())) return false;
        return end >= todayUtcStart && end >= todayStart;
    });

    // 2. Confirmed / Completed customer bookings occupying the space right now
    const confirmedBookings = validBookings.filter(
        (b: any) =>
            b.accessCode !== "OWNER_BLOCK" &&
            (b.status === "CONFIRMED" || b.status === "COMPLETED")
    );

    const activeFullDayBookings = confirmedBookings.filter((b: any) => {
        if (b.isHourly !== false) return false;
        const start = new Date(b.startTime);
        const end = new Date(b.endTime);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
        if (now > end) return false;
        const keys = expandBookingDateKeys(b);
        return keys.includes(todayLocalKey) || (start <= todayEnd && end >= todayStart);
    });

    // Calculate booked hours today for non-block bookings (matching existing 12h operational day model)
    let bookedHoursToday = 0;
    let maxEndToday: Date | null = null;
    const todayConfirmedHourly: any[] = [];

    for (const b of validBookings) {
        if (b.accessCode === "OWNER_BLOCK") continue;
        const start = new Date(b.startTime);
        const end = new Date(b.endTime);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) continue;

        if (start < todayEnd && end > todayStart) {
            const overlapStart = start > todayStart ? start : todayStart;
            const overlapEnd = end < todayEnd ? end : todayEnd;
            bookedHoursToday += Math.max(0, (overlapEnd.getTime() - overlapStart.getTime()) / 3600000);

            if (b.status === "CONFIRMED" || b.status === "COMPLETED") {
                todayConfirmedHourly.push(b);
                if (!maxEndToday || end > maxEndToday) {
                    maxEndToday = end;
                }
            }
        }
    }

    const hourlyDayFullNow =
        bookedHoursToday >= 12 && maxEndToday !== null && now <= maxEndToday;

    const activeFullyBookedBookings =
        activeFullDayBookings.length > 0
            ? activeFullDayBookings
            : hourlyDayFullNow
            ? todayConfirmedHourly
            : [];

    const isCurrentlyBlockedByOwner = activeOwnerBlocks.length > 0;
    const isCurrentlyFullyBooked = activeFullyBookedBookings.length > 0;
    const isOccupiedNow = isCurrentlyBlockedByOwner || isCurrentlyFullyBooked;

    return {
        isOccupiedNow,
        isCurrentlyBlockedByOwner,
        isCurrentlyFullyBooked,
        activeOwnerBlocks,
        upcomingOwnerBlocks,
        activeFullyBookedBookings,
        activeBlockedPeriods: formatBookingDateRanges(activeOwnerBlocks),
        activeFullyBookedPeriods: formatBookingDateRanges(activeFullyBookedBookings),
        occupancyPercentToday: isOccupiedNow
            ? 100
            : Math.min(Math.round((bookedHoursToday / 12) * 100), 100),
    };
}
