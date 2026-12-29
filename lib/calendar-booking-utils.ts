import { resolveSpaceTimeZone } from "@/lib/booking-time";

export type CalendarRoleMode = "owner" | "customer";

export type CalendarStatusKey =
    | "OWNER_BLOCK"
    | "PENDING_APPROVAL"
    | "APPROVED_UNPAID"
    | "APPROVED_PAID"
    | "PAST"
    | "CANCELLED";

export interface CalendarBookingItem {
    id: string;
    raw: any;
    title: string;
    city: string;
    isService: boolean;
    isOwnerBlock: boolean;
    isPast: boolean;
    needsAttention: boolean;
    statusKey: CalendarStatusKey;
    timeZone: string;
    startDateKey: string; // YYYY-MM-DD in listing city timezone
    endDateKey: string; // YYYY-MM-DD in listing city timezone
    startHour: number;
    startMinute: number;
    endHour: number;
    endMinute: number;
    startTimeLabel: string; // HH:mm in city timezone
    endTimeLabel: string; // HH:mm in city timezone
    isAllDayOrMultiDay: boolean;
    coveredDateKeys: string[];
}

export interface CalendarColorStyle {
    pillClass: string;
    dotColor: string;
    serviceAccentClass: string;
    labelRo: string;
    labelEn: string;
    labelHu: string;
    labelDe: string;
}

export function hasBookingPaymentProof(booking: any): boolean {
    return (
        Boolean(booking?.paymentId && String(booking.paymentId).trim().length > 0) ||
        booking?.transaction?.paymentStatus === "COMPLETED"
    );
}

function getZonedDateParts(date: Date, timeZone: string) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).formatToParts(date);

    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    const year = get("year");
    const month = get("month");
    const day = get("day");
    const rawHour = get("hour");
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = get("minute");
    const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const timeLabel = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    return { year, month, day, hour, minute, dateKey, timeLabel };
}

export function parseDateKeyToLocalDate(dateKey: string): Date {
    const [y, m, d] = dateKey.split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function formatLocalDateToKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function expandDateKeyRange(startKey: string, endKey: string, maxDays = 60): string[] {
    const keys: string[] = [];
    const cursor = parseDateKeyToLocalDate(startKey);
    const end = parseDateKeyToLocalDate(endKey);
    let count = 0;
    while (cursor.getTime() <= end.getTime() && count < maxDays) {
        keys.push(formatLocalDateToKey(cursor));
        cursor.setDate(cursor.getDate() + 1);
        count++;
    }
    if (keys.length === 0) keys.push(startKey);
    return keys;
}

/**
 * Returns the Monday (start of Mon–Sun week) for any given local Date.
 */
export function getMondayOfWeek(date: Date): Date {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
    const day = d.getDay(); // 0 = Sun, 1 = Mon, ...
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
}

/**
 * Returns the 7 dates Monday -> Sunday for the week containing `anchor`.
 */
export function getWeekDatesMonToSun(anchor: Date): Date[] {
    const monday = getMondayOfWeek(anchor);
    return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12, 0, 0, 0);
        return d;
    });
}

/**
 * Returns a 35- or 42-day Monday-first calendar grid for the month containing `anchor`.
 */
export function getMonthGridMonToSun(anchor: Date): Date[] {
    const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12, 0, 0, 0);
    const gridStart = getMondayOfWeek(firstOfMonth);
    const lastOfMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 12, 0, 0, 0);
    const days: Date[] = [];
    const cursor = new Date(gridStart);
    while (days.length < 42) {
        days.push(new Date(cursor));
        cursor.setDate(cursor.getDate() + 1);
        if (days.length >= 35 && cursor > lastOfMonth && cursor.getDay() === 1) {
            break;
        }
    }
    return days;
}

/**
 * Normalizes any Prisma Booking record into a city-timezone-aligned CalendarBookingItem.
 */
