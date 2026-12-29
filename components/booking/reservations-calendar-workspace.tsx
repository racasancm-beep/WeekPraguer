"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    Building2,
    Calendar as CalendarIcon,
    ChevronLeft,
    ChevronRight,
    Clock,
    Sparkles,
    Zap,
    Ban,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import {
    CalendarBookingItem,
    CalendarRoleMode,
    formatLocalDateToKey,
    getCalendarBookingVisualStyle,
    getMonthGridMonToSun,
    getWeekDatesMonToSun,
    normalizeBookingForCalendar,
    parseDateKeyToLocalDate,
} from "@/lib/calendar-booking-utils";

interface ReservationsCalendarWorkspaceProps {
    mode: CalendarRoleMode;
    bookings: any[];
    renderDetailPanel: (booking: any) => React.ReactNode;
    initialDeepLinkBookingId?: string | null;
    ownerHasPersonalBookings?: boolean;
    ownerPersonalCount?: number;
    ownerSpacesCount?: number;
    ownerPerspective?: "MY_SPACES" | "MY_PERSONAL";
    onOwnerPerspectiveChange?: (next: "MY_SPACES" | "MY_PERSONAL") => void;
    emptyState?: React.ReactNode;
}

const HOURS = Array.from({ length: 15 }, (_, i) => 8 + i); // 08:00 .. 22:00
const HOUR_ROW_HEIGHT = 48; // px per hour

