"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
    Calendar,
    CalendarClock,
    Check,
    ChevronDown,
    ChevronUp,
    Mail,
    Phone,
    User,
    Users,
    X,
    MessageSquare,
    CreditCard,
    UploadCloud,
    CheckCircle2,
} from "lucide-react";
import { BookingPriceBreakdown } from "@/components/booking/booking-price-breakdown";
import {
    formatReservationPeriod,
    getActivityTimestamp,
    groupOwnerCalendarBlocks,
    toDateTimeLocalValue,
    type GroupedCalendarBlock,
} from "@/lib/date-utils";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";
import {
    formatBookingDateTimeForSpace,
    getSpaceTimeZoneIfEnabled,
    localDateTimeInputToUtcDate,
} from "@/lib/booking-time";

type OwnerWorkspaceTab = "REQUESTS" | "CONFIRMED" | "BLOCKS" | "MY_BOOKINGS";

function hasBookingProofOfPayment(booking: any): boolean {
    return (
        Boolean(booking?.paymentId && String(booking.paymentId).trim().length > 0) ||
        booking?.transaction?.paymentStatus === "COMPLETED"
    );
}

export default function BookingsPage() {
    const { t } = useLanguage();
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">{t("owner.bookings.loading")}</div>}>
            <BookingsPageContent />
        </Suspense>
    );
}

