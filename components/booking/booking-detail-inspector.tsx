"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    Building2,
    CalendarClock,
    Check,
    Clock,
    CreditCard,
    FileText,
    KeyRound,
    Loader2,
    MapPin,
    MessageSquare,
    Sparkles,
    Star,
    Upload,
    Users,
    X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";
import {
    getSpaceTimeZoneIfEnabled,
    localDateTimeInputToUtcDate,
    resolveSpaceTimeZone,
} from "@/lib/booking-time";
import { toDateTimeLocalValue } from "@/lib/date-utils";
import {
    CalendarRoleMode,
    getCalendarBookingVisualStyle,
    hasBookingPaymentProof,
    normalizeBookingForCalendar,
} from "@/lib/calendar-booking-utils";

interface BookingDetailInspectorProps {
    booking: any;
    mode: CalendarRoleMode;
    isAdmin?: boolean;
    canApproveOwnerActions?: boolean;
    onRefresh: () => void | Promise<void>;
}

function getInitials(name?: string | null): string {
    const clean = String(name || "C").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
}

function formatPaymentMethodLabel(
    paymentId?: string | null,
    lang: string = "ro"
): string {
    const raw = String(paymentId || "").toUpperCase();
    if (raw.startsWith("BANK_TRANSFER")) {
        return lang === "en"
            ? "Bank transfer"
            : lang === "hu"
            ? "Banki átutalás"
            : lang === "de"
            ? "Banküberweisung"
            : "Transfer bancar";
    }
    if (raw.startsWith("INVOICE")) {
        return lang === "en"
            ? "Invoice"
            : lang === "hu"
            ? "Számla"
            : lang === "de"
            ? "Rechnung"
            : "Factură";
    }
    return lang === "en"
        ? "Online card"
        : lang === "hu"
        ? "Online kártya"
        : lang === "de"
        ? "Online-Karte"
        : "Card online";
}