export function ReservationsCalendarWorkspace({
    mode,
    bookings,
    renderDetailPanel,
    initialDeepLinkBookingId,
    ownerHasPersonalBookings = false,
    ownerPersonalCount = 0,
    ownerSpacesCount = 0,
    ownerPerspective = "MY_SPACES",
    onOwnerPerspectiveChange,
    emptyState,
}: ReservationsCalendarWorkspaceProps) {
    const { language } = useLanguage();
    const localeTag =
        language === "en" ? "en-GB" : language === "hu" ? "hu-HU" : language === "de" ? "de-DE" : "ro-RO";

    const copy =
        language === "en"
            ? {
                  weekBtn: "7 Days (Mon–Sun)",
                  monthBtn: "Full Month",
                  todayBtn: "Today",
                  allTypes: "All",
                  spacesOnly: "Spaces",
                  servicesOnly: "Services",
                  allDay: "All day",
                  needsAttention: "Needs Attention",
                  inspectorTitle: "Reservation Details",
                  inspectorEmptyTitle: "Select a reservation on the calendar",
                  inspectorEmptyDesc:
                      "Click any colored block on the calendar (or any pending item above) to view full details, chat, approve, pay, or manage it.",
                  pendingQueueTitle: "Upcoming Actions",
                  mySpacesTab: "My Spaces & Services",
                  myPersonalTab: "My Personal Bookings",
                  noDayBookings: "No reservations on this day.",
                  weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                  legend: {
                      pending: "Pending approval",
                      unpaid: "Approved (unpaid)",
                      paid: "Approved & Paid",
                      blocked: "Owner blocked",
                      past: "Past",
                      space: "Space",
                      service: "Service",
                  },
              }
            : language === "hu"
            ? {
                  weekBtn: "7 nap (H–V)",
                  monthBtn: "Teljes hónap",
                  todayBtn: "Ma",
                  allTypes: "Összes",
                  spacesOnly: "Helyszínek",
                  servicesOnly: "Szolgáltatások",
                  allDay: "Egész nap",
                  needsAttention: "Figyelmet igényel",
                  inspectorTitle: "Foglalás részletei",
                  inspectorEmptyTitle: "Válassz egy foglalást a naptárban",
                  inspectorEmptyDesc:
                      "Kattints bármelyik színes elemre a naptárban a részletek, fizetés, jóváhagyás vagy chat megnyitásához.",
                  pendingQueueTitle: "Függőben lévő műveletek",
                  mySpacesTab: "Saját helyszíneim",
                  myPersonalTab: "Saját foglalásaim ügyfélként",
                  noDayBookings: "Nincs foglalás ezen a napon.",
                  weekdaysShort: ["H", "K", "Sze", "Cs", "P", "Szo", "V"],
                  legend: {
                      pending: "Jóváhagyásra vár",
                      unpaid: "Jóváhagyva (fizetetlen)",
                      paid: "Jóváhagyva & Fizetve",
                      blocked: "Zárolva",
                      past: "Múltbeli",
                      space: "Helyszín",
                      service: "Szolgáltatás",
                  },
              }
            : language === "de"
            ? {
                  weekBtn: "7 Tage (Mo–So)",
                  monthBtn: "Ganzer Monat",
                  todayBtn: "Heute",
                  allTypes: "Alle",
                  spacesOnly: "Räume",
                  servicesOnly: "Services",
                  allDay: "Ganztägig",
                  needsAttention: "Handlungsbedarf",
                  inspectorTitle: "Buchungsdetails",
                  inspectorEmptyTitle: "Buchung im Kalender auswählen",
                  inspectorEmptyDesc:
                      "Klicke auf einen farbigen Eintrag im Kalender, um Details, Zahlung, Genehmigung oder Chat zu öffnen.",
                  pendingQueueTitle: "Offene Aktionen",
                  mySpacesTab: "Meine Räume & Services",
                  myPersonalTab: "Meine Buchungen als Kunde",
                  noDayBookings: "Keine Buchungen an diesem Tag.",
                  weekdaysShort: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
                  legend: {
                      pending: "Genehmigung ausstehend",
                      unpaid: "Genehmigt (unbezahlt)",
                      paid: "Genehmigt & Bezahlt",
                      blocked: "Blockiert",
                      past: "Vergangen",
                      space: "Raum",
                      service: "Service",
                  },
              }
            : {
                  weekBtn: "7 Zile (L–D)",
                  monthBtn: "Lună",
                  todayBtn: "Azi",
                  allTypes: "Toate",
                  spacesOnly: "Spații",
                  servicesOnly: "Servicii",
                  allDay: "Toată ziua",
                  needsAttention: "Necesită Atenție",
                  inspectorTitle: "Detalii Rezervare",
                  inspectorEmptyTitle: "Selectează o rezervare din calendar",
                  inspectorEmptyDesc:
                      "Apasă pe orice rezervare sau blocare din calendar pentru a vedea detaliile complete, chat-ul, aprobarea, plata sau anularea.",
                  pendingQueueTitle: "Acțiuni în așteptare",
                  mySpacesTab: "Spațiile & Serviciile Mele",
                  myPersonalTab: "Rezervările Mele ca Client",
                  noDayBookings: "Nicio rezervare în această zi.",
                  weekdaysShort: ["Lun", "Mar", "Mie", "Joi", "Vin", "Sâm", "Dum"],
                  legend: {
                      pending: "De aprobat",
                      unpaid: "Aprobat (neplătit)",
                      paid: "Aprobat & Plătit",
                      blocked: "Blocat proprietar",
                      past: "Trecute",
                      space: "Spațiu",
                      service: "Serviciu",
                  },
              };

    const [viewMode, setViewMode] = useState<"month" | "week">("month");
    const [typeFilter, setTypeFilter] = useState<"ALL" | "SPACE" | "SERVICE">("ALL");
    const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
    const [selectedDateKey, setSelectedDateKey] = useState<string>(() => formatLocalDateToKey(new Date()));
    const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
    const deepLinkHandledRef = useRef<string | null>(null);
    const mobileInspectorRef = useRef<HTMLDivElement | null>(null);

    const normalizedItems = useMemo<CalendarBookingItem[]>(() => {
        const now = new Date();
        return bookings.map((b) => normalizeBookingForCalendar(b, mode, now));
    }, [bookings, mode]);

    const filteredItems = useMemo(() => {
        if (typeFilter === "ALL") return normalizedItems;
        return normalizedItems.filter((item) =>
            typeFilter === "SERVICE" ? item.isService : !item.isService
        );
    }, [normalizedItems, typeFilter]);

    // Edge Case #1: All pending approvals / unpaid bookings across ANY future week/month
    const attentionItems = useMemo(
        () =>
            normalizedItems
                .filter((item) => item.needsAttention)
                .sort((a, b) => a.startDateKey.localeCompare(b.startDateKey)),
        [normalizedItems]
    );

    // Edge Case #2: Auto-jump & auto-select when arriving via email deep-link (?bookingId=...)
    useEffect(() => {
        if (!initialDeepLinkBookingId) return;
        if (deepLinkHandledRef.current === initialDeepLinkBookingId) return;
        const match = normalizedItems.find((i) => i.id === initialDeepLinkBookingId);
        if (match) {
            deepLinkHandledRef.current = initialDeepLinkBookingId;
            const targetDate = parseDateKeyToLocalDate(match.startDateKey);
            setAnchorDate(targetDate);
            setSelectedDateKey(match.startDateKey);
            setSelectedBookingId(match.id);
        }
    }, [initialDeepLinkBookingId, normalizedItems]);

    // Keep selected booking in sync when list refreshes (e.g. after Approve / Pay / Unblock)
    const selectedItem = useMemo(
        () => normalizedItems.find((i) => i.id === selectedBookingId) || null,
        [normalizedItems, selectedBookingId]
    );

    const itemsByDateKey = useMemo(() => {
        const map = new Map<string, CalendarBookingItem[]>();
        for (const item of filteredItems) {
            for (const key of item.coveredDateKeys) {
                const list = map.get(key) || [];
                list.push(item);
                map.set(key, list);
            }
        }
        map.forEach((list) => {
            list.sort((a, b) => {
                if (a.isAllDayOrMultiDay !== b.isAllDayOrMultiDay) {
                    return a.isAllDayOrMultiDay ? -1 : 1;
                }
                return a.startHour * 60 + a.startMinute - (b.startHour * 60 + b.startMinute);
            });
        });
        return map;
    }, [filteredItems]);

    const todayKey = formatLocalDateToKey(new Date());
    const weekDates = useMemo(() => getWeekDatesMonToSun(anchorDate), [anchorDate]);
    const monthDates = useMemo(() => getMonthGridMonToSun(anchorDate), [anchorDate]);

    const jumpToItem = (item: CalendarBookingItem) => {
        const target = parseDateKeyToLocalDate(item.startDateKey);
        setAnchorDate(target);
        setSelectedDateKey(item.startDateKey);
        setSelectedBookingId(item.id);
        if (typeof window !== "undefined" && window.innerWidth < 1024) {
            setTimeout(() => {
                mobileInspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }, 80);
        }
    };

    const navigatePeriod = (dir: -1 | 1) => {
        const next = new Date(anchorDate);
        if (viewMode === "week") {
            next.setDate(next.getDate() + dir * 7);
        } else {
            next.setMonth(next.getMonth() + dir);
        }
        setAnchorDate(next);
        setSelectedDateKey(formatLocalDateToKey(next));
    };

    const goToday = () => {
        const now = new Date();
        setAnchorDate(now);
        setSelectedDateKey(formatLocalDateToKey(now));
    };

    const periodHeading = useMemo(() => {
        if (viewMode === "month") {
            return new Intl.DateTimeFormat(localeTag, { month: "long", year: "numeric" }).format(
                anchorDate
            );
        }
        const first = weekDates[0];
        const last = weekDates[6];
        const fmt = new Intl.DateTimeFormat(localeTag, { day: "numeric", month: "short" });
        return `${fmt.format(first)} – ${fmt.format(last)} ${last.getFullYear()}`;
    }, [anchorDate, localeTag, viewMode, weekDates]);

    const selectedDayItems = itemsByDateKey.get(selectedDateKey) || [];

    if (bookings.length === 0 && !ownerHasPersonalBookings && emptyState) {
        return <>{emptyState}</>;
    }

    return (
        <div className="space-y-4">
            {/* Edge Case #4: Owner Personal Bookings Switcher */}
            {ownerHasPersonalBookings && onOwnerPerspectiveChange && (
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            onOwnerPerspectiveChange("MY_SPACES");
                            setSelectedBookingId(null);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                            ownerPerspective === "MY_SPACES"
                                ? "bg-[var(--role-accent)] text-white shadow-xs"
                                : "bg-white text-gray-600 border border-gray-200 hover:border-gray-300"
                        }`}
                    >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{copy.mySpacesTab}</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10">
                            {ownerSpacesCount}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onOwnerPerspectiveChange("MY_PERSONAL");
                            setSelectedBookingId(null);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                            ownerPerspective === "MY_PERSONAL"
                                ? "bg-[var(--role-accent)] text-white shadow-xs"
                                : "bg-white text-gray-600 border border-gray-200 hover:border-gray-300"
                        }`}
                    >
                        <CalendarIcon className="w-3.5 h-3.5" />
                        <span>{copy.myPersonalTab}</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10">
                            {ownerPersonalCount}
                        </span>
                    </button>
                </div>
            )}

            {/* Edge Case #1: Compact Pinned "Needs Attention" Quick-Jump Bar (Visible across ALL weeks/months) */}
            {attentionItems.length > 0 && (
                <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-900 mr-1">
                        <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-400" />
                        <span>
                            {copy.needsAttention} ({attentionItems.length}):
                        </span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {attentionItems.slice(0, 6).map((item) => {
                            const visual = getCalendarBookingVisualStyle(item, mode);
                            const shortDate = new Intl.DateTimeFormat(localeTag, {
                                day: "numeric",
                                month: "short",
                            }).format(parseDateKeyToLocalDate(item.startDateKey));
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => jumpToItem(item)}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-transform hover:scale-[1.02] cursor-pointer ${visual.pillClass}`}
                                >
                                    <span>{item.isService ? "✨" : "🏢"}</span>
                                    <span className="max-w-[140px] truncate">{item.title}</span>
                                    <span className="opacity-80">({shortDate})</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Option 2 Split-Screen Layout (Solution C: 60% Calendar + 40% Persistent Detail Inspector) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* LEFT ~60% (7/12 cols): Interactive Calendar */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
                    {/* Calendar Toolbar */}
                    <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                            {/* Date Navigator */}
                            <div className="flex items-center gap-1.5">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigatePeriod(-1)}
                                    className="h-8 w-8 p-0 rounded-lg"
                                    aria-label="Previous"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={goToday}
                                    className="h-8 px-2.5 text-xs font-bold rounded-lg"
                                >
                                    {copy.todayBtn}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigatePeriod(1)}
                                    className="h-8 w-8 p-0 rounded-lg"
                                    aria-label="Next"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </Button>
                                <h2 className="text-sm sm:text-base font-black text-[#111827] capitalize ml-1.5">
                                    {periodHeading}
                                </h2>
                            </div>

                            {/* Right Controls: Space/Service Filter + 7-Day / Month Toggle */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-[11px] font-bold">
                                    {(["ALL", "SPACE", "SERVICE"] as const).map((f) => (
                                        <button
                                            key={f}
                                            type="button"
                                            onClick={() => setTypeFilter(f)}
                                            className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                                                typeFilter === f
                                                    ? "bg-white text-gray-900 shadow-2xs"
                                                    : "text-gray-500 hover:text-gray-800"
                                            }`}
                                        >
                                            {f === "ALL"
                                                ? copy.allTypes
                                                : f === "SPACE"
                                                ? `🏢 ${copy.spacesOnly}`
                                                : `✨ ${copy.servicesOnly}`}
                                        </button>
                                    ))}
                                </div>

                                <div className="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-0.5 text-[11px] font-extrabold">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode("week")}
                                        className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                            viewMode === "week"
                                                ? "bg-[#111827] text-white shadow-2xs"
                                                : "text-gray-600 hover:text-gray-900"
                                        }`}
                                    >
                                        {copy.weekBtn}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode("month")}
                                        className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                            viewMode === "month"
                                                ? "bg-[#111827] text-white shadow-2xs"
                                                : "text-gray-600 hover:text-gray-900"
                                        }`}
                                    >
                                        {copy.monthBtn}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Color Legend Bar */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] sm:text-[11px] font-semibold text-gray-600 pt-1">
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                                {copy.legend.pending}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 border border-emerald-500" />
                                {copy.legend.unpaid}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-800" />
                                {copy.legend.paid}
                            </span>
                            {mode === "owner" && (
                                <span className="inline-flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                                    {copy.legend.blocked}
                                </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-gray-300" />
                                {copy.legend.past}
                            </span>
                            <span className="inline-flex items-center gap-1 pl-2 border-l border-gray-200">
                                <span className="w-2 h-2.5 rounded-xs bg-teal-400" />🏢 {copy.legend.space}
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <span className="w-2 h-2.5 rounded-xs bg-fuchsia-500" />✨ {copy.legend.service}
                            </span>
                        </div>
                    </div>

                    {/* ===================== DESKTOP / TABLET CALENDAR (md+) ===================== */}
                    <div className="hidden md:block">
                        {viewMode === "month" ? (
                            <div>
                                {/* Weekday Headers (Mon - Sun) */}
                                <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50/80">
                                    {copy.weekdaysShort.map((wd) => (
                                        <div
                                            key={wd}
                                            className="py-2 text-center text-[11px] font-black uppercase tracking-wider text-gray-500"
                                        >
                                            {wd}
                                        </div>
                                    ))}
                                </div>

                                {/* Month Cells */}
                                <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
                                    {monthDates.map((d) => {
                                        const key = formatLocalDateToKey(d);
                                        const isCurrentMonth = d.getMonth() === anchorDate.getMonth();
                                        const isToday = key === todayKey;
                                        const isSelectedDay = key === selectedDateKey;
                                        const dayItems = itemsByDateKey.get(key) || [];
                                        return (
                                            <div
                                                key={key}
                                                onClick={() => setSelectedDateKey(key)}
                                                className={`min-h-[104px] p-1.5 transition-colors cursor-pointer ${
                                                    isCurrentMonth ? "bg-white" : "bg-gray-50/60"
                                                } ${isSelectedDay ? "ring-2 ring-inset ring-[var(--role-accent)]/40 bg-teal-50/20" : ""}`}
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <span
                                                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold ${
                                                            isToday
                                                                ? "bg-[var(--role-accent)] text-white"
                                                                : isCurrentMonth
                                                                ? "text-gray-800"
                                                                : "text-gray-400"
                                                        }`}
                                                    >
                                                        {d.getDate()}
                                                    </span>
                                                    {dayItems.length > 0 && (
                                                        <span className="text-[10px] font-bold text-gray-400">
                                                            {dayItems.length}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="space-y-1">
                                                    {dayItems.slice(0, 3).map((item) => {
                                                        const visual = getCalendarBookingVisualStyle(item, mode);
                                                        const isSelected = selectedBookingId === item.id;
                                                        return (
                                                            <button
                                                                key={`${key}-${item.id}`}
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setSelectedDateKey(key);
                                                                    setSelectedBookingId(item.id);
                                                                }}
                                                                className={`w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-bold truncate transition-all cursor-pointer ${visual.pillClass} ${visual.serviceAccentClass} ${
                                                                    isSelected
                                                                        ? "ring-2 ring-offset-1 ring-[#111827] scale-[1.01]"
                                                                        : "hover:brightness-95"
                                                                }`}
                                                                title={`${item.title} (${item.startTimeLabel}–${item.endTimeLabel})`}
                                                            >
                                                                <span className="mr-1">
                                                                    {item.isOwnerBlock
                                                                        ? "🚫"
                                                                        : item.isService
                                                                        ? "✨"
                                                                        : "🏢"}
                                                                </span>
                                                                {!item.isAllDayOrMultiDay && (
                                                                    <span className="opacity-85 mr-1">
                                                                        {item.startTimeLabel}
                                                                    </span>
                                                                )}
                                                                <span>{item.title}</span>
                                                            </button>
                                                        );
                                                    })}
                                                    {dayItems.length > 3 && (
                                                        <div className="text-[10px] font-bold text-gray-500 pl-1">
                                                            +{dayItems.length - 3}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            /* 7-DAY (MONDAY -> SUNDAY) HOURLY GRID + DEDICATED ALL-DAY STRIP (Edge Case #3) */
                            <div className="overflow-x-auto">
                                <div className="min-w-[640px]">
                                    {/* Day Headers */}
                                    <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-gray-200 bg-gray-50/80">
                                        <div className="py-2 text-center text-[10px] font-bold text-gray-400">
                                            <Clock className="w-3.5 h-3.5 mx-auto" />
                                        </div>
                                        {weekDates.map((d, idx) => {
                                            const key = formatLocalDateToKey(d);
                                            const isToday = key === todayKey;
                                            return (
                                                <div
                                                    key={key}
                                                    onClick={() => setSelectedDateKey(key)}
                                                    className={`py-2 text-center border-l border-gray-100 cursor-pointer ${
                                                        isToday ? "bg-teal-50/60" : ""
                                                    }`}
                                                >
                                                    <div className="text-[10px] font-extrabold uppercase text-gray-500">
                                                        {copy.weekdaysShort[idx]}
                                                    </div>
                                                    <div
                                                        className={`mx-auto mt-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                                                            isToday
                                                                ? "bg-[var(--role-accent)] text-white"
                                                                : "text-gray-900"
                                                        }`}
                                                    >
                                                        {d.getDate()}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Edge Case #3: Dedicated All-Day / Multi-Day / Owner Block Strip */}
                                    <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-gray-200 bg-slate-50/70">
                                        <div className="p-1.5 text-[9px] font-extrabold uppercase text-gray-500 flex items-center justify-center text-center leading-tight">
                                            {copy.allDay}
                                        </div>
                                        {weekDates.map((d) => {
                                            const key = formatLocalDateToKey(d);
                                            const allDayItems = (itemsByDateKey.get(key) || []).filter(
                                                (i) => i.isAllDayOrMultiDay
                                            );
                                            return (
                                                <div
                                                    key={`allday-${key}`}
                                                    className="p-1 border-l border-gray-100 space-y-1 min-h-[34px]"
                                                >
                                                    {allDayItems.map((item) => {
                                                        const visual = getCalendarBookingVisualStyle(item, mode);
                                                        const isSelected = selectedBookingId === item.id;
                                                        return (
                                                            <button
                                                                key={`ad-${key}-${item.id}`}
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedDateKey(key);
                                                                    setSelectedBookingId(item.id);
                                                                }}
                                                                className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-bold truncate cursor-pointer ${visual.pillClass} ${visual.serviceAccentClass} ${
                                                                    isSelected ? "ring-2 ring-[#111827]" : ""
                                                                }`}
                                                            >
                                                                {item.isOwnerBlock ? "🚫 " : item.isService ? "✨ " : "🏢 "}
                                                                {item.title}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Hourly Grid (08:00 – 22:00) */}
                                    <div className="relative grid grid-cols-[56px_repeat(7,1fr)] max-h-[540px] overflow-y-auto">
                                        {/* Hour Labels Column */}
                                        <div className="border-r border-gray-100 bg-white">
                                            {HOURS.map((h) => (
                                                <div
                                                    key={h}
                                                    style={{ height: HOUR_ROW_HEIGHT }}
                                                    className="pr-2 pt-1 text-right text-[10px] font-semibold text-gray-400 border-b border-gray-100"
                                                >
                                                    {String(h).padStart(2, "0")}:00
                                                </div>
                                            ))}
                                        </div>

                                        {/* 7 Day Columns */}
                                        {weekDates.map((d) => {
                                            const key = formatLocalDateToKey(d);
                                            const timedItems = (itemsByDateKey.get(key) || []).filter(
                                                (i) => !i.isAllDayOrMultiDay
                                            );
                                            return (
                                                <div
                                                    key={`col-${key}`}
                                                    className="relative border-l border-gray-100"
                                                    style={{ height: HOURS.length * HOUR_ROW_HEIGHT }}
                                                >
                                                    {HOURS.map((h) => (
                                                        <div
                                                            key={h}
                                                            style={{ height: HOUR_ROW_HEIGHT }}
                                                            className="border-b border-gray-100/80"
                                                        />
                                                    ))}

                                                    {timedItems.map((item) => {
                                                        const visual = getCalendarBookingVisualStyle(item, mode);
                                                        const startMins = Math.max(
                                                            8 * 60,
                                                            item.startHour * 60 + item.startMinute
                                                        );
                                                        const endMins = Math.min(
                                                            23 * 60,
                                                            Math.max(
                                                                startMins + 45,
                                                                item.endHour * 60 + item.endMinute
                                                            )
                                                        );
                                                        const topPx = ((startMins - 8 * 60) / 60) * HOUR_ROW_HEIGHT;
                                                        const heightPx = Math.max(
                                                            30,
                                                            ((endMins - startMins) / 60) * HOUR_ROW_HEIGHT - 2
                                                        );
                                                        const isSelected = selectedBookingId === item.id;
                                                        return (
                                                            <button
                                                                key={`tm-${key}-${item.id}`}
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedDateKey(key);
                                                                    setSelectedBookingId(item.id);
                                                                }}
                                                                style={{ top: topPx, height: heightPx }}
                                                                className={`absolute inset-x-1 rounded-lg px-1.5 py-1 text-left overflow-hidden transition-all cursor-pointer ${visual.pillClass} ${visual.serviceAccentClass} ${
                                                                    isSelected
                                                                        ? "ring-2 ring-[#111827] z-20 shadow-md"
                                                                        : "z-10 hover:brightness-95"
                                                                }`}
                                                            >
                                                                <div className="text-[10px] font-black leading-tight truncate">
                                                                    {item.isService ? "✨ " : "🏢 "}
                                                                    {item.title}
                                                                </div>
                                                                <div className="text-[9px] font-semibold opacity-90 truncate">
                                                                    {item.startTimeLabel}–{item.endTimeLabel}
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* ===================== EDGE CASE #5: MOBILE PHONE VIEW (< md) ===================== */}
                    <div className="md:hidden p-3 space-y-3">
                        {viewMode === "week" ? (
                            /* Mobile 7-Day Horizontal Mon-Sun Dot Strip */
                            <div className="grid grid-cols-7 gap-1">
                                {weekDates.map((d, idx) => {
                                    const key = formatLocalDateToKey(d);
                                    const isSelected = key === selectedDateKey;
                                    const isToday = key === todayKey;
                                    const dayItems = itemsByDateKey.get(key) || [];
                                    return (
                                        <button
                                            key={`m-w-${key}`}
                                            type="button"
                                            onClick={() => setSelectedDateKey(key)}
                                            className={`flex flex-col items-center py-2 rounded-xl border transition-all cursor-pointer ${
                                                isSelected
                                                    ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)] shadow-xs"
                                                    : isToday
                                                    ? "bg-teal-50 text-teal-900 border-teal-200"
                                                    : "bg-gray-50 text-gray-700 border-gray-200"
                                            }`}
                                        >
                                            <span className="text-[10px] font-bold opacity-80">
                                                {copy.weekdaysShort[idx]}
                                            </span>
                                            <span className="text-sm font-black mt-0.5">{d.getDate()}</span>
                                            <div className="flex items-center justify-center gap-0.5 mt-1 min-h-[6px]">
                                                {dayItems.slice(0, 3).map((it) => {
                                                    const v = getCalendarBookingVisualStyle(it, mode);
                                                    return (
                                                        <span
                                                            key={it.id}
                                                            className="w-1.5 h-1.5 rounded-full"
                                                            style={{
                                                                backgroundColor: isSelected ? "#FFFFFF" : v.dotColor,
                                                            }}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        ) : (
                            /* Mobile Compact Tappable Month Mini-Calendar with Colored Dots */
                            <div>
                                <div className="grid grid-cols-7 mb-1">
                                    {copy.weekdaysShort.map((wd) => (
                                        <div
                                            key={`m-hd-${wd}`}
                                            className="text-center text-[10px] font-extrabold text-gray-400 py-1"
                                        >
                                            {wd}
                                        </div>
                                    ))}
                                </div>
                                <div className="grid grid-cols-7 gap-1">
                                    {monthDates.map((d) => {
                                        const key = formatLocalDateToKey(d);
                                        const isCurrentMonth = d.getMonth() === anchorDate.getMonth();
                                        const isSelected = key === selectedDateKey;
                                        const isToday = key === todayKey;
                                        const dayItems = itemsByDateKey.get(key) || [];
                                        return (
                                            <button
                                                key={`m-m-${key}`}
                                                type="button"
                                                onClick={() => setSelectedDateKey(key)}
                                                className={`flex flex-col items-center justify-center py-1.5 rounded-lg border transition-all cursor-pointer ${
                                                    isSelected
                                                        ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)]"
                                                        : isToday
                                                        ? "bg-teal-50 text-teal-900 border-teal-300"
                                                        : isCurrentMonth
                                                        ? "bg-white text-gray-800 border-gray-100"
                                                        : "bg-gray-50/50 text-gray-400 border-transparent"
                                                }`}
                                            >
                                                <span className="text-xs font-extrabold">{d.getDate()}</span>
                                                <div className="flex items-center gap-0.5 mt-0.5 min-h-[5px]">
                                                    {dayItems.slice(0, 3).map((it) => {
                                                        const v = getCalendarBookingVisualStyle(it, mode);
                                                        return (
                                                            <span
                                                                key={it.id}
                                                                className="w-1.5 h-1.5 rounded-full"
                                                                style={{
                                                                    backgroundColor: isSelected
                                                                        ? "#FFFFFF"
                                                                        : v.dotColor,
                                                                }}
                                                            />
                                                        );
                                                    })}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Selected Day Full-Width Readable Cards on Mobile */}
                        <div className="pt-2 border-t border-gray-100 space-y-2">
                            <p className="text-xs font-black text-gray-800 capitalize">
                                {new Intl.DateTimeFormat(localeTag, {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                }).format(parseDateKeyToLocalDate(selectedDateKey))}
                            </p>
                            {selectedDayItems.length === 0 ? (
                                <p className="text-xs text-gray-500 py-3 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                                    {copy.noDayBookings}
                                </p>
                            ) : (
                                selectedDayItems.map((item) => {
                                    const visual = getCalendarBookingVisualStyle(item, mode);
                                    const isSelected = selectedBookingId === item.id;
                                    return (
                                        <button
                                            key={`m-card-${item.id}`}
                                            type="button"
                                            onClick={() => jumpToItem(item)}
                                            className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer ${visual.pillClass} ${visual.serviceAccentClass} ${
                                                isSelected ? "ring-2 ring-[#111827]" : ""
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-black truncate">
                                                    {item.isOwnerBlock
                                                        ? "🚫 "
                                                        : item.isService
                                                        ? "✨ "
                                                        : "🏢 "}
                                                    {item.title}
                                                </span>
                                                <span className="text-[11px] font-extrabold shrink-0">
                                                    {item.isAllDayOrMultiDay
                                                        ? copy.allDay
                                                        : `${item.startTimeLabel}–${item.endTimeLabel}`}
                                                </span>
                                            </div>
                                            {item.city && (
                                                <p className="text-[11px] opacity-85 mt-0.5 truncate">
                                                    {item.city}
                                                </p>
                                            )}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                {/* RIGHT ~40% (5/12 cols): Persistent Detail Inspector Panel (Sticky on Desktop, Directly Below on Mobile) */}
                <div
                    ref={mobileInspectorRef}
                    className="lg:col-span-5 lg:sticky lg:top-24 bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden"
                >
                    <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#111827]">
                            {copy.inspectorTitle}
                        </h3>
                        {selectedItem && (
                            <button
                                type="button"
                                onClick={() => setSelectedBookingId(null)}
                                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 cursor-pointer"
                                aria-label="Close"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    <div className="p-4 max-h-[78vh] overflow-y-auto overflow-x-hidden">
                        {selectedItem ? (
                            <div className="space-y-3">
                                {renderDetailPanel(selectedItem.raw)}
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="text-center py-4 px-2 space-y-1.5">
                                    <CalendarIcon className="w-8 h-8 text-gray-300 mx-auto" />
                                    <p className="text-sm font-extrabold text-gray-800">
                                        {copy.inspectorEmptyTitle}
                                    </p>
                                    <p className="text-xs text-gray-500 leading-relaxed">
                                        {copy.inspectorEmptyDesc}
                                    </p>
                                </div>

                                {attentionItems.length > 0 && (
                                    <div className="space-y-2 pt-3 border-t border-gray-100">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-amber-800">
                                            {copy.pendingQueueTitle} ({attentionItems.length})
                                        </p>
                                        {attentionItems.map((item) => {
                                            const visual = getCalendarBookingVisualStyle(item, mode);
                                            return (
                                                <button
                                                    key={`q-${item.id}`}
                                                    type="button"
                                                    onClick={() => jumpToItem(item)}
                                                    className={`w-full text-left p-2.5 rounded-xl transition-all hover:brightness-95 cursor-pointer ${visual.pillClass} ${visual.serviceAccentClass}`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-xs font-black truncate">
                                                            {item.isService ? "✨ " : "🏢 "}
                                                            {item.title}
                                                        </span>
                                                        <span className="text-[10px] font-bold shrink-0">
                                                            {item.startDateKey}
                                                        </span>
                                                    </div>
                                                    <p className="text-[10px] opacity-85 mt-0.5">
                                                        {item.isAllDayOrMultiDay
                                                            ? copy.allDay
                                                            : `${item.startTimeLabel}–${item.endTimeLabel}`}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
