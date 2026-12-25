"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import {
    Clock,
    MapPin,
    Users,
    Ruler,
    Sparkles,
    Shield,
    ChevronLeft,
    ChevronRight,
    Wifi,
    ArrowLeft,
    Pencil,
    Ban,
    Trash2,
    Loader2,
    AlertTriangle,
    CheckCircle2,
    Star,
    Zap,
} from "lucide-react";
import Link from "next/link";
import { expandBookingDateKeys, formatPrice } from "@/lib/utils";
import { getActiveSpaceOccupancy } from "@/lib/space-occupancy";
import MapComponent from "@/components/ui/map-component";
import { OptimizedListingImage } from "@/components/ui/optimized-listing-image";
import { useLanguage } from "@/lib/i18n/language-context";
import { parseSpaceAmenitiesForDisplay } from "@/lib/amenities-utils";
import {
    computeSpaceRatingSummary,
    countConfirmedReservations,
    MIN_CONFIRMED_RESERVATIONS_FOR_VERIFIED,
    SpaceRatingSummary,
    usesStrictVerifiedAndReviewsRule,
} from "@/lib/review-utils";
import {
    SpaceReviewsSection,
    type InitialSpaceReviewData,
} from "@/components/reviews/space-reviews-section";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import { getSpaceTimeZoneIfEnabled, wallClockToUtcDate } from "@/lib/booking-time";
import { formatPrepDuration } from "@/components/owner/prep-time-watch-picker";
import type { SerializedSpaceDetailed } from "@/lib/space-detail-data";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    getSpaceAvailablePolicies,
    PricingPolicyType,
    PRICING_POLICIES,
} from "@/lib/constants/pricing-policies";

const SpaceForm = dynamic(
    () => import("@/components/owner/space-form").then((mod) => mod.SpaceForm),
    {
        ssr: false,
        loading: () => (
            <div className="p-8 text-center text-sm font-medium text-gray-500">
                Loading editor...
            </div>
        ),
    }
);

export type SpaceDetailed = SerializedSpaceDetailed;

interface BookingSlot {
    date: Date;
    isFullDay: boolean;
    startTime: string; // "HH:mm"
    endTime: string;   // "HH:mm"
}

function toLocalDateKey(d: Date): string {
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
    ].join("-");
}

function formatUtcDateDisplay(isoOrDate: string | Date): string {
    const d = new Date(isoOrDate);
    return [
        String(d.getUTCDate()).padStart(2, "0"),
        String(d.getUTCMonth() + 1).padStart(2, "0"),
        d.getUTCFullYear(),
    ].join(".");
}

function formatBlockPeriodItem(b: any): string {
    const keys = expandBookingDateKeys(b);
    if (keys.length === 0) return formatUtcDateDisplay(b.startTime);
    if (keys.length === 1) {
        const [y, m, d] = keys[0].split("-");
        return `${d}.${m}.${y}`;
    }
    const [sy, sm, sd] = keys[0].split("-");
    const [ey, em, ed] = keys[keys.length - 1].split("-");
    return `${sd}.${sm}.${sy} - ${ed}.${em}.${ey}`;
}