function BookingsPageContent() {
    const searchParams = useSearchParams();
    const targetTabParam = searchParams.get("tab") as OwnerWorkspaceTab | null;
    const targetBookingId = searchParams.get("bookingId");
    const scrolledRef = useRef<string | null>(null);

    const [pendingBookings, setPendingBookings] = useState<any[]>([]);
    const [recentBookings, setRecentBookings] = useState<any[]>([]);
    const [myCustomerBookings, setMyCustomerBookings] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<OwnerWorkspaceTab>("REQUESTS");
    const tabInitializedRef = useRef(false);
    const [suggestingBookingId, setSuggestingBookingId] = useState<string | null>(null);
    const [proposedStart, setProposedStart] = useState<string>("");
    const [proposedEnd, setProposedEnd] = useState<string>("");
    const { t } = useLanguage();
    const { data: session, status } = useSession();

    const sessionRole = (session?.user as any)?.role;
    const sessionUserId = (session?.user as any)?.id;
    const sessionEmail = session?.user?.email?.trim().toLowerCase();

    useEffect(() => {
        fetchData();
    }, []);

    useEffect(() => {
        if (loading || !targetBookingId || scrolledRef.current === targetBookingId) return;
        const timer = setTimeout(() => {
            const el = document.getElementById(`booking-${targetBookingId}`);
            if (el) {
                scrolledRef.current = targetBookingId;
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        }, 120);
        return () => clearTimeout(timer);
    }, [loading, targetBookingId, activeTab]);

    const fetchData = async () => {
        try {
            const res = await fetch("/api/owner/dashboard-stats");
            if (res.ok) {
                const data = await res.json();
                const pending: any[] = data.pendingBookings || [];
                const recent: any[] = data.bookings || [];
                const myCust: any[] = data.myCustomerBookings || [];

                setPendingBookings(pending);
                setRecentBookings(recent);
                setMyCustomerBookings(myCust);

                if (!tabInitializedRef.current) {
                    tabInitializedRef.current = true;
                    const awaitingPayItems = recent.filter((b) => {
                        const isBlock = b.accessCode === "OWNER_BLOCK";
                        const isRej = b.status === "REJECTED" || b.status === "CANCELLED";
                        const isSrv = Boolean(b.space?.isService);
                        return !isBlock && !isRej && !isSrv && b.status === "CONFIRMED" && !hasBookingProofOfPayment(b);
                    });
                    const confItems = recent.filter((b) => {
                        const isBlock = b.accessCode === "OWNER_BLOCK";
                        const isRej = b.status === "REJECTED" || b.status === "CANCELLED";
                        const isSrv = Boolean(b.space?.isService);
                        return !isBlock && (isRej || hasBookingProofOfPayment(b) || (isSrv && (b.status === "CONFIRMED" || b.status === "COMPLETED")));
                    });
                    const awaitingPayCount = awaitingPayItems.length;
                    const confCount = confItems.length;
                    const blockCount = recent.filter((b) => b.accessCode === "OWNER_BLOCK").length;

                    if (targetBookingId) {
                        if (pending.some((b) => b.id === targetBookingId) || awaitingPayItems.some((b) => b.id === targetBookingId)) {
                            setActiveTab("REQUESTS");
                        } else if (confItems.some((b) => b.id === targetBookingId)) {
                            setActiveTab("CONFIRMED");
                        } else if (myCust.some((b) => b.id === targetBookingId)) {
                            setActiveTab("MY_BOOKINGS");
                        } else if (targetTabParam && ["REQUESTS", "CONFIRMED", "BLOCKS", "MY_BOOKINGS"].includes(targetTabParam)) {
                            setActiveTab(targetTabParam);
                        }
                    } else if (targetTabParam && ["REQUESTS", "CONFIRMED", "BLOCKS", "MY_BOOKINGS"].includes(targetTabParam)) {
                        setActiveTab(targetTabParam);
                    } else if (pending.length + awaitingPayCount > 0) setActiveTab("REQUESTS");
                    else if (confCount > 0) setActiveTab("CONFIRMED");
                    else if (blockCount > 0) setActiveTab("BLOCKS");
                    else if (myCust.length > 0) setActiveTab("MY_BOOKINGS");
                    else setActiveTab("REQUESTS");
                }
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const openSuggestPanel = (booking: any) => {
        if (suggestingBookingId === booking.id) {
            setSuggestingBookingId(null);
            return;
        }
        setSuggestingBookingId(booking.id);
        setProposedStart(toDateTimeLocalValue(booking.proposedStartTime || booking.startTime, booking.space));
        setProposedEnd(toDateTimeLocalValue(booking.proposedEndTime || booking.endTime, booking.space));
    };

    const handleSendSuggestedInterval = async (bookingId: string, space?: any) => {
        if (!proposedStart || !proposedEnd) {
            toast.error("Please select both start and end date/time");
            return;
        }
        const spaceTz = getSpaceTimeZoneIfEnabled(space);
        const startObj = spaceTz
            ? localDateTimeInputToUtcDate(proposedStart, spaceTz)
            : new Date(proposedStart);
        const endObj = spaceTz
            ? localDateTimeInputToUtcDate(proposedEnd, spaceTz)
            : new Date(proposedEnd);
        if (isNaN(startObj.getTime()) || isNaN(endObj.getTime()) || endObj <= startObj) {
            toast.error("End time must be after start time");
            return;
        }

        const res = await fetch(`/api/owner/bookings/${bookingId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                action: "SUGGEST",
                proposedStartTime: startObj.toISOString(),
                proposedEndTime: endObj.toISOString(),
            }),
        });

        if (res.ok) {
            toast.success(t("owner.bookings.suggestedToast"));
            setSuggestingBookingId(null);
            fetchData();
        } else {
            const err = await res.json();
            toast.error(err.error || "Failed to send proposal");
        }
    };

    if (loading) return <div className="p-6 text-sm text-gray-500">{t("owner.bookings.loading")}</div>;

    const sortRecent = (arr: any[]) =>
        [...arr].sort((a, b) => getActivityTimestamp(b) - getActivityTimestamp(a));

    const sortedPending = sortRecent(pendingBookings);

    const awaitingPaymentBookings = sortRecent(
        recentBookings.filter((b) => {
            const isBlock = b.accessCode === "OWNER_BLOCK";
            const isRejected = b.status === "REJECTED" || b.status === "CANCELLED";
            const isService = Boolean(b.space?.isService);
            return !isBlock && !isRejected && !isService && b.status === "CONFIRMED" && !hasBookingProofOfPayment(b);
        })
    );

    const confirmedHistoryBookings = sortRecent(
        recentBookings.filter((b) => {
            const isBlock = b.accessCode === "OWNER_BLOCK";
            const isRejected = b.status === "REJECTED" || b.status === "CANCELLED";
            const isService = Boolean(b.space?.isService);
            return !isBlock && !isRejected && (hasBookingProofOfPayment(b) || (isService && (b.status === "CONFIRMED" || b.status === "COMPLETED")));
        })
    );

    const rejectedHistoryBookings = sortRecent(
        recentBookings.filter((b) => b.accessCode !== "OWNER_BLOCK" && (b.status === "REJECTED" || b.status === "CANCELLED"))
    );

    const calendarBlockItems = recentBookings.filter((b) => b.accessCode === "OWNER_BLOCK");
    const groupedBlocks = groupOwnerCalendarBlocks(calendarBlockItems);

    const requestsCount = sortedPending.length + awaitingPaymentBookings.length;
    const confirmedTabCount = confirmedHistoryBookings.length + rejectedHistoryBookings.length;
    const blocksCount = calendarBlockItems.length;
    const myBookingsCount = myCustomerBookings.length;

    return (
        <div className="space-y-5 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
                    {t("owner.bookings.title") || "Rezervări Spații & Cereri Servicii"}
                </h1>
            </div>

            {/* Option 4: Mobile-Ready Zero-Noise Workspace Tabs (All Tabs Visible Without Horizontal Scroll) */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-2.5 border-b border-[#E2E8F0]">
                <button
                    type="button"
                    onClick={() => setActiveTab("REQUESTS")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                        activeTab === "REQUESTS"
                            ? "bg-[var(--role-accent)] text-white shadow-sm role-transition"
                            : "bg-white text-[#4B5563] border border-[#CBD5E1] hover:border-[var(--role-accent)] hover:text-[#111827]"
                    }`}
                >
                    <span>{t("owner.tab.requestsAndPayments") || "Cereri & Plăți"}</span>
                    <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                            activeTab === "REQUESTS" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#111827]"
                        }`}
                    >
                        {requestsCount}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("CONFIRMED")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                        activeTab === "CONFIRMED"
                            ? "bg-[var(--role-accent)] text-white shadow-sm role-transition"
                            : "bg-white text-[#4B5563] border border-[#CBD5E1] hover:border-[var(--role-accent)] hover:text-[#111827]"
                    }`}
                >
                    <span>{t("owner.tab.confirmed") || "Confirmat"}</span>
                    <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                            activeTab === "CONFIRMED" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#111827]"
                        }`}
                    >
                        {confirmedTabCount}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("BLOCKS")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                        activeTab === "BLOCKS"
                            ? "bg-[var(--role-accent)] text-white shadow-sm role-transition"
                            : "bg-white text-[#4B5563] border border-[#CBD5E1] hover:border-[var(--role-accent)] hover:text-[#111827]"
                    }`}
                >
                    <span>{t("owner.tab.calendarBlocks") || "Blocări Calendar"}</span>
                    <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                            activeTab === "BLOCKS" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#111827]"
                        }`}
                    >
                        {blocksCount}
                    </span>
                </button>

                {myBookingsCount > 0 && (
                    <button
                        type="button"
                        onClick={() => setActiveTab("MY_BOOKINGS")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                            activeTab === "MY_BOOKINGS"
                                ? "bg-[var(--role-accent)] text-white shadow-sm role-transition"
                                : "bg-white text-[#4B5563] border border-[#CBD5E1] hover:border-[var(--role-accent)] hover:text-[#111827]"
                        }`}
                    >
                        <span>{t("owner.tab.myBookings") || "Rezervările Mele"}</span>
                        <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                                activeTab === "MY_BOOKINGS" ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#111827]"
                            }`}
                        >
                            {myBookingsCount}
                        </span>
                    </button>
                )}
            </div>

            {/* TAB 1: REQUESTS & AWAITING CLIENT PAYMENT */}
            {activeTab === "REQUESTS" && (
                <div className="space-y-3.5">
                    {requestsCount === 0 ? (
                        <div className="bg-white p-8 rounded-2xl text-center border border-[#E2E8F0]">
                            <p className="text-sm text-gray-500">{t("owner.bookings.noPending")}</p>
                        </div>
                    ) : (
                        <>
                            {sortedPending.map((booking) => {
                                // Strictly only the OWNER or SERVICE_OWNER profile of this specific space/service can approve, reject, or propose alternatives (never ADMIN)
                                const canApproveThisBooking =
                                    status === "authenticated" &&
                                    (sessionRole === "OWNER" || sessionRole === "SERVICE_OWNER") &&
                                    Boolean(
                                        (sessionUserId && booking.space?.ownerId === sessionUserId) ||
                                        (sessionEmail &&
                                            booking.space?.owner?.email?.trim().toLowerCase() === sessionEmail)
                                    );

                                const isSuggestOpen = suggestingBookingId === booking.id;

                                const isHighlighted = targetBookingId === booking.id;

                                return (
                                    <Card
                                        key={booking.id}
                                        id={`booking-${booking.id}`}
                                        className={`border-amber-200 bg-amber-50/35 border-l-4 border-l-[var(--role-accent)] ${
                                            isHighlighted ? "ring-2 ring-[var(--role-accent)] ring-offset-2" : ""
                                        }`}
                                    >
                                        <CardContent className="p-3.5 sm:p-4 space-y-3">
                                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
                                                <div className="space-y-2 min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-bold text-gray-900">{booking.space?.name}</p>
                                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                                                            {booking.status === "OWNER_PROPOSED"
                                                                ? t("renter.newProposedInterval")
                                                                : t("renter.filter.pending")}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2.5">
                                                        <p className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                                                            <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                                            <span>{formatReservationPeriod(booking)}</span>
                                                        </p>
                                                        {booking.space?.isService ? (
                                                            <span className="font-black text-xs text-[var(--role-accent)] px-2.5 py-0.5 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)]">
                                                                {booking.totalPrice} RON
                                                            </span>
                                                        ) : (
                                                            <>
                                                                <BookingPriceBreakdown booking={booking} highlightOwnerNet />
                                                                {Number(booking.guestCount) > 0 && (
                                                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--role-accent)] bg-[var(--role-accent-tint)] px-2.5 py-0.5 rounded-full border border-[var(--role-accent-border)]">
                                                                        <Users className="w-3 h-3 text-[var(--role-accent)]" />
                                                                        {booking.guestCount} {t("explore.ppl")}
                                                                    </span>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>

                                                    {booking.status === "OWNER_PROPOSED" &&
                                                        booking.proposedStartTime &&
                                                        booking.proposedEndTime && (
                                                            <p className="text-xs font-bold text-[var(--role-accent)]">
                                                                {t("renter.newProposedInterval")}:{" "}
                                                                {formatReservationPeriod({
                                                                    startTime: booking.proposedStartTime,
                                                                    endTime: booking.proposedEndTime,
                                                                })}
                                                            </p>
                                                        )}

                                                    {/* Renter Info */}
                                                    <div className="p-2.5 rounded-xl bg-white/95 border border-amber-200 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                                                        <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                                                            <User className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                                                            {booking.renter?.name || (sessionRole === "ADMIN" ? booking.renter?.email : null) || "Client"}
                                                        </span>
                                                        {sessionRole === "ADMIN" ? (
                                                            <>
                                                                {booking.renter?.email && (
                                                                    <a
                                                                        href={`mailto:${booking.renter.email}`}
                                                                        className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                                                                    >
                                                                        <Mail className="w-3.5 h-3.5 text-blue-600" />
                                                                        {booking.renter.email}
                                                                    </a>
                                                                )}
                                                                <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                                                                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                                                                    {booking.renter?.phone ? (
                                                                        <a
                                                                            href={`tel:${booking.renter.phone}`}
                                                                            className="hover:underline text-emerald-800 font-bold"
                                                                        >
                                                                            {booking.renter.phone}
                                                                        </a>
                                                                    ) : (
                                                                        <span className="text-gray-400">
                                                                            {t("owner.bookings.noPhoneProvided")}
                                                                        </span>
                                                                    )}
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--role-accent)]">
                                                                <MessageSquare className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                                                                {t("privacy.useChatEncourage") || "Finalizează rezervarea și comunică exclusiv prin Chat-ul platformei."}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                {canApproveThisBooking ? (
                                                    <div className="flex flex-wrap gap-2 w-full md:w-auto">
                                                        <Button
                                                            onClick={async () => {
                                                                const res = await fetch(
                                                                    `/api/owner/bookings/${booking.id}`,
                                                                    {
                                                                        method: "PATCH",
                                                                        headers: { "Content-Type": "application/json" },
                                                                        body: JSON.stringify({ action: "APPROVE" }),
                                                                    }
                                                                );
                                                                if (res.ok) {
                                                                    toast.success(t("owner.bookings.approvedToast"));
                                                                    fetchData();
                                                                } else {
                                                                    const err = await res.json();
                                                                    toast.error(err.error || "Unauthorized");
                                                                }
                                                            }}
                                                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold h-9 flex-1 sm:flex-none"
                                                        >
                                                            <Check className="w-3.5 h-3.5 mr-1" />
                                                            {t("admin.verification.approve")}
                                                        </Button>

                                                        <Button
                                                            variant="outline"
                                                            onClick={() => openSuggestPanel(booking)}
                                                            className="text-xs h-9 border-[var(--role-accent-border)] text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/40 font-semibold flex-1 sm:flex-none"
                                                        >
                                                            <CalendarClock className="w-3.5 h-3.5 mr-1.5" />
                                                            {t("owner.bookings.suggestAlternative")}
                                                        </Button>

                                                        <Button
                                                            variant="destructive"
                                                            onClick={async () => {
                                                                const res = await fetch(
                                                                    `/api/owner/bookings/${booking.id}`,
                                                                    {
                                                                        method: "PATCH",
                                                                        headers: { "Content-Type": "application/json" },
                                                                        body: JSON.stringify({ action: "REJECT" }),
                                                                    }
                                                                );
                                                                if (res.ok) {
                                                                    toast.success(t("renter.status.rejected"));
                                                                    fetchData();
                                                                } else {
                                                                    const err = await res.json();
                                                                    toast.error(err.error || "Unauthorized");
                                                                }
                                                            }}
                                                            className="text-xs font-bold h-9 flex-1 sm:flex-none"
                                                        >
                                                            <X className="w-3.5 h-3.5 mr-1" />
                                                            {t("common.reject")}
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <span className="px-3 py-1 bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold rounded-full">
                                                            {booking.space?.isService
                                                                ? (t("service.onlyServiceOwnerCanApprove") || "Aprobare disponibilă exclusiv în profilul proprietarului serviciului")
                                                                : t("owner.bookings.onlyOwnerCanApprove")}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Inline Date & Time Interval Picker */}
                                            {canApproveThisBooking && isSuggestOpen && (
                                                <div className="p-3.5 rounded-xl bg-white border border-[var(--role-accent-border)] shadow-sm space-y-3">
                                                    <div className="text-xs font-extrabold text-[#111827] uppercase tracking-wide flex items-center gap-1.5">
                                                        <CalendarClock className="w-4 h-4 text-[var(--role-accent)]" />
                                                        {t("owner.bookings.suggestAlternative")} — {t("renter.newProposedInterval")}
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                        <div>
                                                            <label className="text-[11px] font-bold text-gray-600 block mb-1">
                                                                {t("space.start")}
                                                            </label>
                                                            <input
                                                                type="datetime-local"
                                                                value={proposedStart}
                                                                onChange={(e) => setProposedStart(e.target.value)}
                                                                className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs font-semibold"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="text-[11px] font-bold text-gray-600 block mb-1">
                                                                {t("space.end")}
                                                            </label>
                                                            <input
                                                                type="datetime-local"
                                                                value={proposedEnd}
                                                                onChange={(e) => setProposedEnd(e.target.value)}
                                                                className="w-full h-9 px-3 rounded-lg border border-gray-200 text-xs font-semibold"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="flex justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setSuggestingBookingId(null)}
                                                            className="h-8 text-xs"
                                                        >
                                                            {t("common.cancel")}
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            onClick={() => handleSendSuggestedInterval(booking.id, booking.space)}
                                                            className="h-8 text-xs bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold role-transition"
                                                        >
                                                            {t("owner.bookings.suggestAlternative")}
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                );
                            })}

                            {awaitingPaymentBookings.map((booking) => (
                                <div
                                    key={booking.id}
                                    id={`booking-${booking.id}`}
                                    className={
                                        targetBookingId === booking.id
                                            ? "rounded-xl ring-2 ring-[var(--role-accent)] ring-offset-2"
                                            : undefined
                                    }
                                >
                                    <OwnerBookingHistoryItem
                                        booking={booking}
                                        isAdmin={sessionRole === "ADMIN"}
                                        onRefresh={fetchData}
                                    />
                                </div>
                            ))}
                        </>
                    )}
                </div>
            )}

            {/* TAB 2: CONFIRMED & PAID HISTORY */}
            {activeTab === "CONFIRMED" && (
                <div className="space-y-3">
                    {confirmedTabCount === 0 ? (
                        <div className="bg-white p-8 rounded-2xl text-center border border-[#E2E8F0]">
                            <p className="text-sm text-gray-500">{t("owner.tab.emptyConfirmed") || "Nu există rezervări confirmat momentan."}</p>
                        </div>
                    ) : (
                        <>
                            {confirmedHistoryBookings.map((booking) => (
                                <div
                                    key={booking.id}
                                    id={`booking-${booking.id}`}
                                    className={
                                        targetBookingId === booking.id
                                            ? "rounded-xl ring-2 ring-[var(--role-accent)] ring-offset-2"
                                            : undefined
                                    }
                                >
                                    <OwnerBookingHistoryItem
                                        booking={booking}
                                        isAdmin={sessionRole === "ADMIN"}
                                        onRefresh={fetchData}
                                    />
                                </div>
                            ))}
                            {rejectedHistoryBookings.map((booking) => (
                                <div
                                    key={booking.id}
                                    id={`booking-${booking.id}`}
                                    className={
                                        targetBookingId === booking.id
                                            ? "rounded-xl ring-2 ring-[var(--role-accent)] ring-offset-2"
                                            : undefined
                                    }
                                >
                                    <OwnerBookingHistoryItem
                                        booking={booking}
                                        isAdmin={sessionRole === "ADMIN"}
                                        onRefresh={fetchData}
                                    />
                                </div>
                            ))}
                        </>
                    )}
                </div>
            )}

            {/* TAB 3: GROUPED EXTERNAL CALENDAR BLOCKS (ZERO NOISE / NO REPEATED CARDS) */}
            {activeTab === "BLOCKS" && (
                <div className="space-y-3">
                    {groupedBlocks.length === 0 ? (
                        <div className="bg-white p-8 rounded-2xl text-center border border-[#E2E8F0]">
                            <p className="text-sm text-gray-500">{t("owner.blocks.empty") || "Nu există blocări externe de calendar."}</p>
                        </div>
                    ) : (
                        groupedBlocks.map((group) => (
                            <GroupedCalendarBlockCard key={group.id} group={group} />
                        ))
                    )}
                </div>
            )}

            {/* TAB 4: OWNER'S OWN BOOKINGS AS A CUSTOMER */}
            {activeTab === "MY_BOOKINGS" && (
                <div className="space-y-3.5">
                    {myCustomerBookings.map((booking) => (
                        <div
                            key={booking.id}
                            id={`booking-${booking.id}`}
                            className={
                                targetBookingId === booking.id
                                    ? "rounded-xl ring-2 ring-[var(--role-accent)] ring-offset-2"
                                    : undefined
                            }
                        >
                            <OwnerCustomerBookingCard
                                booking={booking}
                                onUpdate={fetchData}
                                isAdmin={sessionRole === "ADMIN"}
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function GroupedCalendarBlockCard({ group }: { group: GroupedCalendarBlock }) {
    const { t } = useLanguage();
    const [expanded, setExpanded] = useState(false);

    const rangeLabel = formatReservationPeriod({
        accessCode: "OWNER_BLOCK",
        startTime: group.startTime,
        endTime: group.endTime,
    });

    return (
        <Card className="bg-rose-50/40 border border-rose-200 overflow-hidden">
            <div
                onClick={() => setExpanded((v) => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpanded((v) => !v);
                    }
                }}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer select-none"
            >
                <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm sm:text-base text-gray-900">{group.spaceName}</span>
                        <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                            {group.dayCount}{" "}
                            {group.dayCount === 1
                                ? t("owner.blocks.singleDay") || "zi blocată extern"
                                : t("owner.blocks.groupedDays") || "zile blocate extern"}
                        </span>
                    </div>
                    <div className="text-xs font-medium text-rose-800 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>{rangeLabel} • {t("card.otherSources")}</span>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <span className="text-xs font-bold text-rose-700">
                        {expanded ? t("common.hideDetails") : t("common.showDetails")}
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                </div>
            </div>

            {expanded && (
                <div className="px-3.5 sm:px-4 pb-3.5 pt-2.5 border-t border-rose-200/70 bg-white/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {group.items.map((item) => (
                        <div
                            key={item.id}
                            className="px-3 py-2 rounded-lg bg-rose-50/60 border border-rose-200 text-xs font-semibold text-rose-900 flex items-center gap-2"
                        >
                            <Calendar className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>{formatReservationPeriod(item)}</span>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    );
}

function OwnerBookingHistoryItem({
    booking,
    isAdmin = false,
    onRefresh,
}: {
    booking: any;
    isAdmin?: boolean;
    onRefresh?: () => void;
}) {
    const { t } = useLanguage();
    const isService = Boolean(booking.space?.isService);
    const isOwnerBlock = booking.accessCode === "OWNER_BLOCK";
    const isRejected = booking.status === "REJECTED" || booking.status === "CANCELLED";
    const hasProof = !isOwnerBlock && !isRejected && hasBookingProofOfPayment(booking);
    const proofRef = booking.paymentId || booking.transaction?.stripePaymentId;
    const isConfirmed = !isOwnerBlock && !isRejected && (booking.status === "CONFIRMED" || booking.status === "COMPLETED" || hasProof);
    const chatEligible = !isOwnerBlock && !isRejected && isBookingChatEligible(booking).eligible;
    const isInstantBooking = booking.bookingMode === "INSTANT_BOOK";

    const [isExpanded, setIsExpanded] = useState(false);
    const [showOwnerCancel, setShowOwnerCancel] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [cancelling, setCancelling] = useState(false);

    const handleOwnerCancelBooking = async () => {
        const trimmed = cancelReason.trim();
        if (!trimmed) {
            toast.error(t("bookingMode.ownerCancelReasonRequired") || "Te rugăm să introduci motivul anulării.");
            return;
        }
        setCancelling(true);
        try {
            const res = await fetch(`/api/owner/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "CANCEL_BY_OWNER", reason: trimmed }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                toast.success(
                    t("bookingMode.ownerCancelledToast") ||
                        "Rezervarea a fost anulată, iar clientul a fost notificat cu motivul tău."
                );
                setShowOwnerCancel(false);
                setCancelReason("");
                onRefresh?.();
            } else {
                toast.error(data.error || "Failed to cancel booking");
            }
        } catch {
            toast.error("Failed to cancel booking");
        } finally {
            setCancelling(false);
        }
    };

    const statusBadgeText = isOwnerBlock
        ? `${t("card.occupied100")} • ${t("card.otherSources")}`
        : isRejected
        ? t("renter.status.rejected")
        : isService && (booking.status === "CONFIRMED" || booking.status === "COMPLETED")
        ? (t("service.statusConfirmed") || "SERVICIU CONFIRMAT")
        : hasProof
        ? (t("dashboard.tab.confirmed") || "Confirmat")
        : booking.status === "CONFIRMED"
        ? (t("owner.status.awaitingClientPayment") || "Așteaptă plata clientului")
        : booking.status;

    const badgeClassName = `px-3 py-1 text-xs font-bold rounded-full ${
        isOwnerBlock || isRejected
            ? "bg-red-100 text-red-800 border border-red-200"
            : isService && (booking.status === "CONFIRMED" || booking.status === "COMPLETED")
            ? "bg-[var(--role-accent)] text-white"
            : hasProof
            ? "bg-emerald-600 text-white"
            : "bg-blue-100 text-blue-800 border border-blue-200"
    }`;

    // Small collapsed view at beginning for confirmed rented spaces
    if (isConfirmed && !isExpanded) {
        return (
            <Card
                onClick={() => setIsExpanded(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setIsExpanded(true);
                    }
                }}
                className={`cursor-pointer role-transition hover:shadow-md hover:border-[var(--role-accent)] group ${
                    isService && (booking.status === "CONFIRMED" || booking.status === "COMPLETED")
                        ? "bg-[var(--role-accent-tint)]/30 border-[var(--role-accent-border)]"
                        : hasProof
                        ? "bg-emerald-50/30 border-emerald-200"
                        : "bg-white border-blue-200"
                }`}
            >
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-base text-[#111827] group-hover:text-[var(--role-accent)] transition-colors truncate">
                                {booking.space?.name}
                            </span>
                            {isInstantBooking && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold shrink-0">
                                    ⚡ {t("bookingMode.badgeInstant") || "Rezervare Instant"}
                                </span>
                            )}
                        </div>
                        <div className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                            <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                            <span>{formatReservationPeriod(booking)}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
                        {!isService && booking.cancellationPolicy && (
                            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                booking.cancellationPolicy === "NON_REFUNDABLE"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : booking.cancellationPolicy === "MODERATE"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}>
                                <span>{booking.cancellationPolicy === "NON_REFUNDABLE" ? "🔴" : booking.cancellationPolicy === "MODERATE" ? "🟡" : "🟢"}</span>
                                <span>
                                    {booking.cancellationPolicy === "NON_REFUNDABLE"
                                        ? (t("policy.nonRefundable.title") || "Nerambursabil")
                                        : booking.cancellationPolicy === "MODERATE"
                                        ? (t("policy.moderate.title") || "Moderat")
                                        : (t("policy.flexible.title") || "Flexibil")}
                                </span>
                            </span>
                        )}
                        <span className={badgeClassName}>{statusBadgeText}</span>
                        <div className="p-1.5 rounded-full bg-gray-100 group-hover:bg-[var(--role-accent)] group-hover:text-white text-gray-500 role-transition">
                            <ChevronDown className="w-4 h-4" />
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card
            className={
                isOwnerBlock || isRejected
                    ? "bg-red-50/40 border-red-200"
                    : isService && (booking.status === "CONFIRMED" || booking.status === "COMPLETED")
                    ? "bg-[var(--role-accent-tint)]/30 border-[var(--role-accent-border)]"
                    : hasProof
                    ? "bg-emerald-50/30 border-emerald-200"
                    : "bg-white border-gray-200"
            }
        >
            <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                    <p className="font-semibold text-gray-900">{booking.space?.name}</p>

                    {/* Period + Reservation Pricing (Owner Price + Platform Fee) */}
                    <div className="flex flex-wrap items-center gap-2.5">
                        <p className="text-sm font-medium text-gray-700">
                            {formatReservationPeriod(booking)}
                        </p>
                        {!isOwnerBlock && (
                            booking.space?.isService ? (
                                <span className="font-black text-xs text-[var(--role-accent)] px-2.5 py-0.5 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)]">
                                    {booking.totalPrice} RON
                                </span>
                            ) : (
                                <>
                                    <BookingPriceBreakdown booking={booking} highlightOwnerNet />
                                    {Number(booking.guestCount) > 0 && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--role-accent)] bg-[var(--role-accent-tint)] px-2.5 py-0.5 rounded-full border border-[var(--role-accent-border)]">
                                            <Users className="w-3 h-3 text-[var(--role-accent)]" />
                                            {booking.guestCount} {t("explore.ppl")}
                                        </span>
                                    )}
                                </>
                            )
                        )}
                    </div>

                    {isOwnerBlock ? (
                        <p className="text-xs text-red-700 font-semibold">
                            {`${t("card.occupied100")} • ${t("card.otherSources")} (${t("card.notAvailable")})`}
                        </p>
                    ) : (
                        /* Customer Info for Confirmed / Reserved Space (No direct email/phone shared — encourage Chat) */
                        <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                            <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                                <User className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                                {booking.renter?.name || (isAdmin ? booking.renter?.email : null) || "Customer"}
                            </span>
                            {isAdmin ? (
                                <>
                                    {booking.renter?.email && (
                                        <a
                                            href={`mailto:${booking.renter.email}`}
                                            className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                                        >
                                            <Mail className="w-3.5 h-3.5 text-blue-600" />
                                            {booking.renter.email}
                                        </a>
                                    )}
                                    <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                                        {booking.renter?.phone ? (
                                            <a
                                                href={`tel:${booking.renter.phone}`}
                                                className="hover:underline text-emerald-800 font-bold"
                                            >
                                                {booking.renter.phone}
                                            </a>
                                        ) : (
                                            <span className="text-gray-400">
                                                {t("owner.bookings.noPhoneProvided")}
                                            </span>
                                        )}
                                    </span>
                                </>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--role-accent)]">
                                    <MessageSquare className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                                    {t("privacy.useChatEncourage") || "Finalizează rezervarea și comunică exclusiv prin Chat-ul platformei."}
                                </span>
                            )}
                        </div>
                    )}

                    {hasProof && proofRef && (
                        <div className="space-y-1">
                            <p className="text-xs font-mono font-bold text-emerald-700">
                                {t("renter.proofLabel")} {proofRef}
                            </p>
                            {!isService && (
                                <p className="text-[11px] font-semibold text-emerald-800">
                                    ⏱️ {t("policy.shortPostConfirmPaid")} (
                                    {new Date(booking.transaction?.updatedAt || booking.updatedAt || booking.createdAt).toLocaleString([], {
                                        dateStyle: "short",
                                        timeStyle: "short",
                                    })}
                                    ).
                                </p>
                            )}
                        </div>
                    )}
                    {booking.cancelledBy === "OWNER" && booking.cancellationReason && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-0.5">
                            <p className="font-extrabold">
                                {t("bookingMode.ownerCancelledBadge") || "Anulată de proprietar"}: {booking.cancellationReason}
                            </p>
                            <p className="text-[11px] text-red-700">
                                {t("bookingMode.ownerCancelFeeNotice") ||
                                    "Conform politicii de anulare, proprietarul suportă comisioanele de plată aferente acestei anulări."}
                            </p>
                        </div>
                    )}

                    {showOwnerCancel && isConfirmed && !isAdmin && (
                        <div className="p-3.5 rounded-xl bg-red-50/90 border border-red-200 space-y-2.5 mt-2">
                            <p className="text-xs font-extrabold text-red-900">
                                {t("bookingMode.ownerCancelTitle") || "Anulare rezervare de către proprietar"}
                            </p>
                            <label className="block text-[11px] font-semibold text-red-800">
                                {t("bookingMode.ownerCancelReasonLabel") || "Motivul anulării (va fi trimis clientului)"}
                            </label>
                            <textarea
                                rows={2}
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder={
                                    t("bookingMode.ownerCancelReasonPlaceholder") ||
                                    "Explică motivul pentru care anulezi această rezervare..."
                                }
                                className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-400"
                            />
                            <p className="text-[11px] font-semibold text-red-800">
                                ⚠️ {t("bookingMode.ownerCancelFeeNotice") || "Conform politicii de anulare, proprietarul suportă comisioanele de plată aferente acestei anulări."}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    disabled={cancelling}
                                    onClick={handleOwnerCancelBooking}
                                    className="h-8 text-xs font-bold"
                                >
                                    {t("bookingMode.ownerCancelConfirmBtn") || "Confirmă Anularea"}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={cancelling}
                                    onClick={() => {
                                        setShowOwnerCancel(false);
                                        setCancelReason("");
                                    }}
                                    className="h-8 text-xs"
                                >
                                    {t("common.cancel") || "Renunță"}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-0 border-gray-100">
                    {isInstantBooking && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold">
                            ⚡ {t("bookingMode.badgeInstant") || "Rezervare Instant"}
                        </span>
                    )}
                    <span className={badgeClassName}>{statusBadgeText}</span>
                    {isConfirmed && !isAdmin && !showOwnerCancel && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setShowOwnerCancel(true)}
                            className="h-8 text-xs font-bold text-red-700 border-red-200 hover:bg-red-50"
                        >
                            <X className="w-3.5 h-3.5 mr-1" />
                            {t("bookingMode.ownerCancelBtn") || "Anulează Rezervarea"}
                        </Button>
                    )}
                    {chatEligible && (
                        <Link href={`/messages?bookingId=${booking.id}`}>
                            <Button size="sm" variant="outline" className="h-8 text-xs font-bold text-[var(--role-accent)] border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)]/40 shadow-sm">
                                <MessageSquare className="w-3.5 h-3.5 mr-1 text-[var(--role-accent)]" />
                                {t("chat.openChatBtn") || "Chat Client"}
                            </Button>
                        </Link>
                    )}
                    {isConfirmed && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsExpanded(false)}
                            className="h-8 text-xs font-bold gap-1 text-gray-600 hover:text-gray-900 border-gray-300"
                        >
                            <ChevronUp className="w-4 h-4" />
                            <span className="hidden sm:inline">{t("common.hideDetails")}</span>
                        </Button>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

