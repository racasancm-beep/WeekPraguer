"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
    Bell,
    Building2,
    Clock,
    CheckCircle2,
    CreditCard,
    FileCheck2,
    MapPin,
    ShieldCheck,
    Sparkles,
    Upload,
    KeyRound,
    ChevronDown,
    ChevronUp,
    Calendar,
    MessageSquare,
    Users,
    XCircle,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useLanguage } from "@/lib/i18n/language-context";
import { toast } from "sonner";
import { BookingPriceBreakdown } from "@/components/booking/booking-price-breakdown";
import { formatReservationPeriod } from "@/lib/date-utils";
import { useUnreadChat } from "@/lib/unread-chat-context";

type TypeFilter = "ALL" | "SPACE" | "SERVICE";
type StatusFilter = "ALL" | "PENDING" | "ACTION" | "CONFIRMED" | "REJECTED";

function hasBookingProofOfPayment(booking: any): boolean {
    return (
        Boolean(booking?.paymentId && String(booking.paymentId).trim().length > 0) ||
        booking?.transaction?.paymentStatus === "COMPLETED"
    );
}

function getBookingMeta(booking: any) {
    const isService = Boolean(booking?.space?.isService);
    const hasProof = hasBookingProofOfPayment(booking);
    const isReserved = !isService && (booking?.status === "CONFIRMED" || booking?.status === "COMPLETED") && hasProof;
    const isConfirmedAwaitingPayment = !isService && booking?.status === "CONFIRMED" && !hasProof;
    const isServiceConfirmed = isService && (booking?.status === "CONFIRMED" || booking?.status === "COMPLETED");
    const isPending = booking?.status === "PENDING";
    const isOwnerProposed = booking?.status === "OWNER_PROPOSED";
    const isRejected = booking?.status === "REJECTED" || booking?.status === "CANCELLED";

    const statusBucket: Exclude<StatusFilter, "ALL"> =
        isReserved || isServiceConfirmed
            ? "CONFIRMED"
            : isConfirmedAwaitingPayment
            ? "ACTION"
            : isPending || isOwnerProposed
            ? "PENDING"
            : "REJECTED";

    return {
        isService,
        hasProof,
        isReserved,
        isConfirmedAwaitingPayment,
        isServiceConfirmed,
        isPending,
        isOwnerProposed,
        isRejected,
        statusBucket,
    };
}

export default function RenterDashboard() {
    const { t } = useLanguage();
    return (
        <Suspense fallback={<div className="p-6 text-sm text-gray-500">{t("owner.bookings.loading")}</div>}>
            <RenterDashboardContent />
        </Suspense>
    );
}

function RenterDashboardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session, status } = useSession();
    const userId = searchParams?.get("userId");
    const { t } = useLanguage();
    const { unreadCount } = useUnreadChat();

    const userRole = (session?.user as any)?.role;
    const isOwnerOrService = userRole === "OWNER" || userRole === "SERVICE_OWNER";

    const [bookings, setBookings] = useState<any[]>([]);
    const [inspectedUser, setInspectedUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
    const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
    const notifiedIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (status === "authenticated" && isOwnerOrService) {
            router.replace("/owner/dashboard/bookings");
            return;
        }
        if (status !== "loading") {
            fetchBookings();
        }
    }, [userId, status, isOwnerOrService, router]);

    if (isOwnerOrService) {
        return null;
    }

    const fetchBookings = async () => {
        try {
            const url = userId
                ? `/api/renter/bookings?userId=${encodeURIComponent(userId)}`
                : "/api/renter/bookings";
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                const list: any[] = data.bookings || [];
                setBookings(list);
                setInspectedUser(data.inspectedUser || null);

                list.forEach((b) => {
                    if (b.status === "CONFIRMED" && !notifiedIdsRef.current.has(b.id)) {
                        notifiedIdsRef.current.add(b.id);
                        if (b.space?.isService) {
                            toast.success(
                                `${b.space?.name || "Service"}: ${t("service.statusConfirmed") || "CONFIRMED"}`
                            );
                        } else if (!hasBookingProofOfPayment(b)) {
                            toast.info(
                                `${b.space?.name || "Space"}: ${t("renter.status.approved")}`
                            );
                        }
                    }
                });
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <div className="p-4 text-sm text-gray-500">{t("owner.bookings.loading")}</div>;

    const confirmedAwaitingPayment = bookings.filter((b) => getBookingMeta(b).isConfirmedAwaitingPayment);
    const confirmedServices = bookings.filter((b) => getBookingMeta(b).isServiceConfirmed);

    const spaceCount = bookings.filter((b) => !getBookingMeta(b).isService).length;
    const serviceCount = bookings.filter((b) => getBookingMeta(b).isService).length;

    const typeMatchedBookings = bookings.filter((b) => {
        const isService = getBookingMeta(b).isService;
        if (typeFilter === "SPACE") return !isService;
        if (typeFilter === "SERVICE") return isService;
        return true;
    });

    const statusCounts = {
        PENDING: typeMatchedBookings.filter((b) => getBookingMeta(b).statusBucket === "PENDING").length,
        ACTION: typeMatchedBookings.filter((b) => getBookingMeta(b).statusBucket === "ACTION").length,
        CONFIRMED: typeMatchedBookings.filter((b) => getBookingMeta(b).statusBucket === "CONFIRMED").length,
        REJECTED: typeMatchedBookings.filter((b) => getBookingMeta(b).statusBucket === "REJECTED").length,
    };

    const filteredBookings = typeMatchedBookings.filter((b) => {
        if (statusFilter === "ALL") return true;
        return getBookingMeta(b).statusBucket === statusFilter;
    });

    const allFilteredExpanded =
        filteredBookings.length > 0 && filteredBookings.every((b) => expandedIds.has(b.id));

    const toggleExpand = (id: string) => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleExpandAll = () => {
        setExpandedIds((prev) => {
            const next = new Set(prev);
            if (allFilteredExpanded) {
                filteredBookings.forEach((b) => next.delete(b.id));
            } else {
                filteredBookings.forEach((b) => next.add(b.id));
            }
            return next;
        });
    };

    const focusBooking = (id: string) => {
        setTypeFilter("ALL");
        setStatusFilter("ALL");
        setExpandedIds((prev) => {
            const next = new Set(prev);
            next.add(id);
            return next;
        });
        setTimeout(() => {
            document.getElementById(`booking-card-${id}`)?.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
        }, 50);
    };

    return (
        <div className="space-y-4 animate-in fade-in duration-300">
            {inspectedUser && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                    <div>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-gray-950 px-2 py-0.5 rounded-full">
                            {t("owner.earnings.adminAccess")}
                        </span>
                        <h2 className="text-sm sm:text-base font-bold text-gray-900 mt-1">
                            {t("renter.viewingProfile")}: {inspectedUser.name || inspectedUser.email} ({inspectedUser.email})
                        </h2>
                    </div>
                    <div className="flex gap-2">
                        <Link href="/dashboard">
                            <Button size="sm" variant="outline" className="h-8 text-xs">{t("renter.viewAllCombined")}</Button>
                        </Link>
                        <Link href="/admin/dashboard">
                            <Button size="sm" className="h-8 text-xs bg-gray-900 text-white">{t("owner.backToAdminHub")}</Button>
                        </Link>
                    </div>
                </div>
            )}

            {/* Compact Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
                        {inspectedUser ? `${inspectedUser.name || inspectedUser.email} — ${t("renter.title")}` : t("renter.title")}
                    </h1>
                    <p className="text-gray-500 mt-0.5 text-xs sm:text-sm font-medium">
                        {t("renter.subtitle")} ({bookings.length}).
                    </p>
                </div>
            </div>

            {/* Slim Actionable Alert Strips */}
            {(unreadCount > 0 || confirmedAwaitingPayment.length > 0 || confirmedServices.length > 0) && (
                <div className="space-y-2">
                    {unreadCount > 0 && (
                        <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0">
                                    <MessageSquare className="w-3.5 h-3.5" />
                                </div>
                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                    <span className="font-black text-rose-950 uppercase tracking-wide">
                                        {unreadCount} {unreadCount === 1 ? t("chat.newMsgSingle") : t("chat.newMsgPlural")}
                                    </span>
                                    <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                                        {t("chat.unreadBadge")}
                                    </span>
                                    <span className="text-rose-800 font-medium hidden md:inline">
                                        {t("chat.customerUnreadDesc")}
                                    </span>
                                </div>
                            </div>
                            <Link href="/messages">
                                <Button size="sm" className="h-7 px-3 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg">
                                    <MessageSquare className="w-3 h-3 mr-1" />
                                    {t("chat.openChatBtn")}
                                </Button>
                            </Link>
                        </div>
                    )}

                    {confirmedAwaitingPayment.length > 0 && (
                        <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                                    <Bell className="w-3.5 h-3.5" />
                                </div>
                                <div className="text-[11px] sm:text-xs font-extrabold text-blue-950 uppercase tracking-wide">
                                    {t("renter.confirmedNotificationTitle")}
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {confirmedAwaitingPayment.slice(0, 2).map((b) => (
                                    <button
                                        key={b.id}
                                        type="button"
                                        onClick={() => focusBooking(b.id)}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-blue-200 hover:border-blue-400 text-[11px] font-bold text-blue-900 transition-colors cursor-pointer"
                                    >
                                        <CreditCard className="w-3 h-3 text-blue-600 shrink-0" />
                                        <span className="truncate max-w-[140px]">{b.space?.name}</span>
                                        <span className="text-blue-700 font-black">• {b.totalPrice} RON</span>
                                    </button>
                                ))}
                                {confirmedAwaitingPayment.length > 2 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTypeFilter("SPACE");
                                            setStatusFilter("ACTION");
                                        }}
                                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-black hover:bg-blue-700 transition-colors cursor-pointer"
                                    >
                                        +{confirmedAwaitingPayment.length - 2}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {confirmedServices.length > 0 && (
                        <div className="px-3 py-2 rounded-xl bg-[var(--role-accent-tint)]/60 border border-[var(--role-accent-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 role-transition">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-6 h-6 rounded-lg bg-[var(--role-accent)] text-white flex items-center justify-center shrink-0 role-transition">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                </div>
                                <div className="text-[11px] sm:text-xs font-extrabold text-[#111827] uppercase tracking-wide">
                                    {t("service.notificationApprovedTitle")}
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {confirmedServices.slice(0, 2).map((b) => (
                                    <Link
                                        key={b.id}
                                        href={`/messages?bookingId=${b.id}`}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[var(--role-accent-border)] hover:border-[var(--role-accent)] text-[11px] font-bold text-[#111827] transition-colors"
                                    >
                                        <MessageSquare className="w-3 h-3 text-[var(--role-accent)] shrink-0" />
                                        <span className="truncate max-w-[140px]">{b.space?.name}</span>
                                        <span className="text-[var(--role-accent)] font-black">• {b.totalPrice} RON</span>
                                    </Link>
                                ))}
                                {confirmedServices.length > 2 && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTypeFilter("SERVICE");
                                            setStatusFilter("CONFIRMED");
                                        }}
                                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--role-accent)] text-white text-[11px] font-black hover:bg-[var(--role-accent-hover)] role-transition cursor-pointer"
                                    >
                                        +{confirmedServices.length - 2}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Unified Compact Filter Toolbar */}
            {bookings.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
                    {/* Type Segmented Tabs */}
                    <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-lg gap-0.5">
                        <button
                            type="button"
                            onClick={() => setTypeFilter("ALL")}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                                typeFilter === "ALL"
                                    ? "bg-white text-gray-900 shadow-xs"
                                    : "text-gray-600 hover:text-gray-900"
                            }`}
                        >
                            {t("renter.filter.all")} ({bookings.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTypeFilter("SPACE")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                                typeFilter === "SPACE"
                                    ? "bg-white text-[var(--role-accent)] shadow-xs"
                                    : "text-gray-600 hover:text-gray-900"
                            }`}
                        >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{t("renter.filter.spaces")} ({spaceCount})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setTypeFilter("SERVICE")}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                                typeFilter === "SERVICE"
                                    ? "bg-white text-[var(--role-accent)] shadow-xs"
                                    : "text-gray-600 hover:text-gray-900"
                            }`}
                        >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{t("renter.filter.services")} ({serviceCount})</span>
                        </button>
                    </div>

                    {/* Status Filter Pills + Expand/Collapse All */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setStatusFilter("ALL")}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                statusFilter === "ALL"
                                    ? "bg-gray-900 text-white border-gray-900"
                                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                            }`}
                        >
                            {t("renter.filter.all")} ({typeMatchedBookings.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setStatusFilter("PENDING")}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                statusFilter === "PENDING"
                                    ? "bg-amber-100 text-amber-900 border-amber-300"
                                    : "bg-white text-gray-600 border-gray-200 hover:border-amber-300"
                            }`}
                        >
                            <span className="w-2 h-2 rounded-full bg-amber-400" />
                            <span>{t("renter.filter.pending")} ({statusCounts.PENDING})</span>
                        </button>
                        {(statusCounts.ACTION > 0 || statusFilter === "ACTION") && (
                            <button
                                type="button"
                                onClick={() => setStatusFilter("ACTION")}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                    statusFilter === "ACTION"
                                        ? "bg-blue-100 text-blue-900 border-blue-300"
                                        : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                                }`}
                            >
                                <span className="w-2 h-2 rounded-full bg-blue-500" />
                                <span>{t("renter.filter.actionNeeded")} ({statusCounts.ACTION})</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setStatusFilter("CONFIRMED")}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                statusFilter === "CONFIRMED"
                                    ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                    : "bg-white text-gray-600 border-gray-200 hover:border-emerald-300"
                            }`}
                        >
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span>{t("renter.filter.confirmed")} ({statusCounts.CONFIRMED})</span>
                        </button>
                        {(statusCounts.REJECTED > 0 || statusFilter === "REJECTED") && (
                            <button
                                type="button"
                                onClick={() => setStatusFilter("REJECTED")}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                    statusFilter === "REJECTED"
                                        ? "bg-rose-100 text-rose-900 border-rose-300"
                                        : "bg-white text-gray-600 border-gray-200 hover:border-rose-300"
                                }`}
                            >
                                <span className="w-2 h-2 rounded-full bg-rose-500" />
                                <span>{t("renter.filter.rejected")} ({statusCounts.REJECTED})</span>
                            </button>
                        )}

                        {filteredBookings.length > 0 && (
                            <button
                                type="button"
                                onClick={toggleExpandAll}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors ml-1"
                            >
                                {allFilteredExpanded ? (
                                    <>
                                        <ChevronUp className="w-3.5 h-3.5" />
                                        <span>{t("renter.collapseAll")}</span>
                                    </>
                                ) : (
                                    <>
                                        <ChevronDown className="w-3.5 h-3.5" />
                                        <span>{t("renter.expandAll")}</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Reservation List */}
            <div className="space-y-2.5">
                {bookings.length === 0 ? (
                    <div className="text-center py-10 border rounded-xl bg-white">
                        <h3 className="text-lg font-bold mb-1.5 text-gray-900">{t("renter.noBookingsTitle")}</h3>
                        <p className="text-sm text-gray-500 mb-4">{t("renter.noBookingsDesc")}</p>
                        <Link href="/explore">
                            <Button variant="outline" size="sm">{t("renter.browseSpaces")}</Button>
                        </Link>
                    </div>
                ) : filteredBookings.length === 0 ? (
                    <div className="text-center py-8 border border-dashed border-gray-300 rounded-xl bg-white space-y-2.5">
                        <p className="text-sm font-medium text-gray-500">{t("renter.emptyFilter")}</p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setTypeFilter("ALL");
                                setStatusFilter("ALL");
                            }}
                            className="h-8 text-xs font-bold"
                        >
                            {t("renter.resetFilters")}
                        </Button>
                    </div>
                ) : (
                    filteredBookings.map((booking) => (
                        <BookingClientCard
                            key={booking.id}
                            booking={booking}
                            isExpanded={expandedIds.has(booking.id)}
                            onToggleExpand={() => toggleExpand(booking.id)}
                            onUpdate={fetchBookings}
                            isAdmin={userRole === "ADMIN"}
                        />
                    ))
                )}
            </div>
        </div>
    );
}