export function BookingDetailInspector({
    booking,
    mode,
    isAdmin = false,
    canApproveOwnerActions = false,
    onRefresh,
}: BookingDetailInspectorProps) {
    const { language, t } = useLanguage();
    const localeTag =
        language === "en"
            ? "en-GB"
            : language === "hu"
            ? "hu-HU"
            : language === "de"
            ? "de-DE"
            : "ro-RO";

    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [showSuggestBox, setShowSuggestBox] = useState(false);
    const [proposedStart, setProposedStart] = useState("");
    const [proposedEnd, setProposedEnd] = useState("");
    const [showCancelBox, setShowCancelBox] = useState(false);
    const [cancelReason, setCancelReason] = useState("");

    // Customer Payment Modal state
    const [payModalOpen, setPayModalOpen] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<"CARD_STRIPE" | "BANK_TRANSFER" | "INVOICE">("CARD_STRIPE");
    const [proofReference, setProofReference] = useState("");
    const [uploadedFileName, setUploadedFileName] = useState("");

    const item = normalizeBookingForCalendar(booking, mode);
    const visual = getCalendarBookingVisualStyle(item, mode);
    const isService = item.isService;
    const isOwnerBlock = item.isOwnerBlock;
    const isPending = booking?.status === "PENDING";
    const isOwnerProposed = booking?.status === "OWNER_PROPOSED";
    const isRejected = booking?.status === "REJECTED" || booking?.status === "CANCELLED";
    const hasProof = hasBookingPaymentProof(booking);
    const isConfirmed = booking?.status === "CONFIRMED" || booking?.status === "COMPLETED";
    const isApprovedUnpaidSpace = !isOwnerBlock && !isRejected && !isService && isConfirmed && !hasProof;
    const isPaidOrConfirmedService =
        !isOwnerBlock && !isRejected && ((isConfirmed && hasProof) || (isService && isConfirmed));
    const chatEligible = !isOwnerBlock && !isRejected && isBookingChatEligible(booking).eligible;

    const timeZone = resolveSpaceTimeZone(booking?.space || {});
    const cityLabel = booking?.space?.city || timeZone.split("/")[1]?.replace(/_/g, " ") || "București";

    const copy =
        language === "en"
            ? {
                  spaceTag: "Space",
                  serviceTag: "Service",
                  confirmedClient: "Confirmed client",
                  hostLabel: "Host",
                  guests: "guests",
                  localTimePrefix: "Local time",
                  allDay: "All day",
                  ownerNet: "Owner payout",
                  totalPrice: "Total",
                  paidStatus: "Paid",
                  unpaidStatus: "Awaiting payment",
                  accessCode: "Access code",
                  openChat: "Open Chat",
                  contract: "Contract",
                  cancelBooking: "Cancel booking",
                  leaveReview: "Leave a review",
                  approve: "Approve",
                  suggestTime: "Propose new time",
                  reject: "Reject",
                  unblock: "Unblock period",
                  payNow: "Continue to payment",
                  acceptProposal: "Accept proposed time",
                  declineProposal: "Decline",
                  proposedInterval: "Proposed new interval",
                  cancelReasonPlaceholder: "Reason for cancellation (sent to customer)...",
                  confirmCancel: "Confirm cancellation",
                  back: "Back",
                  payModalTitle: "Complete Reservation Payment",
                  payModalDesc: "Choose your preferred payment method and submit confirmation.",
                  payCard: "Card / Stripe",
                  payBank: "Bank Transfer",
                  payInvoice: "Invoice",
                  proofPlaceholder: "Payment reference / Transaction ID (optional)",
                  uploadProof: "Attach receipt (optional)",
                  submitPay: "Confirm Payment",
                  policyFlex: "Flexible",
                  policyMod: "Moderate",
                  policyNonRef: "Non-refundable",
              }
            : language === "hu"
            ? {
                  spaceTag: "Helyszín",
                  serviceTag: "Szolgáltatás",
                  confirmedClient: "Megerősített ügyfél",
                  hostLabel: "Házigazda",
                  guests: "fő",
                  localTimePrefix: "Helyi idő",
                  allDay: "Egész nap",
                  ownerNet: "Tulajdonosi bevétel",
                  totalPrice: "Összesen",
                  paidStatus: "Fizetve",
                  unpaidStatus: "Fizetésre vár",
                  accessCode: "Belépési kód",
                  openChat: "Chat megnyitása",
                  contract: "Szerződés",
                  cancelBooking: "Foglalás lemondása",
                  leaveReview: "Értékelés írása",
                  approve: "Jóváhagyás",
                  suggestTime: "Másik időpont javaslata",
                  reject: "Elutasítás",
                  unblock: "Időszak feloldása",
                  payNow: "Tovább a fizetéshez",
                  acceptProposal: "Új időpont elfogadása",
                  declineProposal: "Elutasítás",
                  proposedInterval: "Javasolt új időpont",
                  cancelReasonPlaceholder: "Lemondás oka (az ügyfél megkapja)...",
                  confirmCancel: "Lemondás megerősítése",
                  back: "Vissza",
                  payModalTitle: "Foglalás fizetésének befejezése",
                  payModalDesc: "Válassza ki a fizetési módot és erősítse meg.",
                  payCard: "Kártya / Stripe",
                  payBank: "Banki átutalás",
                  payInvoice: "Számla",
                  proofPlaceholder: "Fizetési hivatkozás / azonosító (opcionális)",
                  uploadProof: "Bizonylat csatolása (opcionális)",
                  submitPay: "Fizetés megerősítése",
                  policyFlex: "Rugalmas",
                  policyMod: "Mérsékelt",
                  policyNonRef: "Nem visszatéríthető",
              }
            : language === "de"
            ? {
                  spaceTag: "Raum",
                  serviceTag: "Service",
                  confirmedClient: "Bestätigter Kunde",
                  hostLabel: "Gastgeber",
                  guests: "Personen",
                  localTimePrefix: "Ortszeit",
                  allDay: "Ganztägig",
                  ownerNet: "Auszahlung Inhaber",
                  totalPrice: "Gesamt",
                  paidStatus: "Bezahlt",
                  unpaidStatus: "Zahlung ausstehend",
                  accessCode: "Zugangscode",
                  openChat: "Chat öffnen",
                  contract: "Vertrag",
                  cancelBooking: "Buchung stornieren",
                  leaveReview: "Bewertung abgeben",
                  approve: "Genehmigen",
                  suggestTime: "Andere Zeit vorschlagen",
                  reject: "Ablehnen",
                  unblock: "Zeitraum freigeben",
                  payNow: "Weiter zur Zahlung",
                  acceptProposal: "Neuen Zeitraum annehmen",
                  declineProposal: "Ablehnen",
                  proposedInterval: "Vorgeschlagener Zeitraum",
                  cancelReasonPlaceholder: "Grund der Stornierung (wird an den Kunden gesendet)...",
                  confirmCancel: "Stornierung bestätigen",
                  back: "Zurück",
                  payModalTitle: "Buchungszahlung abschließen",
                  payModalDesc: "Wählen Sie Ihre Zahlungsmethode und bestätigen Sie.",
                  payCard: "Karte / Stripe",
                  payBank: "Banküberweisung",
                  payInvoice: "Rechnung",
                  proofPlaceholder: "Zahlungsreferenz / ID (optional)",
                  uploadProof: "Beleg anhängen (optional)",
                  submitPay: "Zahlung bestätigen",
                  policyFlex: "Flexibel",
                  policyMod: "Moderat",
                  policyNonRef: "Nicht erstattbar",
              }
            : {
                  spaceTag: "Spațiu",
                  serviceTag: "Serviciu",
                  confirmedClient: "Client confirmat",
                  hostLabel: "Proprietar",
                  guests: "persoane",
                  localTimePrefix: "Ora",
                  allDay: "Toată ziua",
                  ownerNet: "Încasare proprietar",
                  totalPrice: "Total",
                  paidStatus: "Plătit",
                  unpaidStatus: "Așteaptă plata",
                  accessCode: "Cod acces",
                  openChat: "Deschide Chat",
                  contract: "Contract",
                  cancelBooking: "Anulează rezervarea",
                  leaveReview: "Lasă o recenzie",
                  approve: "Aprobă",
                  suggestTime: "Propune altă oră",
                  reject: "Respinge",
                  unblock: "Deblochează intervalul",
                  payNow: "Continuă cu plata",
                  acceptProposal: "Acceptă noul interval",
                  declineProposal: "Refuză",
                  proposedInterval: "Interval nou propus",
                  cancelReasonPlaceholder: "Motivul anulării (va fi trimis clientului)...",
                  confirmCancel: "Confirmă anularea",
                  back: "Înapoi",
                  payModalTitle: "Finalizează plata rezervării",
                  payModalDesc: "Alege metoda de plată preferată și confirmă rezervarea.",
                  payCard: "Card / Stripe",
                  payBank: "Transfer Bancar (OP)",
                  payInvoice: "Factură",
                  proofPlaceholder: "Referință plată / ID tranzacție (opțional)",
                  uploadProof: "Încarcă dovada plății (opțional)",
                  submitPay: "Confirmă plata",
                  policyFlex: "Flexibilă",
                  policyMod: "Moderată",
                  policyNonRef: "Nerambursabilă",
              };

    const statusLabel =
        language === "en"
            ? visual.labelEn
            : language === "hu"
            ? visual.labelHu
            : language === "de"
            ? visual.labelDe
            : visual.labelRo;

    const startDateObj = new Date(booking.startTime);
    const endDateObj = new Date(booking.endTime);
    const formattedDate = new Intl.DateTimeFormat(localeTag, {
        timeZone,
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(startDateObj);
    const formattedEndDate = new Intl.DateTimeFormat(localeTag, {
        timeZone,
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(endDateObj);

    const dateLine =
        item.startDateKey !== item.endDateKey
            ? `${formattedDate} – ${formattedEndDate}`
            : item.isAllDayOrMultiDay
            ? `${formattedDate} • ${copy.allDay}`
            : `${formattedDate} • ${item.startTimeLabel} – ${item.endTimeLabel}`;

    const personName =
        mode === "owner"
            ? booking.renter?.name || (isAdmin ? booking.renter?.email : null) || "Client"
            : booking.space?.owner?.name || copy.hostLabel;

    const displayAmount =
        mode === "owner" && !isService && Number(booking.ownerEarnings) > 0
            ? Number(booking.ownerEarnings)
            : Number(booking.totalPrice || 0);

    const handleOwnerAction = async (action: "APPROVE" | "REJECT") => {
        setBusyAction(action);
        try {
            const res = await fetch(`/api/owner/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            if (res.ok) {
                toast.success(
                    action === "APPROVE"
                        ? t("owner.bookings.approvedToast")
                        : t("renter.status.rejected")
                );
                await onRefresh();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Acțiunea nu a putut fi efectuată.");
            }
        } finally {
            setBusyAction(null);
        }
    };

    const handleSendProposal = async () => {
        if (!proposedStart || !proposedEnd) {
            toast.error("Selectează data și ora de început și sfârșit.");
            return;
        }
        const spaceTz = getSpaceTimeZoneIfEnabled(booking.space);
        const startObj = spaceTz
            ? localDateTimeInputToUtcDate(proposedStart, spaceTz)
            : new Date(proposedStart);
        const endObj = spaceTz
            ? localDateTimeInputToUtcDate(proposedEnd, spaceTz)
            : new Date(proposedEnd);
        if (isNaN(startObj.getTime()) || isNaN(endObj.getTime()) || endObj <= startObj) {
            toast.error("Ora de sfârșit trebuie să fie după ora de început.");
            return;
        }
        setBusyAction("SUGGEST");
        try {
            const res = await fetch(`/api/owner/bookings/${booking.id}`, {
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
                setShowSuggestBox(false);
                await onRefresh();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Eroare la trimiterea propunerii.");
            }
        } finally {
            setBusyAction(null);
        }
    };

    const handleOwnerCancel = async () => {
        if (!cancelReason.trim()) {
            toast.error("Te rugăm să introduci motivul anulării.");
            return;
        }
        setBusyAction("OWNER_CANCEL");
        try {
            const res = await fetch(`/api/owner/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "CANCEL", reason: cancelReason.trim() }),
            });
            if (res.ok) {
                toast.success("Rezervarea a fost anulată.");
                setShowCancelBox(false);
                setCancelReason("");
                await onRefresh();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Nu s-a putut anula rezervarea.");
            }
        } finally {
            setBusyAction(null);
        }
    };

    const handleUnblock = async () => {
        setBusyAction("UNBLOCK");
        try {
            const res = await fetch(`/api/bookings?id=${encodeURIComponent(booking.id)}`, {
                method: "DELETE",
            });
            if (res.ok) {
                toast.success(t("space.unblockSuccess") || "Interval deblocat.");
                await onRefresh();
            } else {
                toast.error("Nu s-a putut debloca intervalul.");
            }
        } finally {
            setBusyAction(null);
        }
    };

    const handleCustomerAction = async (action: "approve" | "reject") => {
        setBusyAction(action);
        try {
            const res = await fetch(`/api/renter/bookings/${booking.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            if (res.ok) {
                toast.success(
                    action === "approve" ? "Interval acceptat!" : "Rezervarea a fost actualizată."
                );
                await onRefresh();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Acțiunea a eșuat.");
            }
        } finally {
            setBusyAction(null);
        }
    };

    const handleSubmitPayment = async () => {
        const finalProof =
            proofReference.trim() ||
            (uploadedFileName
                ? `PAYPROOF-${uploadedFileName}`
                : `PAY-${Date.now().toString().slice(-6)}`);
        setBusyAction("PAY");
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
                toast.success(t("renter.proofSubmittedToast") || "Plata a fost confirmată!");
                setPayModalOpen(false);
                await onRefresh();
            } else {
                const err = await res.json().catch(() => ({}));
                toast.error(err.error || "Eroare la confirmarea plății.");
            }
        } finally {
            setBusyAction(null);
        }
    };

    return (
        <div className="space-y-4 w-full min-w-0 overflow-x-hidden">
            {/* 1. Listing Pill + Status Badge */}
            <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#1E293B] text-xs font-bold max-w-full">
                    {isService ? (
                        <Sparkles className="w-3.5 h-3.5 text-fuchsia-600 shrink-0" />
                    ) : (
                        <Building2 className="w-3.5 h-3.5 text-[#0F5C66] shrink-0" />
                    )}
                    <span className="truncate">
                        {isService ? copy.serviceTag : copy.spaceTag} • {item.title}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${visual.pillClass}`}
                    >
                        {statusLabel}
                    </span>

                    {!isOwnerBlock && !isService && booking.cancellationPolicy && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700 border border-gray-200">
                            <span>
                                {booking.cancellationPolicy === "NON_REFUNDABLE"
                                    ? "🔴"
                                    : booking.cancellationPolicy === "MODERATE"
                                    ? "🟡"
                                    : "🟢"}
                            </span>
                            <span>
                                {booking.cancellationPolicy === "NON_REFUNDABLE"
                                    ? copy.policyNonRef
                                    : booking.cancellationPolicy === "MODERATE"
                                    ? copy.policyMod
                                    : copy.policyFlex}
                            </span>
                        </span>
                    )}
                </div>
            </div>

            {/* 2. Person Row (Clean Initials + Name + Guests) */}
            {!isOwnerBlock && (
                <div className="flex items-center gap-3 py-2 border-y border-gray-100">
                    <div className="w-9 h-9 rounded-full bg-[#E2E8F0] text-[#334155] font-black text-xs flex items-center justify-center shrink-0">
                        {getInitials(personName)}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-[#111827] truncate">{personName}</p>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                            <span>
                                {mode === "owner" ? copy.confirmedClient : copy.hostLabel}
                            </span>
                            {!isService && Number(booking.guestCount) > 0 && (
                                <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                                    • <Users className="w-3 h-3" /> {booking.guestCount} {copy.guests}
                                </span>
                            )}
                        </div>
                        {isAdmin && mode === "owner" && booking.renter?.email && (
                            <p className="text-[11px] font-mono text-blue-700 truncate mt-0.5">
                                {booking.renter.email}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* 3. Date, City Local Time & Address */}
            <div className="space-y-1.5">
                <div className="flex items-start gap-2.5 text-sm text-[#111827]">
                    <Clock className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                        <p className="font-bold leading-snug">{dateLine}</p>
                        <p className="text-xs text-gray-500">
                            ({copy.localTimePrefix} {cityLabel})
                        </p>
                    </div>
                </div>

                {booking.space?.address && (
                    <div className="flex items-start gap-2.5 text-xs text-gray-600">
                        <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                        <p className="leading-snug break-words">
                            {booking.space.address}
                            {booking.space.city ? `, ${booking.space.city}` : ""}
                        </p>
                    </div>
                )}

                {isOwnerProposed && booking.proposedStartTime && booking.proposedEndTime && (
                    <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5 text-xs text-blue-900">
                        <p className="font-extrabold">{copy.proposedInterval}:</p>
                        <p className="font-semibold mt-0.5">
                            {new Intl.DateTimeFormat(localeTag, {
                                timeZone,
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: false,
                            }).format(new Date(booking.proposedStartTime))}{" "}
                            –{" "}
                            {new Intl.DateTimeFormat(localeTag, {
                                timeZone,
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: false,
                            }).format(new Date(booking.proposedEndTime))}
                        </p>
                    </div>
                )}
            </div>

            {/* 4. Clean Price & Payment Summary Box (Exact Print Screen 2 Style) */}
            {!isOwnerBlock && (
                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-gray-600">
                            {mode === "owner" && !isService ? copy.ownerNet : copy.totalPrice}
                        </span>
                        <span className="text-base font-black text-[#111827]">
                            {Math.round(displayAmount).toLocaleString()} RON
                        </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-200/80">
                        <span className="text-gray-500 font-medium">
                            {hasProof
                                ? `${copy.paidStatus} • ${formatPaymentMethodLabel(
                                      booking.paymentId,
                                      language
                                  )}`
                                : isApprovedUnpaidSpace
                                ? copy.unpaidStatus
                                : statusLabel}
                        </span>
                        {hasProof && (
                            <span className="font-extrabold text-emerald-700">✓ {copy.paidStatus}</span>
                        )}
                    </div>

                    {mode === "customer" &&
                        !isService &&
                        hasProof &&
                        (booking.space?.accessCode || booking.accessCode) && (
                            <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-200/80">
                                <span className="inline-flex items-center gap-1 text-gray-600 font-semibold">
                                    <KeyRound className="w-3.5 h-3.5 text-[#0F5C66]" />
                                    {copy.accessCode}:
                                </span>
                                <span className="font-mono font-black text-[#0F5C66] bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                                    {booking.space?.accessCode || booking.accessCode}
                                </span>
                            </div>
                        )}
                </div>
            )}

            {/* 5. Clean Full-Width Stacked Action Buttons (Zero Overflow) */}
            <div className="space-y-2 pt-1">
                {/* OWNER BLOCK ACTIONS */}
                {isOwnerBlock && mode === "owner" && !isAdmin && (
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={busyAction === "UNBLOCK"}
                        onClick={handleUnblock}
                        className="w-full h-10 text-xs font-extrabold rounded-xl"
                    >
                        {busyAction === "UNBLOCK" ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            copy.unblock
                        )}
                    </Button>
                )}

                {/* OWNER PENDING APPROVAL ACTIONS */}
                {mode === "owner" && !isOwnerBlock && (isPending || isOwnerProposed) && canApproveOwnerActions && (
                    <>
                        <Button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleOwnerAction("APPROVE")}
                            className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold rounded-xl gap-1.5"
                        >
                            <Check className="w-4 h-4" />
                            {copy.approve}
                        </Button>

                        <Button
                            type="button"
                            variant="outline"
                            disabled={busyAction !== null}
                            onClick={() => {
                                if (!showSuggestBox) {
                                    setProposedStart(
                                        toDateTimeLocalValue(
                                            booking.proposedStartTime || booking.startTime,
                                            booking.space
                                        )
                                    );
                                    setProposedEnd(
                                        toDateTimeLocalValue(
                                            booking.proposedEndTime || booking.endTime,
                                            booking.space
                                        )
                                    );
                                }
                                setShowSuggestBox((v) => !v);
                            }}
                            className="w-full h-10 border-blue-200 text-blue-800 hover:bg-blue-50 text-xs font-bold rounded-xl gap-1.5"
                        >
                            <CalendarClock className="w-4 h-4" />
                            {copy.suggestTime}
                        </Button>

                        {showSuggestBox && (
                            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-700 block mb-0.5">
                                        {t("space.start")}
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={proposedStart}
                                        onChange={(e) => setProposedStart(e.target.value)}
                                        className="w-full h-8 px-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-700 block mb-0.5">
                                        {t("space.end")}
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={proposedEnd}
                                        onChange={(e) => setProposedEnd(e.target.value)}
                                        className="w-full h-8 px-2 rounded-lg border border-gray-300 bg-white text-xs font-semibold"
                                    />
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={busyAction === "SUGGEST"}
                                    onClick={handleSendProposal}
                                    className="w-full h-8 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg"
                                >
                                    {copy.suggestTime}
                                </Button>
                            </div>
                        )}

                        <Button
                            type="button"
                            variant="outline"
                            disabled={busyAction !== null}
                            onClick={() => handleOwnerAction("REJECT")}
                            className="w-full h-10 border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold rounded-xl gap-1.5"
                        >
                            <X className="w-4 h-4" />
                            {copy.reject}
                        </Button>
                    </>
                )}

                {/* CUSTOMER OWNER-PROPOSED ACTIONS */}
                {mode === "customer" && isOwnerProposed && !item.isPast && (
                    <>
                        <Button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => handleCustomerAction("approve")}
                            className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold rounded-xl gap-1.5"
                        >
                            <Check className="w-4 h-4" />
                            {copy.acceptProposal}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busyAction !== null}
                            onClick={() => handleCustomerAction("reject")}
                            className="w-full h-10 border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold rounded-xl gap-1.5"
                        >
                            <X className="w-4 h-4" />
                            {copy.declineProposal}
                        </Button>
                    </>
                )}

                {/* CUSTOMER APPROVED UNPAID -> CLEAN PAYMENT MODAL */}
                {mode === "customer" && isApprovedUnpaidSpace && !item.isPast && !isAdmin && (
                    <Button
                        type="button"
                        onClick={() => setPayModalOpen(true)}
                        className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold rounded-xl gap-1.5 shadow-xs"
                    >
                        <CreditCard className="w-4 h-4" />
                        {copy.payNow}
                    </Button>
                )}

                {/* CHAT BUTTON (Both Owner & Customer when eligible) */}
                {chatEligible && (
                    <Link href={`/messages?bookingId=${encodeURIComponent(booking.id)}`} className="block w-full">
                        <Button
                            type="button"
                            className="w-full h-10 bg-[#0F5C66] hover:bg-[#0B464E] text-white text-xs font-extrabold rounded-xl gap-1.5"
                        >
                            <MessageSquare className="w-4 h-4" />
                            {copy.openChat}
                        </Button>
                    </Link>
                )}

                {/* CONTRACT BUTTON (Confirmed spaces) */}
                {!isOwnerBlock && !isService && isPaidOrConfirmedService && (
                    <a
                        href={`/api/bookings/contract-preview?bookingId=${encodeURIComponent(booking.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full h-10 border-gray-300 text-gray-800 hover:bg-gray-50 text-xs font-bold rounded-xl gap-1.5"
                        >
                            <FileText className="w-4 h-4" />
                            {copy.contract}
                        </Button>
                    </a>
                )}

                {/* CUSTOMER LEAVE REVIEW */}
                {mode === "customer" && isPaidOrConfirmedService && !isAdmin && (
                    <Link href={`/bookings/${encodeURIComponent(booking.id)}/review`} className="block w-full">
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full h-10 border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-bold rounded-xl gap-1.5"
                        >
                            <Star className="w-4 h-4" />
                            {copy.leaveReview}
                        </Button>
                    </Link>
                )}

                {/* CANCEL BUTTON (Upcoming confirmed bookings) */}
                {!isOwnerBlock && !isRejected && !isPending && !isOwnerProposed && !item.isPast && !isAdmin && (
                    <>
                        {mode === "owner" ? (
                            !showCancelBox ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setShowCancelBox(true)}
                                    className="w-full h-10 border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold rounded-xl gap-1.5"
                                >
                                    <X className="w-4 h-4" />
                                    {copy.cancelBooking}
                                </Button>
                            ) : (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2">
                                    <textarea
                                        rows={2}
                                        value={cancelReason}
                                        onChange={(e) => setCancelReason(e.target.value)}
                                        placeholder={copy.cancelReasonPlaceholder}
                                        className="w-full rounded-lg border border-red-200 bg-white p-2 text-xs text-gray-800"
                                    />
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setShowCancelBox(false)}
                                            className="flex-1 h-8 text-xs font-bold"
                                        >
                                            {copy.back}
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="destructive"
                                            disabled={busyAction === "OWNER_CANCEL"}
                                            onClick={handleOwnerCancel}
                                            className="flex-1 h-8 text-xs font-bold"
                                        >
                                            {copy.confirmCancel}
                                        </Button>
                                    </div>
                                </div>
                            )
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                disabled={busyAction === "reject"}
                                onClick={() => handleCustomerAction("reject")}
                                className="w-full h-10 border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold rounded-xl gap-1.5"
                            >
                                <X className="w-4 h-4" />
                                {copy.cancelBooking}
                            </Button>
                        )}
                    </>
                )}
            </div>

            {/* Clean Centered Customer Payment Modal (Zero Squeezing in Sidebar) */}
            <Dialog open={payModalOpen} onOpenChange={setPayModalOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-black text-[#111827]">
                            {copy.payModalTitle}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500">
                            {item.title} • {Math.round(displayAmount).toLocaleString()} RON — {copy.payModalDesc}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 pt-2">
                        <div className="grid grid-cols-3 gap-2">
                            {(
                                [
                                    { id: "CARD_STRIPE", label: copy.payCard },
                                    { id: "BANK_TRANSFER", label: copy.payBank },
                                    { id: "INVOICE", label: copy.payInvoice },
                                ] as const
                            ).map((m) => (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => setPaymentMethod(m.id)}
                                    className={`px-2.5 py-2.5 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                                        paymentMethod === m.id
                                            ? "bg-[#0F5C66] text-white border-[#0F5C66] shadow-xs"
                                            : "bg-white text-gray-700 border-gray-200 hover:border-gray-300"
                                    }`}
                                >
                                    {m.label}
                                </button>
                            ))}
                        </div>

                        <input
                            type="text"
                            value={proofReference}
                            onChange={(e) => setProofReference(e.target.value)}
                            placeholder={copy.proofPlaceholder}
                            className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs font-semibold"
                        />

                        <label className="flex items-center justify-center gap-2 w-full h-10 px-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span className="truncate">
                                {uploadedFileName || copy.uploadProof}
                            </span>
                            <input
                                type="file"
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) {
                                        setUploadedFileName(f.name);
                                        if (!proofReference.trim()) {
                                            setProofReference(`PAYPROOF-${f.name}`);
                                        }
                                    }
                                }}
                            />
                        </label>

                        <Button
                            type="button"
                            disabled={busyAction === "PAY"}
                            onClick={handleSubmitPayment}
                            className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-extrabold rounded-xl"
                        >
                            {busyAction === "PAY" ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                `${copy.submitPay} (${Math.round(displayAmount).toLocaleString()} RON)`
                            )}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