function OwnerCustomerBookingCard({ booking, onUpdate, isAdmin = false }: { booking: any; onUpdate: () => void; isAdmin?: boolean }) {
    const { t } = useLanguage();
    const [isExpanded, setIsExpanded] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<"CARD_STRIPE" | "BANK_TRANSFER" | "INVOICE">("CARD_STRIPE");
    const [proofReference, setProofReference] = useState("");
    const [uploadedFileName, setUploadedFileName] = useState("");
    const [submittingProof, setSubmittingProof] = useState(false);

    const isService = Boolean(booking.space?.isService);
    const hasProof = hasBookingProofOfPayment(booking);
    const isReserved = !isService && (booking.status === "CONFIRMED" || booking.status === "COMPLETED") && hasProof;
    const isConfirmedAwaitingPayment = !isService && booking.status === "CONFIRMED" && !hasProof;
    const isServiceConfirmed = isService && (booking.status === "CONFIRMED" || booking.status === "COMPLETED");
    const isPending = booking.status === "PENDING";
    const isOwnerProposed = booking.status === "OWNER_PROPOSED";
    const isRejected = booking.status === "REJECTED" || booking.status === "CANCELLED";
    const chatEligible = !isRejected && isBookingChatEligible(booking).eligible;

    const handleAction = async (action: "approve" | "reject") => {
        try {
            const res = await fetch(`/api/renter/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            if (res.ok) {
                toast.success(action === "approve" ? (t("renter.acceptedToast") || "Ați acceptat noul interval propus") : (t("renter.rejectedToast") || "Ați respins propunerea"));
                onUpdate();
            } else {
                const err = await res.json();
                toast.error(err.error || "Acțiunea a eșuat");
            }
        } catch (e) {
            console.error(e);
        }
    };

    const handleProofFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadedFileName(file.name);
        if (!proofReference.trim()) {
            setProofReference(`PAYPROOF-${file.name}`);
        }
    };

    const handleSubmitProofOfPayment = async () => {
        const finalProof =
            proofReference.trim() ||
            (uploadedFileName ? `PAYPROOF-${uploadedFileName}` : `PAY-${Date.now().toString().slice(-6)}`);

        setSubmittingProof(true);
        try {
            const res = await fetch(`/api/renter/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "submit_payment_proof",
                    paymentMethod,
                    proofOfPayment: finalProof,
                }),
            });

            if (res.ok) {
                toast.success(t("renter.proofSubmittedToast") || "Dovada de plată a fost trimisă cu succes!");
                onUpdate();
            } else {
                const err = await res.json();
                toast.error(err.error || "Eroare la trimiterea dovezii de plată");
            }
        } catch (e) {
            toast.error("Eroare la trimiterea dovezii de plată");
        } finally {
            setSubmittingProof(false);
        }
    };

    const statusBadgeText = isPending
        ? t("renter.status.pending")
        : isOwnerProposed
        ? t("renter.newProposedInterval")
        : isServiceConfirmed
        ? (t("service.statusConfirmed") || "SERVICIU CONFIRMAT")
        : isConfirmedAwaitingPayment
        ? t("renter.status.approved")
        : isReserved
        ? t("renter.status.reserved")
        : isRejected
        ? t("renter.status.rejected")
        : booking.status;

    const badgeClassName = `px-3 py-1 text-xs font-bold rounded-full ${
        isRejected
            ? "bg-red-100 text-red-800 border border-red-200"
            : isOwnerProposed
            ? "bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)]"
            : isPending
            ? "bg-amber-100 text-amber-800 border border-amber-200"
            : isServiceConfirmed
            ? "bg-[var(--role-accent)] text-white"
            : isReserved
            ? "bg-emerald-600 text-white"
            : "bg-blue-100 text-blue-800 border border-blue-200"
    }`;

    const isInstantBooking = (booking.bookingMode || booking.space?.bookingMode) === "INSTANT_BOOK";

    // Collapsed quick summary card
    if (!isExpanded) {
        return (
            <Card
                onClick={() => setIsExpanded(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setIsExpanded(true);
                    }
                }}
                className="cursor-pointer role-transition hover:shadow-md hover:border-[var(--role-accent)] group bg-white border border-[var(--role-accent-border)]"
            >
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="font-bold text-base text-[#111827] group-hover:text-[var(--role-accent)] transition-colors truncate">
                                {booking.space?.name}
                            </span>
                            {isInstantBooking && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold shrink-0">
                                    ⚡ {t("bookingMode.badgeInstant") || "Rezervare Instant"}
                                </span>
                            )}
                        </div>
                        <div className="text-sm font-medium text-gray-600 flex items-center gap-1.5">
                            <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                            <span>{formatReservationPeriod(booking)}</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
                        {!isService && booking.cancellationPolicy && (
                            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                booking.cancellationPolicy === "NON_REFUNDABLE"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : booking.cancellationPolicy === "MODERATE"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}>
                                <span>{booking.cancellationPolicy === "NON_REFUNDABLE" ? "🔴" : booking.cancellationPolicy === "MODERATE" ? "🟡" : "🟢"}</span>
                                <span>
                                    {booking.cancellationPolicy === "NON_REFUNDABLE"
                                        ? (t("policy.nonRefundable.title") || "Nerambursabil")
                                        : booking.cancellationPolicy === "MODERATE"
                                        ? (t("policy.moderate.title") || "Moderat")
                                        : (t("policy.flexible.title") || "Flexibil")}
                                </span>
                            </span>
                        )}
                        <span className={badgeClassName}>{statusBadgeText}</span>
                        {chatEligible && (
                            <Link
                                href={`/messages?bookingId=${booking.id}`}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs font-bold text-[var(--role-accent)] border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)]/40 shadow-sm"
                                >
                                    <MessageSquare className="w-3.5 h-3.5 mr-1 text-[var(--role-accent)]" />
                                    {t("chat.openChatBtn") || "Booking Chat"}
                                </Button>
                            </Link>
                        )}
                        <div className="p-1.5 rounded-full bg-[var(--role-accent-tint)]/60 group-hover:bg-[var(--role-accent)] group-hover:text-white text-[var(--role-accent)] role-transition">
                            <ChevronDown className="w-4 h-4" />
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="bg-white border-2 border-[var(--role-accent-border)] shadow-sm">
            <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={booking.space?.isService ? `/services/${booking.spaceId}` : `/spaces/${booking.spaceId}`}
                                className="font-bold text-lg text-[#111827] hover:text-[var(--role-accent)] hover:underline"
                            >
                                {booking.space?.name}
                            </Link>
                            <span className="px-2 py-0.5 rounded-full bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] text-[10px] font-black uppercase tracking-wider">
                                {t("owner.bookings.asCustomerBadge") || "CA CLIENT"}
                            </span>
                        </div>

                        {/* Period + Pricing */}
                        <div className="flex flex-wrap items-center gap-2.5">
                            <p className="text-sm font-medium text-gray-700">
                                {formatReservationPeriod(booking)}
                            </p>
                            {booking.space?.isService ? (
                                <span className="font-black text-xs text-[var(--role-accent)] px-2.5 py-0.5 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)]">
                                    {booking.totalPrice} RON
                                </span>
                            ) : (
                                <>
                                    <BookingPriceBreakdown booking={booking} />
                                    {Number(booking.guestCount) > 0 && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--role-accent)] bg-[var(--role-accent-tint)] px-2.5 py-0.5 rounded-full border border-[var(--role-accent-border)]">
                                            <Users className="w-3 h-3 text-[var(--role-accent)]" />
                                            {booking.guestCount} {t("explore.ppl")}
                                        </span>
                                    )}
                                </>
                            )}
                        </div>

                        {/* HOST INFO (No direct email/phone shared — finalize booking & use Chat) */}
                        <div className="p-2.5 rounded-xl bg-[var(--role-accent-tint)]/45 border border-[var(--role-accent-border)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                            <span className="inline-flex items-center gap-1 font-bold text-gray-900">
                                <User className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                                {booking.space?.owner?.name || (isAdmin ? booking.space?.owner?.email : null) || "Host"}
                            </span>
                            {isAdmin ? (
                                <>
                                    {booking.space?.owner?.email && (
                                        <a
                                            href={`mailto:${booking.space.owner.email}`}
                                            className="inline-flex items-center gap-1 font-mono font-semibold text-blue-700 hover:underline"
                                        >
                                            <Mail className="w-3.5 h-3.5 text-blue-600" />
                                            {booking.space.owner.email}
                                        </a>
                                    )}
                                    <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                                        {booking.space?.owner?.phone ? (
                                            <a
                                                href={`tel:${booking.space.owner.phone}`}
                                                className="hover:underline text-emerald-800 font-bold"
                                            >
                                                {booking.space.owner.phone}
                                            </a>
                                        ) : (
                                            <span className="text-gray-400">
                                                {t("owner.bookings.noPhoneProvided") || "No phone provided"}
                                            </span>
                                        )}
                                    </span>
                                </>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--role-accent)]">
                                    <MessageSquare className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                                    {t("privacy.useChatEncourage") || "Finalizează rezervarea și comunică exclusiv prin Chat-ul platformei."}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-0 border-[#E2E8F0]">
                        {!isService && booking.cancellationPolicy && (
                            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                booking.cancellationPolicy === "NON_REFUNDABLE"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : booking.cancellationPolicy === "MODERATE"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}>
                                <span>{booking.cancellationPolicy === "NON_REFUNDABLE" ? "🔴" : booking.cancellationPolicy === "MODERATE" ? "🟡" : "🟢"}</span>
                                <span>
                                    {booking.cancellationPolicy === "NON_REFUNDABLE"
                                        ? (t("policy.nonRefundable.title") || "Nerambursabil")
                                        : booking.cancellationPolicy === "MODERATE"
                                        ? (t("policy.moderate.title") || "Moderat")
                                        : (t("policy.flexible.title") || "Flexibil")}
                                </span>
                            </span>
                        )}
                        <span className={badgeClassName}>{statusBadgeText}</span>
                        {chatEligible && (
                            <Link href={`/messages?bookingId=${booking.id}`}>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs font-bold text-[var(--role-accent)] border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)]/40 shadow-sm"
                                >
                                    <MessageSquare className="w-3.5 h-3.5 mr-1 text-[var(--role-accent)]" />
                                    {t("chat.openChatBtn") || "Booking Chat"}
                                </Button>
                            </Link>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsExpanded(false)}
                            className="h-8 text-xs font-bold gap-1 text-gray-600 hover:text-gray-900 border-gray-300"
                        >
                            <ChevronUp className="w-4 h-4" />
                            <span className="hidden sm:inline">{t("common.hideDetails")}</span>
                        </Button>
                    </div>
                </div>

                {/* Host Proposed Alternative Interval */}
                {isOwnerProposed && booking.proposedStartTime && booking.proposedEndTime && (
                    <div className="p-3.5 rounded-xl bg-[var(--role-accent-tint)]/55 border border-[var(--role-accent-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs font-semibold text-[#111827] space-y-1">
                            <span className="font-extrabold uppercase tracking-wide block">
                                {t("renter.newProposedInterval")}:
                            </span>
                            <span className="font-mono font-bold text-sm text-[var(--role-accent)]">
                                {formatBookingDateTimeForSpace(booking.proposedStartTime, booking.space)} - {formatBookingDateTimeForSpace(booking.proposedEndTime, booking.space)}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                size="sm"
                                onClick={() => handleAction("approve")}
                                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                                <Check className="w-3.5 h-3.5 mr-1" />
                                {t("renter.acceptProposal") || "Acceptă Noul Interval"}
                            </Button>
                            <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleAction("reject")}
                                className="h-8 text-xs"
                            >
                                <X className="w-3.5 h-3.5 mr-1" />
                                {t("common.reject")}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Confirmed Awaiting Payment: Payment proof upload & submission */}
                {isConfirmedAwaitingPayment && (
                    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                        <div className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-blue-600" />
                            <span className="text-xs font-black uppercase tracking-wide text-blue-900">
                                {t("renter.payDirectTitle") || "Finalizare Plată Rezervare"}
                            </span>
                        </div>
                        <p className="text-xs text-blue-800">
                            {t("renter.confirmedNotificationBody") || "Gazda a aprobat cererea ta. Te rugăm să introduci numărul tranzacției sau să transmiți dovada de plată."}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="text-[11px] font-bold text-gray-700 block mb-1">
                                    {t("renter.selectPaymentMethod") || "Metodă de plată"}
                                </label>
                                <select
                                    value={paymentMethod}
                                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                                    className="w-full h-8 text-xs font-semibold px-2 rounded-lg border border-gray-300 bg-white"
                                >
                                    <option value="CARD_STRIPE">{t("renter.payMethodCard") || "Card Bancar (Stripe)"}</option>
                                    <option value="BANK_TRANSFER">{t("renter.payMethodTransfer") || "Transfer Bancar (OP)"}</option>
                                    <option value="INVOICE">{t("renter.payMethodInvoice") || "Factură Fiscală"}</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-[11px] font-bold text-gray-700 block mb-1">
                                    {t("renter.proofRefLabel") || "Referință plată / ID tranzacție"}
                                </label>
                                <input
                                    type="text"
                                    value={proofReference}
                                    onChange={(e) => setProofReference(e.target.value)}
                                    placeholder={t("renter.proofPlaceholder") || "Ex: OP-2026-98124 sau Stripe ID"}
                                    className="w-full h-8 text-xs font-semibold px-3 rounded-lg border border-gray-300 bg-white"
                                />
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <label className="cursor-pointer inline-flex items-center gap-1 text-xs text-blue-700 hover:text-blue-900 font-semibold">
                                <UploadCloud className="w-3.5 h-3.5" />
                                <span>{uploadedFileName || t("renter.uploadProofBtn") || "Încarcă Dovadă Plată"}</span>
                                <input type="file" onChange={handleProofFileUpload} className="hidden" />
                            </label>
                            <Button
                                size="sm"
                                disabled={submittingProof}
                                onClick={handleSubmitProofOfPayment}
                                className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold"
                            >
                                {submittingProof ? t("common.loading") : (t("renter.submitProofBtn") || "Trimite Dovada de Plată")}
                            </Button>
                        </div>
                        <p className="text-[11px] font-semibold text-blue-800/90">
                            ⏱️ {t("policy.shortPostConfirmAwaiting")}
                        </p>
                    </div>
                )}

                {/* Reserved / Proof of payment info */}
                {hasProof && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2 text-emerald-900 font-bold">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>{t("renter.proofLabel") || "Dovadă înregistrată:"} {booking.paymentId || booking.transaction?.stripePaymentId}</span>
                            </div>
                            {!isService && (
                                <p className="text-[11px] font-semibold text-emerald-800 pl-6">
                                    ⏱️ {t("policy.shortPostConfirmPaid")} (
                                    {new Date(booking.transaction?.updatedAt || booking.updatedAt || booking.createdAt).toLocaleString([], {
                                        dateStyle: "short",
                                        timeStyle: "short",
                                    })}
                                    ).
                                </p>
                            )}
                        </div>
                        {booking.accessCode && booking.accessCode !== "OWNER_BLOCK" && (
                            <div className="font-mono font-black text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-md">
                                PIN: {booking.accessCode}
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