function BookingClientCard({
    booking,
    isExpanded,
    onToggleExpand,
    onUpdate,
    isAdmin = false,
}: {
    booking: any;
    isExpanded: boolean;
    onToggleExpand: () => void;
    onUpdate: () => void;
    isAdmin?: boolean;
}) {
    const { t } = useLanguage();
    const [paymentMethod, setPaymentMethod] = useState<"CARD_STRIPE" | "BANK_TRANSFER" | "INVOICE">("CARD_STRIPE");
    const [proofReference, setProofReference] = useState("");
    const [uploadedFileName, setUploadedFileName] = useState("");
    const [submittingProof, setSubmittingProof] = useState(false);

    const {
        isService,
        isReserved,
        isConfirmedAwaitingPayment,
        isServiceConfirmed,
        isPending,
        isOwnerProposed,
        isRejected,
    } = getBookingMeta(booking);

    const handleAction = async (action: "approve" | "reject") => {
        try {
            const res = await fetch(`/api/renter/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            if (res.ok) {
                onUpdate();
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
                toast.success(t("renter.proofSubmittedToast"));
                onUpdate();
            } else {
                const err = await res.json();
                toast.error(err.error || "Failed to submit proof of payment");
            }
        } catch {
            toast.error("Error submitting proof of payment");
        } finally {
            setSubmittingProof(false);
        }
    };

    let statusText = booking.status;
    if (isPending) statusText = t("renter.status.pending");
    else if (isOwnerProposed) statusText = t("renter.newProposedInterval");
    else if (isServiceConfirmed) statusText = t("service.statusConfirmed");
    else if (isConfirmedAwaitingPayment) statusText = t("renter.status.approved");
    else if (isReserved) statusText = t("renter.status.reserved");
    else if (isRejected) statusText = t("renter.status.rejected");

    const stripeClass = isServiceConfirmed
        ? "border-l-4 border-l-[var(--role-accent)]"
        : isReserved
        ? "border-l-4 border-l-emerald-500"
        : isConfirmedAwaitingPayment
        ? "border-l-4 border-l-blue-500"
        : isPending || isOwnerProposed
        ? "border-l-4 border-l-amber-400"
        : "border-l-4 border-l-rose-400 opacity-85";

    const badgeClass = isServiceConfirmed
        ? "bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white"
        : isReserved
        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
        : isConfirmedAwaitingPayment
        ? "bg-blue-600 hover:bg-blue-700 text-white"
        : isPending || isOwnerProposed
        ? "bg-amber-100 hover:bg-amber-100 text-amber-900 border border-amber-300"
        : "bg-rose-100 hover:bg-rose-100 text-rose-800 border border-rose-200";

    const proofDisplay = booking.paymentId || booking.transaction?.stripePaymentId;

    return (
        <Card
            id={`booking-card-${booking.id}`}
            className={`bg-white rounded-xl border border-gray-200 overflow-hidden transition-all hover:border-gray-300 shadow-xs ${stripeClass}`}
        >
            {/* Unified Clickable Compact Header Row */}
            <div
                onClick={onToggleExpand}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onToggleExpand();
                    }
                }}
                className="px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer select-none"
            >
                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        {isService ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] shrink-0">
                                <Sparkles className="w-3 h-3" />
                                {t("renter.type.service")}
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] shrink-0">
                                <Building2 className="w-3 h-3" />
                                {t("renter.type.space")}
                            </span>
                        )}

                        <span className="font-bold text-sm sm:text-[15px] text-gray-900 truncate">
                            {booking.space?.name}
                        </span>

                        {!isService && booking.cancellationPolicy && (
                            <span
                                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                    booking.cancellationPolicy === "NON_REFUNDABLE"
                                        ? "bg-rose-50 text-rose-700 border-rose-200"
                                        : booking.cancellationPolicy === "MODERATE"
                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                            >
                                <span>
                                    {booking.cancellationPolicy === "NON_REFUNDABLE"
                                        ? "🔴"
                                        : booking.cancellationPolicy === "MODERATE"
                                        ? "🟡"
                                        : "🟢"}
                                </span>
                                <span>
                                    {booking.cancellationPolicy === "NON_REFUNDABLE"
                                        ? t("policy.nonRefundable.title")
                                        : booking.cancellationPolicy === "MODERATE"
                                        ? t("policy.moderate.title")
                                        : t("policy.flexible.title")}
                                </span>
                            </span>
                        )}

                        {isAdmin && booking.renter?.email && (
                            <span className="text-[11px] font-mono text-gray-500">
                                ({booking.renter.name || booking.renter.email})
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span>{formatReservationPeriod(booking)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="truncate">{booking.space?.city || booking.space?.address}</span>
                        </span>
                        {!isService && Number(booking.guestCount) > 0 && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--role-accent)]">
                                <Users className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                                <span>
                                    {booking.guestCount} {t("explore.ppl")}
                                </span>
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-between sm:justify-end">
                    <span className="font-black text-sm text-gray-900 whitespace-nowrap">
                        {booking.totalPrice} RON
                    </span>

                    <Badge
                        className={`px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide rounded-full ${badgeClass}`}
                    >
                        {statusText}
                    </Badge>

                    {(isServiceConfirmed || isReserved) && (
                        <Link
                            href={`/messages?bookingId=${booking.id}`}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <Button
                                size="sm"
                                className={`h-7 px-2.5 text-[11px] font-bold rounded-lg text-white ${
                                    isServiceConfirmed
                                        ? "bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)]"
                                        : "bg-emerald-600 hover:bg-emerald-700"
                                }`}
                            >
                                <MessageSquare className="w-3 h-3 mr-1" />
                                {t("nav.chat") || "Chat"}
                            </Button>
                        </Link>
                    )}

                    <div className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                </div>
            </div>

            {/* Unified Compact Expanded Body */}
            {isExpanded && (
                <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-gray-100 bg-gray-50/50 space-y-3">
                    {/* Step Progress Bar (2 steps for services, 3 steps for spaces) */}
                    {!isRejected && (
                        isService ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1.5 rounded-lg bg-white border border-gray-200 text-[11px]">
                                <div
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md font-bold ${
                                        isPending
                                            ? "bg-amber-100 text-amber-900 border border-amber-300"
                                            : "bg-emerald-50 text-emerald-800"
                                    }`}
                                >
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("renter.step1Label")}</span>
                                </div>
                                <div
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md font-bold ${
                                        isServiceConfirmed
                                            ? "bg-emerald-600 text-white shadow-xs"
                                            : "text-gray-400"
                                    }`}
                                >
                                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("service.step2ReservedLabel")}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 rounded-lg bg-white border border-gray-200 text-[11px]">
                                <div
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md font-bold ${
                                        isPending
                                            ? "bg-amber-100 text-amber-900 border border-amber-300"
                                            : "bg-emerald-50 text-emerald-800"
                                    }`}
                                >
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("renter.step1Label")}</span>
                                </div>
                                <div
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md font-bold ${
                                        isConfirmedAwaitingPayment
                                            ? "bg-blue-100 text-blue-900 border border-blue-300"
                                            : isReserved
                                            ? "bg-emerald-50 text-emerald-800"
                                            : "text-gray-400"
                                    }`}
                                >
                                    <CreditCard className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("renter.step2Label")}</span>
                                </div>
                                <div
                                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md font-bold ${
                                        isReserved
                                            ? "bg-emerald-600 text-white shadow-xs"
                                            : "text-gray-400"
                                    }`}
                                >
                                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("renter.step3Label")}</span>
                                </div>
                            </div>
                        )
                    )}

                    {/* Compact 3-Column Metadata Strip */}
                    <div className="grid sm:grid-cols-3 gap-3 p-3 rounded-lg bg-white border border-gray-100 text-xs">
                        <div>
                            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                                {t("renter.dateTime")}
                            </p>
                            <p className="font-bold text-gray-900 mt-0.5">
                                {new Date(booking.startTime).toLocaleDateString()}
                            </p>
                            <p className="text-gray-500">
                                {new Date(booking.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
                                {new Date(booking.endTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </p>
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                                {t("owner.form.address")}
                            </p>
                            <p className="font-medium text-gray-800 mt-0.5">
                                {booking.space?.address}, {booking.space?.city}
                            </p>
                        </div>
                        <div>
                            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                                {isReserved ? t("renter.totalPaid") : t("space.estimatedTotal")}
                            </p>
                            <p className="font-black text-base text-gray-900 mt-0.5">{booking.totalPrice} RON</p>
                            {!isService && (
                                <p className="text-[11px] font-semibold text-amber-700">
                                    {t("space.platformFeeIncluded")} ({booking.platformFee ?? 0} RON)
                                </p>
                            )}
                        </div>
                    </div>

                    {(booking.status === "CONFIRMED" || booking.status === "COMPLETED") && !isService && (
                        <BookingPriceBreakdown booking={booking} />
                    )}

                    {/* Status-Specific Action / Notice Panel */}
                    {isPending && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-900">
                            <div className="flex items-start gap-2.5">
                                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-bold">
                                        {isService ? t("service.pendingDesc") : t("renter.pendingDesc")}
                                    </span>
                                    <p className="text-[11px] text-amber-800/90 mt-0.5 font-medium">
                                        {t("privacy.finalizeToChat")}
                                    </p>
                                </div>
                            </div>
                            <span className="text-[11px] font-bold text-amber-800 bg-white border border-amber-200 px-2.5 py-1 rounded-lg shrink-0">
                                {isService
                                    ? t("chat.lockedUntilServiceConfirmed")
                                    : t("chat.lockedUntilConfirmedAndPaid")}
                            </span>
                        </div>
                    )}

                    {isOwnerProposed && (
                        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-extrabold text-amber-800 uppercase">
                                    {t("renter.newProposedInterval")}
                                </p>
                                <p className="text-sm font-bold text-gray-900 mt-0.5">
                                    {new Date(booking.proposedStartTime).toLocaleDateString()}{" "}
                                    {new Date(booking.proposedStartTime).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}{" "}
                                    -{" "}
                                    {new Date(booking.proposedEndTime).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    size="sm"
                                    onClick={() => handleAction("approve")}
                                    className="h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700"
                                >
                                    {t("renter.approve")}
                                </Button>
                                <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleAction("reject")}
                                    className="h-8 text-xs font-bold"
                                >
                                    {t("renter.reject")}
                                </Button>
                            </div>
                        </div>
                    )}

                    {isConfirmedAwaitingPayment && (
                        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-blue-950 font-black text-xs sm:text-sm uppercase tracking-wide">
                                    <CreditCard className="w-4 h-4 text-blue-700" />
                                    {t("renter.proceedPaymentTitle")}
                                </div>
                                <span className="text-[11px] font-bold text-blue-800 bg-white border border-blue-200 px-2.5 py-0.5 rounded-full">
                                    {t("chat.lockedUntilPaymentDone")}
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPaymentMethod("CARD_STRIPE")}
                                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold text-left transition-all ${
                                        paymentMethod === "CARD_STRIPE"
                                            ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                            : "bg-white text-gray-700 border-gray-200 hover:border-blue-300"
                                    }`}
                                >
                                    💳 Card / Stripe Gateway
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPaymentMethod("BANK_TRANSFER")}
                                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold text-left transition-all ${
                                        paymentMethod === "BANK_TRANSFER"
                                            ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                            : "bg-white text-gray-700 border-gray-200 hover:border-blue-300"
                                    }`}
                                >
                                    🏦 Transfer Bancar (OP)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPaymentMethod("INVOICE")}
                                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold text-left transition-all ${
                                        paymentMethod === "INVOICE"
                                            ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                            : "bg-white text-gray-700 border-gray-200 hover:border-blue-300"
                                    }`}
                                >
                                    🧾 {t("renter.payMethodInvoice") || "Factură Fiscală"}
                                </button>
                            </div>

                            <p className="text-[11px] font-semibold text-blue-800/90 flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>{t("policy.shortPostConfirmAwaiting")}</span>
                            </p>

                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    value={proofReference}
                                    onChange={(e) => setProofReference(e.target.value)}
                                    placeholder={t("renter.proofInputPlaceholder")}
                                    className="flex-1 h-9 px-3 rounded-lg border border-blue-200 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <label className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-blue-800 text-xs font-bold cursor-pointer shrink-0">
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>{uploadedFileName || t("renter.uploadProofBtn")}</span>
                                    <input
                                        type="file"
                                        accept="image/*,.pdf"
                                        onChange={handleProofFileUpload}
                                        className="hidden"
                                    />
                                </label>
                                <Button
                                    onClick={handleSubmitProofOfPayment}
                                    disabled={submittingProof}
                                    className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-3.5 text-xs shrink-0"
                                >
                                    <FileCheck2 className="w-3.5 h-3.5 mr-1.5" />
                                    {submittingProof ? t("renter.submittingProof") : t("renter.submitProofBtn")}
                                </Button>
                            </div>
                        </div>
                    )}

                    {isServiceConfirmed && (
                        <div className="p-3 rounded-xl bg-[var(--role-accent-tint)]/55 border border-[var(--role-accent-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-[var(--role-accent)] text-white flex items-center justify-center shrink-0">
                                    <CheckCircle2 className="w-4 h-4" />
                                </div>
                                <div>
                                    <div className="text-xs font-black text-[#111827] uppercase tracking-wide">
                                        {t("service.confirmedNoticeTitle")}
                                    </div>
                                    <p className="text-xs text-[#4B5563] mt-0.5 font-medium">
                                        {t("service.confirmedNoticeDesc")}
                                    </p>
                                </div>
                            </div>
                            <Link href={`/messages?bookingId=${booking.id}`}>
                                <Button size="sm" className="h-8 px-3.5 text-xs font-bold bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white shrink-0 role-transition">
                                    <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                                    {t("chat.openChatBtn")}
                                </Button>
                            </Link>
                        </div>
                    )}

                    {isReserved && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                    <CheckCircle2 className="w-4 h-4" />
                                </div>
                                <div>
                                    <div className="text-xs font-black text-emerald-950 uppercase tracking-wide">
                                        {t("renter.reservedBadgeDesc")}
                                    </div>
                                    {proofDisplay && (
                                        <div className="text-xs font-mono font-bold text-emerald-800 mt-0.5">
                                            {t("renter.proofLabel")} {proofDisplay}
                                        </div>
                                    )}
                                    <p className="text-[11px] font-semibold text-emerald-900 mt-0.5">
                                        ⏱️ {t("policy.shortPostConfirmPaid")} (
                                        {new Date(booking.transaction?.updatedAt || booking.updatedAt || booking.createdAt).toLocaleString([], {
                                            dateStyle: "short",
                                            timeStyle: "short",
                                        })}
                                        ).
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                                {Boolean(!isService && (booking.space?.accessCode || (booking.accessCode && booking.accessCode !== "OWNER_BLOCK"))) && (
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-xs font-black text-emerald-900">
                                        <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                                        {t("renter.accessCodeLabel")} {booking.space?.accessCode || booking.accessCode}
                                    </div>
                                )}
                                <Link href={`/messages?bookingId=${booking.id}`}>
                                    <Button size="sm" variant="outline" className="h-8 text-xs font-bold text-emerald-950 border-emerald-300 bg-white hover:bg-emerald-100">
                                        <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-emerald-700" />
                                        {t("chat.openChatBtn")}
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    )}

                    {isRejected && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs font-semibold text-rose-800">
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>{t("renter.status.rejected")}</span>
                        </div>
                    )}
                </div>
            )}
        </Card>
    );
}
