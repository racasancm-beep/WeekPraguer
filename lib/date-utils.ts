/**
 * Shared date formatting and activity grouping utilities across booking and dashboard components.
 */

import {
    getSpaceTimeZoneIfEnabled,
    getZonedParts,
    utcDateToLocalDateTimeInput,
    type SpaceTimeZoneLike,
} from "@/lib/booking-time";

const SHORT_MONTHS = [
    "Ian",
    "Feb",
    "Mar",
    "Apr",
    "Mai",
    "Iun",
    "Iul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

function isSameCalendarDay(a: Date, b: Date): boolean {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

function formatDayMonth(d: Date): string {
    return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

function formatShortTime(d: Date): string {
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${min}`;
}

function getDisplayParts(d: Date, timeZone: string | null) {
    if (timeZone) {
        const p = getZonedParts(d, timeZone);
        return {
            year: p.year,
            monthIndex: p.month - 1,
            day: p.day,
            hour: p.hour,
            minute: p.minute,
        };
    }
    return {
        year: d.getFullYear(),
        monthIndex: d.getMonth(),
        day: d.getDate(),
        hour: d.getHours(),
        minute: d.getMinutes(),
    };
}

/**
 * Formats a booking period concisely without repeating identical dates or `:00` seconds.
 * Uses the space's city-based IANA timezone for listings on/after SPACE_TIMEZONE_CUTOFF.
 */
export function formatReservationPeriod(booking: any): string {
    if (!booking || !booking.startTime) return "";
    const start = new Date(booking.startTime);
    const end = booking.endTime ? new Date(booking.endTime) : start;

    if (isNaN(start.getTime())) return "";
    const safeEnd = isNaN(end.getTime()) ? start : end;

    const tz = getSpaceTimeZoneIfEnabled(booking?.space);
    const sp = getDisplayParts(start, tz);
    const ep = getDisplayParts(safeEnd, tz);
    const sameDay = sp.year === ep.year && sp.monthIndex === ep.monthIndex && sp.day === ep.day;
    const fmtDayMonth = (p: { day: number; monthIndex: number }) =>
        `${p.day} ${SHORT_MONTHS[p.monthIndex]}`;
    const fmtTime = (p: { hour: number; minute: number }) =>
        `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;

    if (booking?.accessCode === "OWNER_BLOCK" || booking?.isHourly === false) {
        if (sameDay) {
            return `${fmtDayMonth(sp)} ${sp.year}`;
        }
        if (sp.year === ep.year && sp.monthIndex === ep.monthIndex) {
            return `${sp.day}–${ep.day} ${SHORT_MONTHS[sp.monthIndex]} ${sp.year}`;
        }
        if (sp.year === ep.year) {
            return `${fmtDayMonth(sp)} – ${fmtDayMonth(ep)} ${sp.year}`;
        }
        return `${fmtDayMonth(sp)} ${sp.year} – ${fmtDayMonth(ep)} ${ep.year}`;
    }

    if (sameDay) {
        return `${fmtDayMonth(sp)} ${sp.year}, ${fmtTime(sp)}–${fmtTime(ep)}`;
    }
    return `${fmtDayMonth(sp)}, ${fmtTime(sp)} – ${fmtDayMonth(ep)}, ${fmtTime(ep)}`;
}

/**
 * Returns most recent activity timestamp for chronological ordering.
 */
export function getActivityTimestamp(booking: any): number {
    const raw = booking?.updatedAt || booking?.createdAt || booking?.startTime;
    if (!raw) return 0;
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : 0;
}

export interface GroupedCalendarBlock {
    id: string;
    spaceId: string;
    spaceName: string;
    startTime: Date;
    endTime: Date;
    dayCount: number;
    items: any[];
}

/**
 * Collapses consecutive or overlapping external calendar blocks (`OWNER_BLOCK`)
 * for the same space into clean multi-day range summaries.
 */
export function groupOwnerCalendarBlocks(blocks: any[]): GroupedCalendarBlock[] {
    if (!Array.isArray(blocks) || blocks.length === 0) return [];

    const sorted = [...blocks].sort((a, b) => {
        const spaceCmp = String(a?.spaceId || "").localeCompare(String(b?.spaceId || ""));
        if (spaceCmp !== 0) return spaceCmp;
        return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    });

    const groups: GroupedCalendarBlock[] = [];
    const ONE_DAY_PLUS_GAP_MS = 36 * 60 * 60 * 1000;

    for (const item of sorted) {
        const start = new Date(item.startTime);
        const end = new Date(item.endTime || item.startTime);
        if (isNaN(start.getTime())) continue;

        const safeEnd = isNaN(end.getTime()) ? start : end;
        const spaceId = String(item.spaceId || item.space?.id || "unknown");
        const spaceName = item.space?.name || "Space";

        const last = groups[groups.length - 1];
        if (
            last &&
            last.spaceId === spaceId &&
            start.getTime() - last.endTime.getTime() <= ONE_DAY_PLUS_GAP_MS
        ) {
            if (safeEnd.getTime() > last.endTime.getTime()) {
                last.endTime = safeEnd;
            }
            last.items.push(item);
            last.dayCount = last.items.length;
        } else {
            groups.push({
                id: `${spaceId}-${item.id}`,
                spaceId,
                spaceName,
                startTime: start,
                endTime: safeEnd,
                dayCount: 1,
                items: [item],
            });
        }
    }

    return groups.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
}

export function toDateTimeLocalValue(
    dateStrOrObj: string | Date | null | undefined,
    space?: SpaceTimeZoneLike | null
): string {
    return utcDateToLocalDateTimeInput(dateStrOrObj, getSpaceTimeZoneIfEnabled(space));
}