export function normalizeBookingForCalendar(
    booking: any,
    mode: CalendarRoleMode,
    now: Date = new Date()
): CalendarBookingItem {
    const timeZone = resolveSpaceTimeZone(booking?.space || {});
    const isService = Boolean(booking?.space?.isService);
    const isOwnerBlock = booking?.accessCode === "OWNER_BLOCK";
    const startDate = new Date(booking?.startTime || now);
    const endDate = new Date(booking?.endTime || booking?.startTime || now);

    const startParts = getZonedDateParts(startDate, timeZone);
    const endParts = getZonedDateParts(endDate, timeZone);

    // If an hourly booking ends exactly at 00:00 of the next day, keep it on the previous day up to 23:59
    let effectiveEndDateKey = endParts.dateKey;
    let effectiveEndHour = endParts.hour;
    let effectiveEndMinute = endParts.minute;
    if (
        endParts.dateKey !== startParts.dateKey &&
        endParts.hour === 0 &&
        endParts.minute === 0
    ) {
        const prev = parseDateKeyToLocalDate(endParts.dateKey);
        prev.setDate(prev.getDate() - 1);
        effectiveEndDateKey = formatLocalDateToKey(prev);
        effectiveEndHour = 23;
        effectiveEndMinute = 59;
    }

    const isPast = endDate.getTime() < now.getTime();
    const isRejected = booking?.status === "REJECTED" || booking?.status === "CANCELLED";
    const isPending = booking?.status === "PENDING" || booking?.status === "OWNER_PROPOSED";
    const hasProof = hasBookingPaymentProof(booking);
    const isConfirmed = booking?.status === "CONFIRMED" || booking?.status === "COMPLETED";

    const isApprovedUnpaid = !isOwnerBlock && !isRejected && !isService && isConfirmed && !hasProof;
    const isApprovedPaid =
        !isOwnerBlock &&
        !isRejected &&
        ((!isService && isConfirmed && hasProof) || (isService && isConfirmed));

    let statusKey: CalendarStatusKey = "PENDING_APPROVAL";
    if (isOwnerBlock) {
        statusKey = "OWNER_BLOCK";
    } else if (isRejected) {
        statusKey = "CANCELLED";
    } else if (mode === "customer" && isPast) {
        statusKey = "PAST";
    } else if (isPending) {
        statusKey = "PENDING_APPROVAL";
    } else if (isApprovedUnpaid) {
        statusKey = "APPROVED_UNPAID";
    } else if (isApprovedPaid) {
        statusKey = "APPROVED_PAID";
    } else if (isPast) {
        statusKey = "PAST";
    }

    const needsAttention =
        !isPast &&
        !isOwnerBlock &&
        !isRejected &&
        (mode === "owner"
            ? isPending || isApprovedUnpaid
            : isApprovedUnpaid || booking?.status === "OWNER_PROPOSED" || booking?.status === "PENDING");

    const spansMultipleDays = startParts.dateKey !== effectiveEndDateKey;
    const isFullDayHours =
        (startParts.hour === 0 && effectiveEndHour >= 23) ||
        booking?.isHourly === false ||
        isOwnerBlock;
    const isAllDayOrMultiDay = spansMultipleDays || isFullDayHours;
    const coveredDateKeys = expandDateKeyRange(startParts.dateKey, effectiveEndDateKey);

    return {
        id: String(booking.id),
        raw: booking,
        title: booking?.space?.name || "Rezervare",
        city: booking?.space?.city || "",
        isService,
        isOwnerBlock,
        isPast,
        needsAttention,
        statusKey,
        timeZone,
        startDateKey: startParts.dateKey,
        endDateKey: effectiveEndDateKey,
        startHour: startParts.hour,
        startMinute: startParts.minute,
        endHour: effectiveEndHour,
        endMinute: effectiveEndMinute,
        startTimeLabel: startParts.timeLabel,
        endTimeLabel: effectiveEndHour === 23 && effectiveEndMinute === 59 ? "24:00" : endParts.timeLabel,
        isAllDayOrMultiDay,
        coveredDateKeys,
    };
}