export function SpaceDetailClient({
    initialSpace,
    initialReviewData,
}: {
    initialSpace: SpaceDetailed | null;
    initialReviewData: InitialSpaceReviewData | null;
}) {
    const { t, language, translateAmenity, translateCategory } = useLanguage();
    const params = useParams();
    const rawId = params?.id;
    const id = initialSpace?.id || (typeof rawId === "string" ? rawId : Array.isArray(rawId) ? rawId[0] : "");
    const router = useRouter();
    const { data: session, status } = useSession();

    const [space, setSpace] = useState<SpaceDetailed | null>(initialSpace);
    const [isEditing, setIsEditing] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
    const [bookedDateKeys, setBookedDateKeys] = useState<string[]>([]);
    const [bookedDates, setBookedDates] = useState<Date[]>([]);
    const [existingBookings, setExistingBookings] = useState<any[]>(
        Array.isArray(initialSpace?.bookings) ? initialSpace.bookings : []
    );
    const [selectedDates, setSelectedDates] = useState<Date[]>([]);
    const [slots, setSlots] = useState<Record<string, BookingSlot>>({});

    const [loading, setLoading] = useState(false);
    const [bookingLoading, setBookingLoading] = useState(false);
    const [unblockingId, setUnblockingId] = useState<string | null>(null);
    const [guestCount, setGuestCount] = useState<string>("");

    // 3 Pricing Options & Cancellation Policies
    const [selectedPolicy, setSelectedPolicy] = useState<PricingPolicyType>(() => {
        if (initialSpace && !initialSpace.isService) {
            const avail = getSpaceAvailablePolicies(initialSpace);
            if (avail.length > 0) return avail[0].id;
        }
        return "FLEXIBLE";
    });
    const [policyModalOpen, setPolicyModalOpen] = useState(false);
    const [inspectPolicyId, setInspectPolicyId] = useState<PricingPolicyType>("FLEXIBLE");
    const [ratingSummary, setRatingSummary] = useState<SpaceRatingSummary | null>(() => {
        if (!initialSpace) return null;
        return (
            initialSpace.ratingSummary ||
            initialReviewData?.summary ||
            computeSpaceRatingSummary(initialSpace.id, [], { createdAt: initialSpace.createdAt })
        );
    });

    const spaceTimeZone = space ? getSpaceTimeZoneIfEnabled(space) : null;
    const prepBufferMinutes =
        (space as any)?.bookingMode === "INSTANT_BOOK"
            ? Math.min(720, Math.max(0, Number((space as any)?.prepBufferMinutes) || 0))
            : 0;
    const prepBufferMs = prepBufferMinutes * 60 * 1000;

    const toSlotUtcDate = (dateKey: string, hhmm: string, tzOverride?: string | null): Date => {
        const tz = tzOverride !== undefined ? tzOverride : spaceTimeZone;
        if (tz) {
            return wallClockToUtcDate(dateKey, hhmm, tz);
        }
        const [y, m, d] = dateKey.split("-").map(Number);
        const [hh, mm] = hhmm.split(":").map(Number);
        return new Date(Date.UTC(y, m - 1, d, hh, mm, 0, 0));
    };

    const getIntervalConflict = (
        dateKey: string,
        startHhmm: string,
        endHhmm: string,
        bookingsList: any[] = existingBookings,
        bufferMsOverride?: number,
        tzOverride?: string | null
    ): "booked" | "prep" | null => {
        const effectiveBufferMs = bufferMsOverride !== undefined ? bufferMsOverride : prepBufferMs;
        const candStart = toSlotUtcDate(dateKey, startHhmm, tzOverride).getTime();
        const candEnd = toSlotUtcDate(dateKey, endHhmm, tzOverride).getTime();
        let hasPrepConflict = false;

        for (const b of bookingsList) {
            if (b.accessCode === "OWNER_BLOCK") {
                if (expandBookingDateKeys(b).includes(dateKey)) {
                    return "booked";
                }
                continue;
            }
            const bStart = new Date(b.startTime).getTime();
            const bEnd = new Date(b.endTime).getTime();
            if (!Number.isFinite(bStart) || !Number.isFinite(bEnd)) continue;

            if (candStart < bEnd && candEnd > bStart) {
                return "booked";
            }
            if (effectiveBufferMs > 0) {
                if (candStart < bEnd + effectiveBufferMs && candEnd + effectiveBufferMs > bStart) {
                    hasPrepConflict = true;
                }
            }
        }
        return hasPrepConflict ? "prep" : null;
    };

    const applyBookingsToCalendar = (bData: any[], spaceOverride?: SpaceDetailed | null) => {
        setExistingBookings(bData);

        const targetSpace = spaceOverride !== undefined ? spaceOverride : space;
        const targetTz = targetSpace ? getSpaceTimeZoneIfEnabled(targetSpace) : null;
        const targetPrepMins =
            (targetSpace as any)?.bookingMode === "INSTANT_BOOK"
                ? Math.min(720, Math.max(0, Number((targetSpace as any)?.prepBufferMinutes) || 0))
                : 0;
        const targetPrepMs = targetPrepMins * 60 * 1000;

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const keysSet = new Set<string>();
        const dateObjs: Date[] = [];
        const candidateKeysToCheck = new Set<string>();

        const addDateKey = (key: string) => {
            if (!keysSet.has(key)) {
                keysSet.add(key);
                const [y, m, day] = key.split("-").map(Number);
                dateObjs.push(new Date(y, m - 1, day));
            }
        };

        bData.forEach((b: any) => {
            if (b.endTime && new Date(b.endTime) < todayStart) return;
            const rangeKeys = expandBookingDateKeys(b);
            // Mark active and future full-day bookings and owner blocks as unavailable on the calendar
            if (b.accessCode === "OWNER_BLOCK" || !b.isHourly) {
                rangeKeys.forEach(addDateKey);
            } else if (targetPrepMs > 0) {
                rangeKeys.forEach((k) => {
                    candidateKeysToCheck.add(k);
                    const [y, m, d] = k.split("-").map(Number);
                    const prev = new Date(y, m - 1, d - 1);
                    const next = new Date(y, m - 1, d + 1);
                    candidateKeysToCheck.add(toLocalDateKey(prev));
                    candidateKeysToCheck.add(toLocalDateKey(next));
                });
            }
        });

        // For Instant Booking spaces with a preparation buffer, gray out any date that has zero bookable 1-hour slots left
        if (targetPrepMs > 0 && candidateKeysToCheck.size > 0) {
            candidateKeysToCheck.forEach((key) => {
                if (keysSet.has(key)) return;
                let hasAnyAvailableHour = false;
                for (let h = 8; h <= 21; h++) {
                    const startStr = `${String(h).padStart(2, "0")}:00`;
                    const endStr = `${String(h + 1).padStart(2, "0")}:00`;
                    if (getIntervalConflict(key, startStr, endStr, bData, targetPrepMs, targetTz) === null) {
                        hasAnyAvailableHour = true;
                        break;
                    }
                }
                if (!hasAnyAvailableHour) {
                    addDateKey(key);
                }
            });
        }

        setBookedDateKeys(Array.from(keysSet));
        setBookedDates(dateObjs);
    };

    useEffect(() => {
        applyBookingsToCalendar(
            Array.isArray(initialSpace?.bookings) ? initialSpace.bookings : [],
            initialSpace ?? null
        );
        if (!id) return;
        try {
            const savedStateRaw = sessionStorage.getItem(`pendingBookingState_${id}`);
            if (savedStateRaw) {
                const parsed = JSON.parse(savedStateRaw);
                if (Array.isArray(parsed.selectedDates) && parsed.selectedDates.length > 0) {
                    const restoredDates = parsed.selectedDates.map((iso: string) => new Date(iso));
                    setSelectedDates(restoredDates);
                }
                if (parsed.slots && typeof parsed.slots === "object") {
                    const restoredSlots: Record<string, BookingSlot> = {};
                    Object.entries(parsed.slots).forEach(([k, v]: [string, any]) => {
                        restoredSlots[k] = {
                            ...v,
                            date: new Date(v.date),
                        };
                    });
                    setSlots(restoredSlots);
                }
                if (parsed.guestCount !== undefined && parsed.guestCount !== null) {
                    setGuestCount(String(parsed.guestCount));
                }
                sessionStorage.removeItem(`pendingBookingState_${id}`);
            }
        } catch {
            // ignore storage errors
        }
    }, [id, initialSpace]);

    const fetchSpace = async () => {
        if (!id) return;
        try {
            const res = await fetch(`/api/spaces/${id}`, { cache: "no-store" });
            if (!res.ok) throw new Error("Space not found");
            const data = await res.json();
            setSpace(data);
            setRatingSummary(
                data.ratingSummary ||
                    computeSpaceRatingSummary(data.id, data.reviews, {
                        createdAt: data.createdAt,
                        ownerId: data.ownerId,
                    })
            );
            const avail = getSpaceAvailablePolicies(data);
            if (avail.length > 0) {
                setSelectedPolicy((prev) => (avail.some((p) => p.id === prev) ? prev : avail[0].id));
            }
            applyBookingsToCalendar(Array.isArray(data.bookings) ? data.bookings : [], data);
        } catch {
            toast.error("Error loading space details");
        } finally {
            setLoading(false);
        }
    };

    const handleDateSelect = (dates: Date[] | undefined) => {
        const newDates = (dates || []).filter((d) => !bookedDateKeys.includes(toLocalDateKey(d)));
        setSelectedDates(newDates);

        const newSlots: Record<string, BookingSlot> = {};
        newDates.forEach((d) => {
            const key = toLocalDateKey(d);
            if (slots[key]) {
                newSlots[key] = slots[key];
            } else {
                // Pick the first available start hour (respecting existing bookings + Instant Booking prep buffer)
                let defaultStartHour = 9;
                if (getIntervalConflict(key, "09:00", "10:00") !== null) {
                    for (let h = 8; h <= 21; h++) {
                        const s = `${String(h).padStart(2, "0")}:00`;
                        const e = `${String(h + 1).padStart(2, "0")}:00`;
                        if (getIntervalConflict(key, s, e) === null) {
                            defaultStartHour = h;
                            break;
                        }
                    }
                }
                let defaultEndHour = Math.min(22, defaultStartHour + 4);
                for (let h = defaultStartHour + 1; h <= defaultEndHour; h++) {
                    const s = `${String(defaultStartHour).padStart(2, "0")}:00`;
                    const e = `${String(h).padStart(2, "0")}:00`;
                    if (getIntervalConflict(key, s, e) !== null) {
                        defaultEndHour = Math.max(defaultStartHour + 1, h - 1);
                        break;
                    }
                }
                newSlots[key] = {
                    date: d,
                    isFullDay: false,
                    startTime: `${String(defaultStartHour).padStart(2, "0")}:00`,
                    endTime: `${String(defaultEndHour).padStart(2, "0")}:00`,
                };
            }
        });
        setSlots(newSlots);
    };

    const updateSlot = (key: string, updates: Partial<BookingSlot>) => {
        setSlots((prev) => ({
            ...prev,
            [key]: { ...prev[key], ...updates },
        }));
    };

    const availablePolicies = space && !space.isService ? getSpaceAvailablePolicies(space) : [];
    const activePolicyObj = availablePolicies.find((p) => p.id === selectedPolicy) || availablePolicies[0];
    const activeHourlyRate = activePolicyObj ? activePolicyObj.hourlyRate : (space?.hourlyRate || 100);

    const calculateOwnerBasePrice = () => {
        if (!space) return 0;
        let total = 0;
        Object.values(slots).forEach((slot) => {
            if (slot.isFullDay) {
                total += Math.round(activeHourlyRate * 8);
            } else {
                const startHour = parseInt(slot.startTime.split(":")[0], 10);
                const endHour = parseInt(slot.endTime.split(":")[0], 10);
                const hours = Math.max(1, endHour - startHour);
                total += hours * activeHourlyRate;
            }
        });
        return Math.round(total * 100) / 100;
    };

    const calculateTotalPrice = () => {
        const ownerBase = calculateOwnerBasePrice();
        if (space?.isService) return ownerBase;
        return calculateSpaceCustomerPrice(ownerBase, false, space?.platformFeePercent);
    };

    const sessionUserId = (session?.user as any)?.id;
    const sessionEmail = session?.user?.email?.trim().toLowerCase();
    const sessionRole = (session?.user as any)?.role;
    // Strictly only the OWNER of this specific space can make changes / block dates (never ADMIN, never other owners)
    const isOwnerOfThisSpace =
        status === "authenticated" &&
        Boolean(session?.user) &&
        (sessionRole === "OWNER" || sessionRole === "SERVICE_OWNER") &&
        Boolean(
            (sessionUserId && space?.ownerId === sessionUserId) ||
            (sessionEmail && space?.owner?.email?.trim().toLowerCase() === sessionEmail)
        );
    const canEditSpace = isOwnerOfThisSpace;
    const isOwnerProfile = isOwnerOfThisSpace;
    const isAdmin = status === "authenticated" && sessionRole === "ADMIN";
    const canDeleteSpace = isAdmin || isOwnerOfThisSpace;

    const handleDeleteSpace = async () => {
        if (!space?.id) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/spaces/${space.id}`, { method: "DELETE" });
            const data = await res.json();
            if (res.ok) {
                toast.success(t("owner.listings.deletedSuccess") || "Spațiul a fost șters cu succes!");
                setIsDeleteModalOpen(false);
                if (isAdmin) {
                    router.push("/admin/dashboard");
                } else {
                    router.push("/owner/dashboard/listings");
                }
            } else {
                toast.error(data.message || "Eroare la ștergerea spațiului");
            }
        } catch {
            toast.error("Eroare la conexiunea cu serverul.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleOwnerBlockDates = async () => {
        if (!session) {
            toast.info(t("space.errSignIn"));
            router.push(`/login?callbackUrl=/spaces/${id}`);
            return;
        }

        if (selectedDates.length === 0) {
            toast.error(t("space.errSelectDate"));
            return;
        }

        // Client-side validation against existing bookings & Instant Booking preparation buffer
        for (const [key, slot] of Object.entries(slots)) {
            const conflict = getIntervalConflict(
                key,
                slot.isFullDay ? "00:00" : slot.startTime,
                slot.isFullDay ? "23:59" : slot.endTime
            );
            if (conflict === "prep") {
                toast.error(
                    (t("prepBuffer.customerNotice") ||
                        "Acest interval intră în timpul de pregătire necesar între rezervări ({time}). Te rugăm să alegi alt interval.").replace(
                        "{time}",
                        formatPrepDuration(prepBufferMinutes)
                    )
                );
                return;
            }
            if (conflict === "booked") {
                toast.error(t("space.booked") || "Intervalul selectat este deja rezervat.");
                return;
            }
        }

        setBookingLoading(true);
        try {
            const sortedDates = [...selectedDates].sort((a, b) => a.getTime() - b.getTime());
            const res = await fetch("/api/bookings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    spaceId: space?.id,
                    isOwnerBlock: true,
                    slots: sortedDates.map((d) => ({
                        date: toLocalDateKey(d),
                        isFullDay: true,
                        startTime: "00:00",
                        endTime: "23:59",
                    })),
                }),
            });

            if (res.ok) {
                toast.success(t("space.blockSuccess"));
                setSelectedDates([]);
                setSlots({});
                await fetchSpace();
            } else {
                const err = await res.json();
                toast.error(err.message || err.error || "Failed to block dates");
            }
        } catch {
            toast.error("An error occurred while blocking dates");
        } finally {
            setBookingLoading(false);
        }
    };

    const handleUnblockDate = async (bookingId: string) => {
        setUnblockingId(bookingId);
        try {
            const res = await fetch(`/api/bookings?id=${encodeURIComponent(bookingId)}`, {
                method: "DELETE",
            });
            if (res.ok) {
                toast.success(t("space.unblockSuccess"));
                await fetchSpace();
            } else {
                toast.error("Failed to unblock date");
            }
        } catch {
            toast.error("Failed to unblock date");
        } finally {
            setUnblockingId(null);
        }
    };

    const handleBook = async () => {
        if (!session) {
            const returnPath = `/spaces/${id}`;
            try {
                sessionStorage.setItem("postAuthRedirectUrl", returnPath);
                if (selectedDates.length > 0) {
                    sessionStorage.setItem(
                        `pendingBookingState_${id}`,
                        JSON.stringify({
                            selectedDates: selectedDates.map((d) => d.toISOString()),
                            slots,
                            guestCount,
                        })
                    );
                }
            } catch {
                // ignore storage errors
            }
            toast.info(t("space.errSignIn"));
            router.push(`/login?callbackUrl=${encodeURIComponent(returnPath)}`);
            return;
        }

        if (selectedDates.length === 0) {
            toast.error(t("space.errSelectDate"));
            return;
        }

        const isServiceSpace = Boolean(space?.isService);
        let parsedGuestCount: number | undefined = undefined;
        if (!isServiceSpace) {
            parsedGuestCount = Number(guestCount);
            if (!guestCount.trim() || !Number.isInteger(parsedGuestCount) || parsedGuestCount < 1) {
                toast.error(t("space.errGuestCountRequired") || "Te rugăm să introduci numărul de persoane (minim 1).");
                return;
            }
            if (space?.capacity && space.capacity > 0 && parsedGuestCount > space.capacity) {
                toast.error(`${t("space.errGuestCountExceeds") || "Numărul de persoane nu poate depăși capacitatea maximă"} (${space.capacity}).`);
                return;
            }
        }

        // Client-side validation against existing bookings & Instant Booking preparation buffer
        for (const [key, slot] of Object.entries(slots)) {
            const conflict = getIntervalConflict(
                key,
                slot.isFullDay ? "00:00" : slot.startTime,
                slot.isFullDay ? "23:59" : slot.endTime
            );
            if (conflict === "prep") {
                toast.error(
                    (t("prepBuffer.customerNotice") ||
                        "Acest interval intră în timpul de pregătire necesar între rezervări ({time}). Te rugăm să alegi alt interval.").replace(
                        "{time}",
                        formatPrepDuration(prepBufferMinutes)
                    )
                );
                return;
            }
            if (conflict === "booked") {
                toast.error(t("space.booked") || "Intervalul selectat este deja rezervat.");
                return;
            }
        }

        setBookingLoading(true);
        try {
            const sortedDates = [...selectedDates].sort((a, b) => a.getTime() - b.getTime());
            const firstDate = sortedDates[0];
            const lastDate = sortedDates[sortedDates.length - 1];

            const res = await fetch("/api/bookings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    spaceId: space?.id,
                    isOwnerBlock: false,
                    startTime: firstDate,
                    endTime: lastDate,
                    guestCount: parsedGuestCount,
                    pricingOption: space?.isService ? undefined : selectedPolicy,
                    totalPrice: calculateTotalPrice(),
                    slots: Object.values(slots).map((s) => ({
                        ...s,
                        date: toLocalDateKey(new Date(s.date)),
                    })),
                }),
            });

            if (res.ok) {
                const resData = await res.json().catch(() => ({}));
                if (resData?.instantConfirmed) {
                    toast.success(
                        t("bookingMode.instantSuccess") ||
                            "Rezervare Instant confirmată și plătită!"
                    );
                } else {
                    toast.success(t("space.bookingSuccess"));
                }
                router.push("/dashboard");
            } else {
                const err = await res.json();
                toast.error(err.message || err.error || "Failed to create booking");
            }
        } catch {
            toast.error("An error occurred during booking");
        } finally {
            setBookingLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-4 border-[var(--role-accent)] border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-sm font-semibold text-[#4B5563]">{t("space.loading")}</p>
                </div>
            </div>
        );
    }

    if (!space) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] p-6">
                <h2 className="text-2xl font-bold text-[#111827] mb-2">{t("space.notFound")}</h2>
                <p className="text-[#4B5563] mb-6">{t("space.notFoundDesc")}</p>
                <Link href="/explore">
                    <Button className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white rounded-xl role-transition">{t("space.backToExplore")}</Button>
                </Link>
            </div>
        );
    }

    const parsedAmenities = parseSpaceAmenitiesForDisplay(space.amenitiesList, {
        hasWifi: space.hasWifi,
        hasProjector: space.hasProjector,
        hasKitchen: space.hasKitchen,
        hasAC: space.hasAC,
        hasParking: space.hasParking,
    });
    const includedAmenities = parsedAmenities.included;
    const extraChargeAmenities = parsedAmenities.extraCharge;

    const totalPrice = calculateTotalPrice();
    const photos = space.photos || [];
    const activePhoto =
        photos[selectedPhotoIndex]?.url ||
        "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80";

    const occupancy = getActiveSpaceOccupancy(existingBookings);
    const upcomingOwnerBlocks = occupancy.upcomingOwnerBlocks;

    return (
        <div className="min-h-screen bg-[#F8FAFC] pb-24 sm:pb-20 overflow-x-clip">
            {/* Header breadcrumb */}
            <div className="bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
                    <Link
                        href={space.isService ? "/explore?type=servicii" : "/explore?type=spaces"}
                        className="inline-flex items-center gap-2 text-xs font-bold text-[#4B5563] hover:text-[var(--role-accent)] transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        {space.isService ? t("space.backToServices") : t("space.backToSpaces")}
                    </Link>
                    <div className="flex items-center gap-3">
                        {space.category && (
                            <span className="text-xs font-bold uppercase tracking-wider text-[var(--role-accent)] bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)] px-3 py-1 rounded-full">
                                {translateCategory(space.category)}
                            </span>
                        )}
                        {canEditSpace && (
                            <Button
                                size="sm"
                                onClick={() => setIsEditing((prev) => !prev)}
                                className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl shadow-sm role-transition"
                            >
                                <Pencil className="w-3.5 h-3.5 mr-1.5" />
                                {t("owner.listings.editSpace")}
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                {/* Space Title & Location */}
                <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-3 mb-2">
                            {(() => {
                                const confirmedReservations =
                                    typeof (space as any).confirmedBookingsCount === "number"
                                        ? (space as any).confirmedBookingsCount
                                        : countConfirmedReservations(existingBookings);
                                const isVerifiedListing =
                                    confirmedReservations >= MIN_CONFIRMED_RESERVATIONS_FOR_VERIFIED;
                                const verifiedBadgeLabel = space.isService
                                    ? t("space.verifiedService") || "Serviciu Verificat"
                                    : t("space.verifiedHost") || "Gazdă Verificată";

                                const statusBadge = isVerifiedListing ? (
                                    <span
                                        data-listing-status-badge="verified"
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full"
                                    >
                                        <Shield className="w-3.5 h-3.5 text-emerald-600" />
                                        {verifiedBadgeLabel}
                                    </span>
                                ) : (
                                    <span
                                        data-listing-status-badge="new"
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full"
                                    >
                                        <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                                        {t("space.newOnSiteBadge") || "Nou pe site"}
                                    </span>
                                );

                                if (space.isService) {
                                    return (
                                        <>
                                            <span className="text-xs font-black uppercase tracking-wider bg-[var(--role-accent)] text-white px-3.5 py-1 rounded-full shadow-sm flex items-center gap-1.5 role-transition">
                                                <Sparkles className="w-3.5 h-3.5" />
                                                {space.serviceCategory || space.category || t("service.badge") || "Serviciu Profesional"}
                                            </span>
                                            <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${
                                                space.active !== false
                                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                    : "bg-red-50 text-red-700 border border-red-200"
                                            }`}>
                                                {space.active !== false ? t("service.availabilityNow") || "Disponibil Acum" : t("service.availabilityUnavailable") || "Momentan Indisponibil"}
                                            </span>
                                            {statusBadge}
                                        </>
                                    );
                                }

                                return (
                                    <>
                                        {space.category && (
                                            <span className="text-xs font-bold uppercase tracking-wider bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] px-3 py-1 rounded-full">
                                                {translateCategory(space.category)}
                                            </span>
                                        )}
                                        {statusBadge}
                                    </>
                                );
                            })()}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 mb-2">
                            <h1 className="text-3xl sm:text-4xl font-black text-[#111827] tracking-tight">
                                {space.name}
                            </h1>
                            {(space as any).bookingMode === "INSTANT_BOOK" ? (
                                <span
                                    data-booking-mode="INSTANT_BOOK"
                                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-3 py-1 rounded-full shrink-0"
                                >
                                    <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                                    {t("bookingMode.badgeInstant") || "Rezervare Instant"}
                                </span>
                            ) : (
                                <span
                                    data-booking-mode="REQUEST_APPROVAL"
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full shrink-0"
                                >
                                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                                    {t("bookingMode.badgeRequest") || "Cu aprobare proprietar"}
                                </span>
                            )}
                        </div>

                        <div className="flex items-center text-sm text-[#4B5563] gap-1.5 flex-wrap">
                            <MapPin className="w-4 h-4 text-[var(--role-accent)] flex-shrink-0" />
                            <span>
                                {space.address}
                                {space.district ? `, ${space.district}` : ""}
                            </span>
                            <span>•</span>
                            <span className="font-semibold text-[#111827]">{space.city}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {canEditSpace && (
                            <Button
                                onClick={() => setIsEditing((prev) => !prev)}
                                className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-2xl px-6 h-11 shadow-md role-transition"
                            >
                                <Pencil className="w-4 h-4 mr-2" />
                                {t("owner.listings.editSpace")}
                            </Button>
                        )}
                        {canDeleteSpace && (
                            <Button
                                variant="outline"
                                onClick={() => setIsDeleteModalOpen(true)}
                                className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 font-bold rounded-2xl px-5 h-11 shadow-sm"
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                {t("owner.listings.deleteSpace") || "Șterge Spațiul"}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Inline Full Space Editor when Owner clicks "Make Changes / Edit Space" */}
                {canEditSpace && isEditing && (
                    <div className="mb-10 p-6 sm:p-8 bg-white rounded-3xl border-2 border-[var(--role-accent)] shadow-2xl animate-in fade-in duration-300">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b">
                            <div>
                                <h2 className="text-2xl font-black text-gray-900">{t("owner.form.editTitle")}</h2>
                                <p className="text-sm text-gray-500 mt-1">{t("owner.form.editSubtitle")}</p>
                            </div>
                            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                                {t("common.cancel")}
                            </Button>
                        </div>
                        <SpaceForm
                            initialData={space}
                            spaceId={space.id}
                            onSuccess={(updatedSpace) => {
                                if (updatedSpace) {
                                    setSpace(updatedSpace);
                                    setSelectedPhotoIndex(0);
                                } else {
                                    fetchSpace();
                                }
                                setIsEditing(false);
                            }}
                            onCancel={() => setIsEditing(false)}
                        />
                    </div>
                )}

                {/* Photo Gallery */}
                <div className="space-y-3 mb-10">
                    <div className="relative aspect-[16/9] md:aspect-[21/9] max-h-[500px] w-full bg-gray-900 rounded-3xl overflow-hidden shadow-xl">
                        <OptimizedListingImage
                            src={activePhoto}
                            alt={space.name}
                            priority
                            sizes="(max-width: 1280px) 100vw, 1200px"
                            className="object-cover"
                        />

                        {photos.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    aria-label="Previous photo"
                                    onClick={() =>
                                        setSelectedPhotoIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1))
                                    }
                                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur-md hover:bg-white text-gray-900 flex items-center justify-center shadow-lg transition-transform active:scale-95"
                                >
                                    <ChevronLeft className="w-5 h-5" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Next photo"
                                    onClick={() =>
                                        setSelectedPhotoIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0))
                                    }
                                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/80 backdrop-blur-md hover:bg-white text-gray-900 flex items-center justify-center shadow-lg transition-transform active:scale-95"
                                >
                                    <ChevronRight className="w-5 h-5" />
                                </button>
                                <div className="absolute bottom-4 right-4 bg-black/70 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full">
                                    {selectedPhotoIndex + 1} / {photos.length} {t("space.photos")}
                                </div>
                            </>
                        )}
                    </div>

                    {/* Thumbnails row */}
                    {photos.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                            {photos.map((p, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    aria-label={`View photo ${idx + 1}`}
                                    onClick={() => setSelectedPhotoIndex(idx)}
                                    className={`relative w-20 h-14 flex-shrink-0 rounded-xl overflow-hidden border-2 transition-all ${
                                        selectedPhotoIndex === idx
                                            ? "border-[var(--role-accent)] ring-2 ring-[var(--role-accent-border)] scale-105"
                                            : "border-transparent opacity-70 hover:opacity-100"
                                    }`}
                                >
                                    <OptimizedListingImage
                                        src={p.url}
                                        alt={`Photo ${idx + 1}`}
                                        sizes="80px"
                                        className="object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                    {/* Left Column (8 cols): Info, Details, Amenities, Location */}
                    <div className="lg:col-span-8 space-y-6 sm:space-y-8 min-w-0">
                        {/* Quick Stats Banner */}
                        {space.isService ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 p-3.5 sm:p-5 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm">
                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("service.priceDisplay") || "Tarif Serviciu"}</div>
                                        <div className="text-[12px] sm:text-sm font-black text-gray-900 leading-snug pr-1">
                                            {formatPrice(calculateSpaceCustomerPrice(space.hourlyRate, true))} / h
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("service.availableHours") || "Interval Orar"}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-gray-900 break-words leading-snug pr-1">
                                            {space.availableHours || "09:00 - 18:00"}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("service.availabilityLabel")}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-emerald-700 break-words leading-snug pr-1">
                                            {space.active !== false ? (t("service.availabilityNow") || "Disponibil Acum") : (t("service.availabilityUnavailable") || "Indisponibil")}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("service.locationLabel")}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-gray-900 truncate pr-1">
                                            {space.city}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 p-3.5 sm:p-5 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm">
                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("space.capacity")}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-gray-900 leading-snug pr-1">
                                            {space.capacity} {t("space.people")}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <Ruler className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("space.size")}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-gray-900 leading-snug pr-1">{space.size} m²</div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <Wifi className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("space.connectivity")}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-gray-900 break-words leading-snug pr-1">
                                            {space.hasWifi ? t("space.highSpeedWifi") : t("space.onRequest")}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[#F1F5F9] flex items-center justify-center text-[var(--role-accent)] shrink-0">
                                        <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] sm:text-xs text-gray-400 font-medium truncate">{t("space.rental")}</div>
                                        <div className="text-[12px] sm:text-sm font-bold text-gray-900 break-words leading-snug pr-1">{t("space.hourlyDaily")}</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Description */}
                        <div className="bg-white p-5 sm:p-8 rounded-3xl border border-[#E2E8F0] shadow-sm space-y-4 min-w-0 overflow-hidden">
                            <h3 className="text-xl font-bold text-[#111827] flex items-center gap-2">
                                {space.isService ? <Sparkles className="w-5 h-5 text-[var(--role-accent)]" /> : <Clock className="w-5 h-5 text-[var(--role-accent)]" />}
                                {space.isService ? (t("service.descriptionLabel") || "Descrierea Serviciului") : t("space.descriptionTitle")}
                            </h3>
                            <div className="text-[#4B5563] leading-relaxed text-sm sm:text-base whitespace-pre-line font-normal break-words [overflow-wrap:anywhere] max-w-full">
                                {space.description}
                            </div>
                        </div>

                        {/* Amenities */}
                        <div className="bg-white p-5 sm:p-8 rounded-3xl border border-[#E2E8F0] shadow-sm space-y-4 min-w-0 overflow-hidden">
                            <h3 className="text-xl font-bold text-[#111827] flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-[var(--role-accent)] shrink-0" />
                                <span className="break-words">{t("space.amenitiesTitle")}</span>
                            </h3>
                            <div className="flex flex-wrap gap-2.5">
                                {includedAmenities.map((a: string, i: number) => (
                                    <span
                                        key={`inc-${i}`}
                                        className="px-3.5 py-2 bg-[var(--role-accent-tint)] text-[var(--role-accent)] rounded-2xl text-xs font-semibold border border-[var(--role-accent-border)] max-w-full break-words"
                                    >
                                        ✓ {translateAmenity(a)}
                                    </span>
                                ))}
                                {extraChargeAmenities.map((a: string, i: number) => (
                                    <span
                                        key={`extra-${i}`}
                                        className="inline-flex flex-wrap items-center gap-2 px-3.5 py-2 bg-amber-50 text-amber-950 rounded-2xl text-xs font-semibold border border-amber-300 max-w-full break-words"
                                    >
                                        <span>+ {translateAmenity(a)}</span>
                                        <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-bold uppercase tracking-wide">
                                            {t("space.extraChargeBadge")}
                                        </span>
                                    </span>
                                ))}
                            </div>
                            {extraChargeAmenities.length > 0 && (
                                <p className="text-xs text-amber-800 bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2 font-medium">
                                    {t("space.extraChargeNote")}
                                </p>
                            )}
                        </div>

                        {/* Google Map & Location Section */}
                        <div className="bg-white p-5 sm:p-8 rounded-3xl border border-[#E2E8F0] shadow-sm space-y-4 min-w-0 overflow-hidden">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                                <h3 className="text-xl font-bold text-[#111827] flex items-center gap-2">
                                    <MapPin className="w-5 h-5 text-[var(--role-accent)] shrink-0" />
                                    <span>{t("space.locationTitle")}</span>
                                </h3>
                                <span className="text-xs text-gray-500 font-medium break-words">
                                    {space.address}
                                    {space.district ? `, ${space.district}` : ""}, {space.city}
                                </span>
                            </div>

                            <div className="h-80 w-full rounded-2xl overflow-hidden border border-gray-100 shadow-inner">
                                <MapComponent
                                    lat={space.latitude ?? undefined}
                                    lng={space.longitude ?? undefined}
                                    address={`${space.address}, ${space.city}`}
                                    zoom={15}
                                />
                            </div>
                        </div>

                        {/* Verified 5-Parameter Reviews Section (Single 1-Line Expandable Bar Under Map — Desktop & Mobile) */}
                        <SpaceReviewsSection
                            spaceId={space.id}
                            isService={Boolean(space.isService)}
                            createdAt={space.createdAt}
                            initialSummary={
                                ratingSummary ||
                                computeSpaceRatingSummary(space.id, [], { createdAt: space.createdAt })
                            }
                            initialReviewData={initialReviewData || undefined}
                            onSummaryChange={(next) => setRatingSummary(next)}
                            mobileCompact
                        />
                    </div>

                    {/* Right Column (4 cols): Owner Calendar Block Card OR Renter Booking Card */}
                    <div id="booking-panel" className="lg:col-span-4 scroll-mt-24 min-w-0">
                        <div className="p-4 sm:p-6 md:p-8 border rounded-3xl shadow-xl lg:sticky lg:top-28 bg-white border-gray-100 space-y-6 min-w-0 overflow-hidden">
                            <div>
                                <div className="flex justify-between items-baseline mb-1">
                                    <span className="text-3xl font-black text-gray-900">
                                        {formatPrice(calculateSpaceCustomerPrice(activeHourlyRate, Boolean(space.isService), space.platformFeePercent))}
                                    </span>
                                    <span className="text-sm text-gray-500 font-medium">{t("space.perHour")}</span>
                                </div>
                                <p className="text-xs text-gray-500">
                                    {t("space.or")}{" "}
                                    <span className="font-bold text-gray-700">
                                        {formatPrice(calculateSpaceCustomerPrice(Math.round(activeHourlyRate * 8), Boolean(space.isService), space.platformFeePercent))}
                                    </span>{" "}
                                    {t("space.perFullDay")}
                                </p>
                            </div>

                            {/* 3 Pricing Options & Cancellation Policies (Spaces only - Customer can choose one option) */}
                            {!space.isService && !isOwnerProfile && availablePolicies.length > 0 && (
                                <div className="space-y-2.5 p-3.5 rounded-2xl bg-gray-50/80 border border-gray-200">
                                    <div className="flex items-center justify-between">
                                        <label className="text-[11px] font-black uppercase tracking-wider text-gray-700">
                                            {t("policy.customer.choosePolicy")}
                                        </label>
                                        <span className="text-[10px] font-bold text-gray-400">
                                            {availablePolicies.length} {availablePolicies.length === 1 ? t("policy.optionSingular") : t("policy.optionPlural")}
                                        </span>
                                    </div>

                                    <div
                                        role="radiogroup"
                                        aria-label={t("policy.customer.choosePolicy")}
                                        className="space-y-2"
                                    >
                                        {availablePolicies.map((pol) => {
                                            const isSelected = selectedPolicy === pol.id;
                                            const custRate = calculateSpaceCustomerPrice(pol.hourlyRate, false, space.platformFeePercent);
                                            return (
                                                <div
                                                    key={pol.id}
                                                    role="radio"
                                                    aria-checked={isSelected}
                                                    tabIndex={0}
                                                    onClick={() => setSelectedPolicy(pol.id)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" || e.key === " ") {
                                                            e.preventDefault();
                                                            setSelectedPolicy(pol.id);
                                                        }
                                                    }}
                                                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--role-accent)] ${
                                                        isSelected
                                                            ? `${pol.definition.borderClass} ${pol.definition.bgClass} shadow-md scale-[1.01]`
                                                            : "border-gray-200 hover:border-gray-300 bg-white"
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span className="text-base shrink-0">{pol.definition.icon}</span>
                                                            <div className="min-w-0">
                                                                <div className="font-black text-xs text-gray-900 flex items-center gap-1.5 truncate">
                                                                    <span>{t(pol.definition.titleKey)}</span>
                                                                    {isSelected && (
                                                                        <span className="text-[10px] font-extrabold bg-[var(--role-accent)] text-white px-1.5 py-0.2 rounded-full">
                                                                            ✓
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[11px] text-gray-500 truncate">
                                                                    {t(pol.definition.bestForKey)}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="text-right shrink-0">
                                                            <div className="text-xs font-black text-gray-900">
                                                                {formatPrice(custRate)}
                                                            </div>
                                                            <div className="text-[10px] text-gray-500 font-medium">
                                                                /{t("space.perHour") || "oră"}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="mt-2 pt-1.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-1.5">
                                                        <span className="text-[10px] font-semibold text-gray-600 break-words min-w-0">
                                                            {pol.id === "FLEXIBLE"
                                                                ? t("policy.flexible.shortSummary")
                                                                : pol.id === "MODERATE"
                                                                ? t("policy.moderate.shortSummary")
                                                                : t("policy.nonRefundable.shortSummary")}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setInspectPolicyId(pol.id);
                                                                setPolicyModalOpen(true);
                                                            }}
                                                            className="text-[11px] font-bold text-[var(--role-accent)] hover:underline shrink-0"
                                                        >
                                                            {t("policy.customer.viewDetails") || "Vezi condiții"}
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {occupancy.isOccupiedNow && (
                                <div className="p-3 rounded-2xl bg-red-50 border border-red-200 space-y-1.5">
                                    <div className="flex items-center justify-between text-[11px] font-extrabold text-red-700 uppercase">
                                        <span className="flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                                            {t("card.occupied100")}
                                        </span>
                                        <span>
                                            {occupancy.isCurrentlyBlockedByOwner
                                                ? t("card.otherSources")
                                                : t("card.fullyBookedNow") || "COMPLET REZERVAT"}
                                        </span>
                                    </div>
                                    <div className="text-[11px] font-bold text-red-700 leading-snug break-words">
                                        {t("card.blockedDatesLabel")}{" "}
                                        {(occupancy.isCurrentlyBlockedByOwner
                                            ? occupancy.activeBlockedPeriods
                                            : occupancy.activeFullyBookedPeriods
                                        ).join(", ")}
                                    </div>
                                </div>
                            )}

                            <hr className="border-gray-100" />

                            {isOwnerProfile && (
                                <div className="p-3.5 rounded-2xl bg-[var(--role-accent-tint)]/55 border border-[var(--role-accent-border)] space-y-1">
                                    <div className="text-xs font-extrabold text-[#111827] uppercase tracking-wide flex items-center gap-1.5">
                                        <Ban className="w-4 h-4 text-[var(--role-accent)]" />
                                        {t("space.ownerBlockTitle")}
                                    </div>
                                    <p className="text-xs text-[#4B5563] leading-relaxed">
                                        {t("space.ownerBlockDesc")}
                                    </p>
                                </div>
                            )}

                            {!isOwnerProfile && !space.isService && (
                                <div className="space-y-2 p-3.5 rounded-2xl bg-[var(--role-accent-tint)]/45 border border-[var(--role-accent-border)]">
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="booking-guest-count"
                                            className="text-xs font-extrabold uppercase tracking-wider text-[#111827] flex items-center gap-1.5"
                                        >
                                            <Users className="w-4 h-4 text-[var(--role-accent)]" />
                                            <span>{t("space.numberOfPeopleLabel") || "Număr de persoane"}</span>
                                            <span className="text-red-500">*</span>
                                        </label>
                                        {space.capacity > 0 && (
                                            <span className="text-[11px] font-bold text-[var(--role-accent)] bg-white px-2 py-0.5 rounded-full border border-[var(--role-accent-border)]">
                                                {t("space.maxCapacityHint") || "Max."} {space.capacity} {t("explore.ppl")}
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        id="booking-guest-count"
                                        type="number"
                                        min={1}
                                        max={space.capacity > 0 ? space.capacity : 500}
                                        step={1}
                                        required
                                        value={guestCount}
                                        onChange={(e) => setGuestCount(e.target.value)}
                                        placeholder={t("space.numberOfPeoplePlaceholder") || "Introdu numărul de persoane..."}
                                        className="w-full h-10 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-[var(--role-accent)]"
                                    />
                                    {guestCount.trim() !== "" &&
                                        (Number(guestCount) < 1 ||
                                            !Number.isInteger(Number(guestCount)) ||
                                            (space.capacity > 0 && Number(guestCount) > space.capacity)) && (
                                            <p className="text-[11px] font-bold text-red-600">
                                                {space.capacity > 0 && Number(guestCount) > space.capacity
                                                    ? `${t("space.errGuestCountExceeds") || "Depășește capacitatea maximă"} (${space.capacity}).`
                                                    : (t("space.errGuestCountRequired") || "Minim 1 persoană.")}
                                            </p>
                                        )}
                                </div>
                            )}

                            <div className="space-y-3">
                                <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block">
                                    {t("space.selectDates")}
                                </label>
                                <div className="border rounded-2xl p-2 bg-gray-50/50 flex justify-center overflow-x-auto">
                                    <Calendar
                                        mode="multiple"
                                        selected={selectedDates}
                                        onSelect={handleDateSelect}
                                        modifiers={{ blocked: bookedDates }}
                                        modifiersClassNames={{
                                            blocked:
                                                "!bg-red-100 !text-red-700 !opacity-100 rounded-md [&_button]:!bg-red-600 [&_button]:!text-white [&_button]:!opacity-100 [&_button]:font-extrabold [&_button]:line-through [&_button]:cursor-not-allowed",
                                        }}
                                        disabled={(d) => {
                                            const todayMidnight = new Date();
                                            todayMidnight.setHours(0, 0, 0, 0);
                                            return d < todayMidnight || bookedDateKeys.includes(toLocalDateKey(d));
                                        }}
                                        className="scale-95"
                                    />
                                </div>
                            </div>

                            {isOwnerProfile ? (
                                /* OWNER CALENDAR BLOCK MODE */
                                <div className="space-y-4">
                                    {selectedDates.length > 0 && (
                                        <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200 space-y-1.5">
                                            <div className="text-[11px] font-bold text-gray-600 uppercase">
                                                {t("space.selectDates")} ({selectedDates.length}):
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {selectedDates.map((d) => (
                                                    <span
                                                        key={toLocalDateKey(d)}
                                                        className="px-2.5 py-1 rounded-lg bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] text-xs font-bold"
                                                    >
                                                        {format(d, "dd.MM.yyyy")}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <Button
                                        onClick={handleOwnerBlockDates}
                                        disabled={bookingLoading}
                                        className="w-full h-12 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-bold shadow-lg shadow-red-200 flex items-center justify-center gap-2"
                                    >
                                        <Ban className="w-4 h-4" />
                                        {bookingLoading ? t("space.blockingDates") : t("space.blockDatesBtn")}
                                    </Button>

                                    {upcomingOwnerBlocks.length > 0 && (
                                        <div className="pt-3 border-t border-gray-100 space-y-2">
                                            <div className="text-xs font-extrabold uppercase tracking-wider text-gray-600">
                                                {t("card.blockedDatesLabel")} ({upcomingOwnerBlocks.length})
                                            </div>
                                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                                {upcomingOwnerBlocks.map((b: any) => (
                                                    <div
                                                        key={b.id}
                                                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs"
                                                    >
                                                        <div>
                                                            <span className="font-extrabold text-red-800">
                                                                {formatBlockPeriodItem(b)}
                                                            </span>
                                                            <span className="block text-[10px] font-bold text-red-600">
                                                                {t("card.occupied100")} • {t("card.otherSources")}
                                                            </span>
                                                        </div>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={unblockingId === b.id}
                                                            onClick={() => handleUnblockDate(b.id)}
                                                            className="h-7 px-2.5 text-[11px] font-bold border-red-200 text-red-700 hover:bg-red-100 bg-white rounded-lg"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5 mr-1" />
                                                            {t("space.unblockBtn")}
                                                        </Button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                /* RENTER BOOKING MODE */
                                <>
                                    {Object.keys(slots).length > 0 && (
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block">
                                                {t("space.configureHours")}
                                            </label>
                                            <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                                                {Object.entries(slots).map(([key, slot]) => (
                                                    <div
                                                        key={key}
                                                        className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-2"
                                                    >
                                                        <div className="flex justify-between items-center text-xs font-bold text-gray-800">
                                                            <span className="capitalize">
                                                                {new Intl.DateTimeFormat(
                                                                    language === "ro"
                                                                        ? "ro-RO"
                                                                        : language === "hu"
                                                                        ? "hu-HU"
                                                                        : language === "de"
                                                                        ? "de-DE"
                                                                        : "en-US",
                                                                    { weekday: "long", month: "long", day: "numeric" }
                                                                ).format(slot.date)}
                                                            </span>
                                                            <label className="flex items-center gap-1.5 cursor-pointer font-normal text-gray-600">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={slot.isFullDay}
                                                                    onChange={(e) =>
                                                                        updateSlot(key, { isFullDay: e.target.checked })
                                                                    }
                                                                    className="rounded text-[var(--role-accent)] accent-[var(--role-accent)]"
                                                                />
                                                                {t("space.fullDay")}
                                                            </label>
                                                        </div>

                                                        {!slot.isFullDay && (
                                                            <div className="flex items-center gap-2 pt-1 border-t border-gray-200">
                                                                <div className="flex-1">
                                                                    <span className="text-[10px] text-gray-400 block font-semibold">
                                                                        {t("space.start")}
                                                                    </span>
                                                                    <select
                                                                        value={slot.startTime}
                                                                        onChange={(e) => {
                                                                            const nextStart = e.target.value;
                                                                            const nextStartHour = parseInt(nextStart.split(":")[0], 10);
                                                                            const currEndHour = parseInt(slot.endTime.split(":")[0], 10);
                                                                            const updates: Partial<BookingSlot> = {
                                                                                startTime: nextStart,
                                                                            };
                                                                            if (currEndHour <= nextStartHour) {
                                                                                updates.endTime = `${String(Math.min(22, nextStartHour + 1)).padStart(2, "0")}:00`;
                                                                            }
                                                                            updateSlot(key, updates);
                                                                        }}
                                                                        className="w-full text-xs font-semibold bg-white p-1 rounded border border-gray-200"
                                                                    >
                                                                        {Array.from({ length: 14 }).map((_, i) => {
                                                                            const hourNum = 8 + i;
                                                                            const h =
                                                                                hourNum.toString().padStart(2, "0") +
                                                                                ":00";
                                                                            const nextH =
                                                                                (hourNum + 1)
                                                                                    .toString()
                                                                                    .padStart(2, "0") + ":00";
                                                                            const conflict = getIntervalConflict(
                                                                                key,
                                                                                h,
                                                                                nextH
                                                                            );
                                                                            const isDisabled = conflict !== null;
                                                                            const labelSuffix =
                                                                                conflict === "booked"
                                                                                    ? t("space.booked")
                                                                                    : conflict === "prep"
                                                                                    ? t("prepBuffer.slotBlockedLabel") ||
                                                                                      "(Pregătire)"
                                                                                    : "";
                                                                            return (
                                                                                <option
                                                                                    key={h}
                                                                                    value={h}
                                                                                    disabled={isDisabled}
                                                                                >
                                                                                    {h} {labelSuffix}
                                                                                </option>
                                                                            );
                                                                        })}
                                                                    </select>
                                                                </div>
                                                                <div className="flex-1">
                                                                    <span className="text-[10px] text-gray-400 block font-semibold">
                                                                        {t("space.end")}
                                                                    </span>
                                                                    <select
                                                                        value={slot.endTime}
                                                                        onChange={(e) =>
                                                                            updateSlot(key, { endTime: e.target.value })
                                                                        }
                                                                        className="w-full text-xs font-semibold bg-white p-1 rounded border border-gray-200"
                                                                    >
                                                                        {Array.from({ length: 14 }).map((_, i) => {
                                                                            const hourNum = 9 + i;
                                                                            const h =
                                                                                hourNum.toString().padStart(2, "0") +
                                                                                ":00";
                                                                            const slotStartHour = parseInt(
                                                                                slot.startTime.split(":")[0],
                                                                                10
                                                                            );
                                                                            const isBeforeStart = hourNum <= slotStartHour;
                                                                            const conflict = isBeforeStart
                                                                                ? null
                                                                                : getIntervalConflict(
                                                                                      key,
                                                                                      slot.startTime,
                                                                                      h
                                                                                  );
                                                                            const isDisabled =
                                                                                isBeforeStart || conflict !== null;
                                                                            const labelSuffix =
                                                                                conflict === "booked"
                                                                                    ? t("space.booked")
                                                                                    : conflict === "prep"
                                                                                    ? t("prepBuffer.slotBlockedLabel") ||
                                                                                      "(Pregătire)"
                                                                                    : "";
                                                                            return (
                                                                                <option
                                                                                    key={h}
                                                                                    value={h}
                                                                                    disabled={isDisabled}
                                                                                >
                                                                                    {h} {labelSuffix}
                                                                                </option>
                                                                            );
                                                                        })}
                                                                    </select>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {Object.keys(slots).length > 0 && (
                                        <div className="pt-2 border-t border-gray-100">
                                            <div className="flex justify-between items-center text-lg font-black text-[#111827]">
                                                <span>{t("space.estimatedTotal")}</span>
                                                <span className="text-[var(--role-accent)]">{formatPrice(totalPrice)}</span>
                                            </div>
                                        </div>
                                    )}

                                    {session && (() => {
                                        const missingGuests =
                                            !space.isService && (!guestCount.trim() || Number(guestCount) < 1);
                                        const missingDate = selectedDates.length === 0;
                                        if (!missingGuests && !missingDate) return null;
                                        const steps: string[] = [];
                                        if (missingGuests) steps.push(t("space.stepGuests"));
                                        if (missingDate) steps.push(t("space.stepDate"));
                                        return (
                                            <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                                                <span>{t("space.bookingChecklistPrefix")} </span>
                                                <span className="font-bold">{steps.join(" • ")}</span>
                                            </div>
                                        );
                                    })()}

                                    {(space as any).bookingMode === "INSTANT_BOOK" && (
                                        <div className="space-y-1.5 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                                            <div className="flex items-start gap-2">
                                                <Zap className="w-4 h-4 text-amber-600 fill-amber-400 shrink-0 mt-0.5" />
                                                <span>
                                                    {t("bookingMode.instantNote") ||
                                                        "Confirmare imediată: vei trece direct la plată fără să aștepți aprobarea proprietarului. Politica de anulare aleasă rămâne valabilă."}
                                                </span>
                                            </div>
                                            {prepBufferMinutes > 0 && (
                                                <div className="flex items-start gap-2 pt-1.5 border-t border-amber-200/70 text-amber-800">
                                                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                                    <span>
                                                        {(
                                                            t("prepBuffer.customerNotice") ||
                                                            "Timp de pregătire între rezervări consecutive: {time}. Orele din acest interval sunt blocate automat."
                                                        ).replace("{time}", formatPrepDuration(prepBufferMinutes))}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <Button
                                        onClick={handleBook}
                                        disabled={bookingLoading}
                                        className="w-full h-12 bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white rounded-2xl font-bold shadow-lg role-transition"
                                    >
                                        {bookingLoading
                                            ? (space as any).bookingMode === "INSTANT_BOOK"
                                                ? t("bookingMode.ctaInstantProcessing") || "Se finalizează rezervarea instant..."
                                                : t("space.processing")
                                            : !session
                                            ? t("space.signInToBook")
                                            : (space as any).bookingMode === "INSTANT_BOOK"
                                            ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Zap className="w-4 h-4 fill-amber-300 text-amber-300" />
                                                    {t("bookingMode.ctaInstant") || "Rezervă Instant & Plătește"}
                                                </span>
                                            )
                                            : t("space.requestBooking")}
                                    </Button>
                                    <p className="text-[11px] text-center text-gray-500 font-medium leading-snug">
                                        {t("privacy.finalizeToChat") || "Finalizează rezervarea pentru a debloca Chat-ul securizat cu gazda."}
                                    </p>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Confirmation Dialog for Space Deletion (Admin & Owner) */}
            <Dialog open={isDeleteModalOpen} onOpenChange={(open) => !open && !isDeleting && setIsDeleteModalOpen(false)}>
                <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6">
                    <DialogHeader className="space-y-2">
                        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-2">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <DialogTitle className="text-lg font-black text-center text-gray-900">
                            {t("owner.listings.deleteConfirmTitle") || "Confirmă Ștergerea Spațiului"}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-center text-gray-500">
                            {t("owner.listings.deleteConfirmDesc") ||
                                "Ești sigur că vrei să ștergi acest spațiu de pe platformă? Această acțiune este ireversibilă."}
                        </DialogDescription>
                    </DialogHeader>

                    {space && (
                        <div className="my-3 p-3 bg-red-50/70 border border-red-200 rounded-xl text-center space-y-1">
                            <p className="text-sm font-bold text-red-950 truncate">{space.name}</p>
                            <p className="text-xs text-red-700">{space.city} • {space.address}</p>
                            {isAdmin && space.owner?.email && (
                                <p className="text-[11px] font-mono text-red-600">
                                    {t("space.ownerLabel") || "Owner:"} {space.owner.email}
                                </p>
                            )}
                        </div>
                    )}

                    <DialogFooter className="flex sm:justify-between gap-2 pt-2">
                        <Button
                            variant="outline"
                            onClick={() => setIsDeleteModalOpen(false)}
                            disabled={isDeleting}
                            className="w-full sm:w-auto font-bold text-xs"
                        >
                            {t("common.cancel") || "Anulează"}
                        </Button>
                        <Button
                            onClick={handleDeleteSpace}
                            disabled={isDeleting}
                            className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-bold text-xs"
                        >
                            {isDeleting ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                    {t("owner.listings.deletingSpace") || "Se șterge..."}
                                </>
                            ) : (
                                <>
                                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                                    {t("owner.listings.deleteSpace") || "Șterge Spațiul"}
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Policy Inspection Dialog */}
            <Dialog open={policyModalOpen} onOpenChange={setPolicyModalOpen}>
                <DialogContent className="sm:max-w-md bg-white rounded-3xl p-6">
                    {(() => {
                        const def = PRICING_POLICIES[inspectPolicyId] || PRICING_POLICIES.FLEXIBLE;
                        return (
                            <div className="space-y-4">
                                <DialogHeader className="text-left space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-2xl">{def.icon}</span>
                                        <DialogTitle className="text-lg font-black text-gray-900">
                                            {t(def.titleKey)}
                                        </DialogTitle>
                                    </div>
                                    <DialogDescription className="text-xs text-gray-500 font-medium">
                                        {t(def.bestForKey)}
                                    </DialogDescription>
                                </DialogHeader>

                                {/* What you get */}
                                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
                                    <div className="text-xs font-black text-emerald-950 uppercase tracking-wide">
                                        {t("policy.common.whatYouGet") || "Ce primești"}
                                    </div>
                                    {def.whatYouGetKeys.map((k) => (
                                        <div key={k} className="flex items-start gap-2 text-xs text-emerald-900 font-medium">
                                            <span className="text-emerald-600 font-bold">✅</span>
                                            <span>{t(k)}</span>
                                        </div>
                                    ))}
                                </div>

                                {/* What is not refunded */}
                                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                                    <div className="text-xs font-black text-gray-700 uppercase tracking-wide">
                                        {t("policy.common.whatNotRefunded") || "Ce nu se rambursează"}
                                    </div>
                                    {def.whatNotRefundedKeys.map((k) => (
                                        <div key={k} className="flex items-start gap-2 text-xs text-gray-600 font-medium">
                                            <span className="text-red-500 font-bold">❌</span>
                                            <span>{t(k)}</span>
                                        </div>
                                    ))}
                                </div>

                                {/* Starting Clock Clarification Note */}
                                <div className="p-3 rounded-2xl bg-[var(--role-accent-tint)]/60 border border-[var(--role-accent-border)] text-xs font-bold text-[#111827] leading-relaxed flex items-start gap-2">
                                    <Clock className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("policy.common.clockStartNote")}</span>
                                </div>

                                {/* Cancellation Table */}
                                <div className="border border-[#E2E8F0] rounded-2xl overflow-hidden">
                                    <table className="w-full text-xs">
                                        <thead className="bg-[#F8FAFC] font-bold text-[#111827]">
                                            <tr>
                                                <th className="py-2 px-3 text-left">{t("policy.common.cancellationTime") || "Momentul Anulării"}</th>
                                                <th className="py-2 px-3 text-right">{t("policy.common.refund") || "Rambursare"}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {def.schedule.map((item, idx) => (
                                                <tr key={idx} className="hover:bg-[#F8FAFC]">
                                                    <td className="py-2.5 px-3 font-medium text-gray-800">{t(item.timeKey)}</td>
                                                    <td className="py-2.5 px-3 text-right font-black text-[var(--role-accent)]">{t(item.refundKey)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <DialogFooter>
                                    <Button
                                        onClick={() => {
                                            setSelectedPolicy(inspectPolicyId);
                                            setPolicyModalOpen(false);
                                        }}
                                        className="w-full bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl role-transition"
                                    >
                                        {t("common.save") || "Selectează această opțiune"}
                                    </Button>
                                </DialogFooter>
                            </div>
                        );
                    })()}
                </DialogContent>
            </Dialog>
        </div>
    );
}
