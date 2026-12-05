/**
 * Shared date formatting and activity grouping utilities across booking and dashboard components.
 */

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

/**
 * Formats a booking period concisely without repeating identical dates or `:00` seconds.
 */
export function formatReservationPeriod(booking: any): string {
    if (!booking || !booking.startTime) return "";
    const start = new Date(booking.startTime);
    const end = booking.endTime ? new Date(booking.endTime) : start;

    if (isNaN(start.getTime())) return "";
    const safeEnd = isNaN(end.getTime()) ? start : end;

    if (booking?.accessCode === "OWNER_BLOCK" || booking?.isHourly === false) {
        if (isSameCalendarDay(start, safeEnd)) {
            return `${formatDayMonth(start)} ${start.getFullYear()}`;
        }
        if (
            start.getFullYear() === safeEnd.getFullYear() &&
            start.getMonth() === safeEnd.getMonth()
        ) {
            return `${start.getDate()}–${safeEnd.getDate()} ${SHORT_MONTHS[start.getMonth()]} ${start.getFullYear()}`;
        }
        if (start.getFullYear() === safeEnd.getFullYear()) {
            return `${formatDayMonth(start)} – ${formatDayMonth(safeEnd)} ${start.getFullYear()}`;
        }
        return `${formatDayMonth(start)} ${start.getFullYear()} – ${formatDayMonth(safeEnd)} ${safeEnd.getFullYear()}`;
    }

    if (isSameCalendarDay(start, safeEnd)) {
        return `${formatDayMonth(start)} ${start.getFullYear()}, ${formatShortTime(start)}–${formatShortTime(safeEnd)}`;
    }
    return `${formatDayMonth(start)}, ${formatShortTime(start)} – ${formatDayMonth(safeEnd)}, ${formatShortTime(safeEnd)}`;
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

export function toDateTimeLocalValue(dateStrOrObj: string | Date | null | undefined): string {
    if (!dateStrOrObj) return "";
    const d = new Date(dateStrOrObj);
    if (isNaN(d.getTime())) return "";
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}