/**
 * Exact user-requested color coding:
 * - Owner:
 *   - Blocked: Red (faded if past)
 *   - Pending approval: Blue (faded if past)
 *   - Approved, awaiting payment: Light Green (faded if past)
 *   - Approved & paid: Dark Green (faded if past)
 * - Customer:
 *   - Past: Light Grey
 *   - Pending approval: Soft Blue
 *   - Approved, not paid yet: Light Green
 *   - Paid: Dark Green
 * - Space vs. Service: distinct left accent stripe + icon (🏢 vs ✨)
 */
export function getCalendarBookingVisualStyle(
    item: CalendarBookingItem,
    mode: CalendarRoleMode
): CalendarColorStyle {
    const serviceAccentClass = item.isService
        ? "border-l-[4px] border-l-fuchsia-500"
        : "border-l-[4px] border-l-teal-400";

    if (item.statusKey === "OWNER_BLOCK") {
        return {
            pillClass: item.isPast
                ? "bg-red-100/70 text-red-700/75 border border-red-200 opacity-75"
                : "bg-red-600 text-white border border-red-700 shadow-xs",
            dotColor: item.isPast ? "#FCA5A5" : "#DC2626",
            serviceAccentClass,
            labelRo: "Blocat proprietar",
            labelEn: "Owner Blocked",
            labelHu: "Tulajdonos által zárolva",
            labelDe: "Vom Inhaber blockiert",
        };
    }

    if (item.statusKey === "CANCELLED" || (mode === "customer" && item.isPast)) {
        return {
            pillClass: "bg-gray-200/90 text-gray-600 border border-gray-300",
            dotColor: "#9CA3AF",
            serviceAccentClass: item.isService
                ? "border-l-[4px] border-l-fuchsia-300"
                : "border-l-[4px] border-l-gray-400",
            labelRo: item.statusKey === "CANCELLED" ? "Anulat / Respins" : "Trecut",
            labelEn: item.statusKey === "CANCELLED" ? "Cancelled / Rejected" : "Past",
            labelHu: item.statusKey === "CANCELLED" ? "Törölve / Elutasítva" : "Múltbeli",
            labelDe: item.statusKey === "CANCELLED" ? "Storniert / Abgelehnt" : "Vergangen",
        };
    }

    if (item.statusKey === "PENDING_APPROVAL") {
        return {
            pillClass: item.isPast
                ? "bg-blue-100/70 text-blue-800/70 border border-blue-200 opacity-75"
                : mode === "owner"
                ? "bg-blue-600 text-white border border-blue-700 shadow-xs"
                : "bg-blue-100 text-blue-900 border border-blue-300",
            dotColor: item.isPast ? "#93C5FD" : "#2563EB",
            serviceAccentClass,
            labelRo: "De aprobat",
            labelEn: "Pending Approval",
            labelHu: "Jóváhagyásra vár",
            labelDe: "Genehmigung ausstehend",
        };
    }

    if (item.statusKey === "APPROVED_UNPAID") {
        return {
            pillClass: item.isPast
                ? "bg-emerald-100/60 text-emerald-800/70 border border-emerald-200 opacity-75"
                : "bg-emerald-200 text-emerald-950 border border-emerald-400 shadow-2xs",
            dotColor: "#4ADE80",
            serviceAccentClass,
            labelRo: "Aprobat (neplătit)",
            labelEn: "Approved (Unpaid)",
            labelHu: "Jóváhagyva (fizetetlen)",
            labelDe: "Genehmigt (unbezahlt)",
        };
    }

    // APPROVED_PAID
    return {
        pillClass: item.isPast
            ? "bg-emerald-100/65 text-emerald-900/70 border border-emerald-300/70 opacity-75"
            : "bg-emerald-800 text-white border border-emerald-900 shadow-xs",
        dotColor: item.isPast ? "#86EFAC" : "#166534",
        serviceAccentClass,
        labelRo: "Aprobat & Plătit",
        labelEn: "Approved & Paid",
        labelHu: "Jóváhagyva & Fizetve",
        labelDe: "Genehmigt & Bezahlt",
    };
}
