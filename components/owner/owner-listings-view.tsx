"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Plus, MapPin, Users, Ruler, Pencil, Mail, Phone, User, ChevronDown, ChevronUp, KeyRound, Trash2, Loader2, AlertTriangle, Sparkles, Clock, CheckCircle2, Building2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { useSession } from "next-auth/react";
import { getActiveSpaceOccupancy } from "@/lib/space-occupancy";
import { formatReservationPeriod } from "@/lib/date-utils";
import { BookingPriceBreakdown } from "@/components/booking/booking-price-breakdown";
import { OptimizedListingImage } from "@/components/ui/optimized-listing-image";
import { toast } from "sonner";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";

interface OwnerListingsViewProps {
    spaces: any[];
    isAdminAllView: boolean;
}

export function OwnerListingsView({ spaces, isAdminAllView }: OwnerListingsViewProps) {
    const { t } = useLanguage();
    const { data: session, status } = useSession();

    const [spaceList, setSpaceList] = useState<any[]>(spaces);
    const [filterType, setFilterType] = useState<"ALL" | "SPACES" | "SERVICES">("ALL");
    const [spaceToDelete, setSpaceToDelete] = useState<any | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [feeDrafts, setFeeDrafts] = useState<Record<string, number>>({});
    const [savingFeeId, setSavingFeeId] = useState<string | null>(null);
    const feeSaveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

    useEffect(() => {
        setSpaceList(spaces);
        setFeeDrafts({});
    }, [spaces]);

    useEffect(() => {
        return () => {
            Object.values(feeSaveTimersRef.current).forEach((timer) => clearTimeout(timer));
        };
    }, []);

    const sessionUserId = (session?.user as any)?.id;
    const sessionEmail = session?.user?.email?.trim().toLowerCase();
    const sessionRole = (session?.user as any)?.role;
    const isAdmin = status === "authenticated" && sessionRole === "ADMIN";
    const isCompactAdminGrid = isAdmin && isAdminAllView;
    const isOwnerProfile = status === "authenticated" && (sessionRole === "OWNER" || sessionRole === "SERVICE_OWNER");

    const spacesCount = spaceList.filter((s) => !s.isService).length;
    const servicesCount = spaceList.filter((s) => Boolean(s.isService)).length;
    const filteredSpaces = spaceList.filter((s) => {
        if (filterType === "SPACES") return !s.isService;
        if (filterType === "SERVICES") return Boolean(s.isService);
        return true;
    });

    const savePlatformFee = async (spaceId: string, nextFee: number) => {
        const clampedFee = Math.min(15, Math.max(0, Math.round(nextFee)));
        const currentSaved =
            typeof spaceList.find((s) => s.id === spaceId)?.platformFeePercent === "number"
                ? Math.round(spaceList.find((s) => s.id === spaceId).platformFeePercent)
                : 15;

        if (feeSaveTimersRef.current[spaceId]) {
            clearTimeout(feeSaveTimersRef.current[spaceId]);
            delete feeSaveTimersRef.current[spaceId];
        }

        if (clampedFee === currentSaved) return;

        setSavingFeeId(spaceId);
        try {
            const res = await fetch(`/api/admin/spaces/${encodeURIComponent(spaceId)}/platform-fee`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ platformFeePercent: clampedFee }),
            });
            const data = await res.json();
            if (res.ok) {
                setSpaceList((prev) =>
                    prev.map((s) =>
                        s.id === spaceId ? { ...s, platformFeePercent: data.platformFeePercent } : s
                    )
                );
                setFeeDrafts((prev) => {
                    const next = { ...prev };
                    delete next[spaceId];
                    return next;
                });
                toast.success(`Platform fee updated to ${data.platformFeePercent}%`);
            } else {
                setFeeDrafts((prev) => ({ ...prev, [spaceId]: currentSaved }));
                toast.error(data.message || "Failed to update platform fee");
            }
        } catch {
            setFeeDrafts((prev) => ({ ...prev, [spaceId]: currentSaved }));
            toast.error("Connection error while updating platform fee");
        } finally {
            setSavingFeeId((prev) => (prev === spaceId ? null : prev));
        }
    };

    const handleFeeSliderChange = (spaceId: string, nextFee: number) => {
        const clampedFee = Math.min(15, Math.max(0, Math.round(nextFee)));
        setFeeDrafts((prev) => ({ ...prev, [spaceId]: clampedFee }));
        if (feeSaveTimersRef.current[spaceId]) {
            clearTimeout(feeSaveTimersRef.current[spaceId]);
        }
        feeSaveTimersRef.current[spaceId] = setTimeout(() => {
            savePlatformFee(spaceId, clampedFee);
        }, 350);
    };

    const handleDeleteSpace = async () => {
        if (!spaceToDelete) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/spaces/${spaceToDelete.id}`, {
                method: "DELETE",
            });
            const data = await res.json();
            if (res.ok) {
                toast.success(t("owner.listings.deletedSuccess") || "Listarea a fost ștearsă cu succes!");
                setSpaceList((prev) => prev.filter((s) => s.id !== spaceToDelete.id));
                setSpaceToDelete(null);
            } else {
                toast.error(data.message || "Eroare la ștergerea listării.");
            }
        } catch (err) {
            console.error("Delete error:", err);
            toast.error("Eroare la conexiunea cu serverul.");
        } finally {
            setDeleting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-gray-900 dark:text-gray-100">
                        {isAdminAllView
                            ? t("owner.listings.adminAllTitle")
                            : (t("owner.listings.title") || "Listările Mele (Spații & Servicii)")}
                    </h1>
                    <p className="text-gray-500 mt-1 text-sm font-medium">
                        {`${t("owner.listings.subtitle") || "Gestionează spațiile și serviciile tale de pe platformă."} (${spaceList.length} total • ${spacesCount} ${t("admin.spacesLower") || "spații"}, ${servicesCount} ${t("service.unitPlural") || "servicii"}).`}
                    </p>
                </div>
                {isOwnerProfile && (
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <Link href="/owner/dashboard/listings/create">
                            <Button variant="outline" className="border-[var(--role-accent-border)] text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)] font-bold rounded-xl shadow-xs text-xs h-9 role-transition">
                                <Building2 className="mr-1.5 h-4 w-4 text-[var(--role-accent)]" />
                                {t("owner.listings.addNewSpace") || "+ Adaugă Spațiu"}
                            </Button>
                        </Link>
                        <Link href="/owner/dashboard/listings/create?type=SERVICE">
                            <Button className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl shadow-md text-xs h-9 role-transition">
                                <Sparkles className="mr-1.5 h-4 w-4" />
                                {t("service.addNewServiceBtn") || t("service.addNewService") || "+ Adaugă Serviciu"}
                            </Button>
                        </Link>
                    </div>
                )}
            </div>

            {/* Filter Tabs between All, Spaces, and Services */}
            {spaceList.length > 0 && (
                <div className="flex items-center gap-2 border-b border-[#E2E8F0] dark:border-gray-700 pb-3">
                    <button
                        onClick={() => setFilterType("ALL")}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            filterType === "ALL"
                                ? "bg-[#111827] text-white shadow-xs"
                                : "bg-[#F8FAFC] text-[#4B5563] border border-[#E2E8F0] hover:bg-gray-100"
                        }`}
                    >
                        {t("common.all") || "Toate"} ({spaceList.length})
                    </button>
                    <button
                        onClick={() => setFilterType("SPACES")}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold role-transition flex items-center gap-1.5 ${
                            filterType === "SPACES"
                                ? "bg-[var(--role-accent)] text-white shadow-xs"
                                : "bg-[var(--role-accent-tint)]/55 text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]"
                        }`}
                    >
                        <Building2 className="w-3.5 h-3.5" />
                        {t("admin.spaces") || "Spații"} ({spacesCount})
                    </button>
                    <button
                        onClick={() => setFilterType("SERVICES")}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold role-transition flex items-center gap-1.5 ${
                            filterType === "SERVICES"
                                ? "bg-[var(--role-accent)] text-white shadow-xs"
                                : "bg-[var(--role-accent-tint)]/55 text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]"
                        }`}
                    >
                        <Sparkles className="w-3.5 h-3.5" />
                        {t("service.services") || "Servicii"} ({servicesCount})
                    </button>
                </div>
            )}

            {filteredSpaces.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border-2 border-dashed border-[#E2E8F0] dark:border-gray-700">
                    <div className="mx-auto w-12 h-12 bg-[var(--role-accent-tint)] text-[var(--role-accent)] rounded-2xl flex items-center justify-center mb-4 shadow-sm">
                        <Sparkles className="w-6 h-6 text-[var(--role-accent)]" />
                    </div>
                    <h3 className="text-lg font-bold text-[#111827] dark:text-gray-100">
                        {filterType === "SPACES"
                            ? (t("owner.listings.noSpacesTitle") || "Nu ai adăugat încă niciun spațiu.")
                            : filterType === "SERVICES"
                            ? (t("service.noServicesYet") || "Nu ai adăugat încă niciun serviciu.")
                            : (t("owner.listings.noListingsYet") || "Nu ai nicio listare încă.")}
                    </h3>
                    <p className="mt-2 text-sm text-[#4B5563] dark:text-gray-400 max-w-sm mx-auto">
                        {t("owner.listings.createFirstListingDesc") || "Poți adăuga atât spații fizice cât și servicii profesionale sub același profil de proprietar."}
                    </p>
                    {isOwnerProfile && (
                        <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
                            <Link href="/owner/dashboard/listings/create">
                                <Button variant="outline" className="border-[var(--role-accent-border)] text-[var(--role-accent)] font-bold rounded-xl">
                                    <Building2 className="mr-1.5 h-4 w-4" />
                                    {t("owner.listings.addNewSpace") || "+ Adaugă Spațiu"}
                                </Button>
                            </Link>
                            <Link href="/owner/dashboard/listings/create?type=SERVICE">
                                <Button className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl shadow-md role-transition">
                                    <Sparkles className="mr-1.5 h-4 w-4" />
                                    {t("service.addNewServiceBtn") || t("service.addNewService") || "+ Adaugă Serviciu"}
                                </Button>
                            </Link>
                        </div>
                    )}
                </div>
            ) : (
                <div
                    className={
                        isCompactAdminGrid
                            ? "grid gap-2.5 grid-cols-[repeat(auto-fill,minmax(212px,1fr))]"
                            : "grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                    }
                >
                    {filteredSpaces.map((space) => {
                        const occupancy = getActiveSpaceOccupancy(space.bookings || []);
                        const blockedPeriods = occupancy.isCurrentlyBlockedByOwner
                            ? occupancy.activeBlockedPeriods
                            : occupancy.activeFullyBookedPeriods;

                        const confirmedRenterBookings = (space.bookings || []).filter(
                            (bk: any) =>
                                bk.accessCode !== "OWNER_BLOCK" &&
                                (bk.status === "CONFIRMED" || bk.status === "COMPLETED")
                        );

                        // Strictly only the specific owner of this space (with role === "OWNER" or "SERVICE_OWNER") can edit it
                        const canMakeChangesToThisSpace =
                            isOwnerProfile &&
                            Boolean(
                                (sessionUserId && space.ownerId === sessionUserId) ||
                                (sessionEmail && space.owner?.email?.trim().toLowerCase() === sessionEmail)
                            );

                        // Admin profile can delete ANY space on the platform; Owner can delete their own space
                        const canDeleteThisSpace = isAdmin || canMakeChangesToThisSpace;

                        return (
                            <div
                                key={space.id}
                                data-admin-compact-card={isCompactAdminGrid ? space.id : undefined}
                                className={`group relative bg-white dark:bg-gray-800 border overflow-hidden hover:shadow-lg transition-all flex flex-col min-w-0 ${
                                    isCompactAdminGrid ? "rounded-xl" : "rounded-2xl"
                                }`}
                            >
                                <div
                                    className={`w-full bg-gray-200 relative overflow-hidden ${
                                        isCompactAdminGrid ? "h-[72px]" : "aspect-video"
                                    }`}
                                >
                                    {space.photos?.[0] ? (
                                        <OptimizedListingImage
                                            src={space.photos[0].url}
                                            alt={space.name}
                                            sizes={
                                                isCompactAdminGrid
                                                    ? "(max-width: 640px) 100vw, (max-width: 1024px) 33vw, 220px"
                                                    : "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                            }
                                            className="object-cover"
                                        />
                                    ) : (
                                        <div className={`w-full h-full flex items-center justify-center text-gray-400 ${isCompactAdminGrid ? "text-[10px]" : ""}`}>
                                            {t("owner.listings.noImage")}
                                        </div>
                                    )}
                                    {space.isService ? (
                                        <div
                                            className={`absolute rounded-full font-black uppercase tracking-wider bg-[var(--role-accent)] text-white shadow-md flex items-center gap-1 ${
                                                isCompactAdminGrid
                                                    ? "top-1 left-1 px-1.5 py-0.5 text-[8px] max-w-[66%] truncate"
                                                    : "top-2 left-2 px-2.5 py-1 text-[10px]"
                                            }`}
                                        >
                                            <Sparkles className={isCompactAdminGrid ? "w-2.5 h-2.5 shrink-0" : "w-3 h-3"} />
                                            <span className="truncate">★ {space.serviceCategory || "Serviciu"}</span>
                                        </div>
                                    ) : (
                                        <div
                                            className={`absolute rounded-full font-black uppercase tracking-wider bg-[#111827] text-white shadow-md flex items-center gap-1 ${
                                                isCompactAdminGrid
                                                    ? "top-1 left-1 px-1.5 py-0.5 text-[8px] max-w-[66%] truncate"
                                                    : "top-2 left-2 px-2.5 py-1 text-[10px]"
                                            }`}
                                        >
                                            <Building2 className={isCompactAdminGrid ? "w-2.5 h-2.5 shrink-0" : "w-3 h-3"} />
                                            <span className="truncate">🏢 {space.category || "Spațiu"}</span>
                                        </div>
                                    )}
                                    <div
                                        className={`absolute rounded-full font-bold uppercase tracking-wider ${
                                            isCompactAdminGrid
                                                ? "top-1 right-1 px-1.5 py-0.5 text-[8px]"
                                                : "top-2 right-2 px-2 py-1 text-[10px]"
                                        } ${
                                            space.isClean
                                                ? "bg-green-100/90 text-green-700 dark:bg-green-900/90 dark:text-green-300"
                                                : "bg-red-100/90 text-red-700 dark:bg-red-900/90 dark:text-red-300"
                                        }`}
                                    >
                                        {space.active ? (space.isClean ? t("owner.listings.active") : t("owner.listings.cleaningNeeded")) : t("owner.listings.inactive")}
                                    </div>
                                </div>

                                <div className={`${isCompactAdminGrid ? "p-2 gap-1" : "p-4"} flex-1 flex flex-col min-w-0`}>
                                    <h3
                                        title={space.name}
                                        className={`font-bold truncate text-gray-900 dark:text-gray-100 ${
                                            isCompactAdminGrid ? "text-xs leading-tight mb-0" : "text-lg mb-1"
                                        }`}
                                    >
                                        {space.name}
                                    </h3>
                                    <div
                                        className={`flex items-center justify-between gap-1 text-gray-500 min-w-0 ${
                                            isCompactAdminGrid ? "text-[10px] mb-0.5" : "text-sm mb-3"
                                        }`}
                                    >
                                        <span className="flex items-center min-w-0 truncate">
                                            <MapPin className={`${isCompactAdminGrid ? "w-2.5 h-2.5 mr-0.5" : "w-4 h-4 mr-1"} text-[var(--role-accent)] shrink-0`} />
                                            <span className="truncate">{space.city}</span>
                                        </span>
                                        {isAdmin && space.owner?.email && (
                                            <span
                                                title={space.owner.email}
                                                className={`font-mono text-[var(--role-accent)] truncate ${
                                                    isCompactAdminGrid ? "text-[9px] max-w-[58%]" : "text-[11px] max-w-[140px]"
                                                }`}
                                            >
                                                {space.owner.email}
                                            </span>
                                        )}
                                    </div>

                                    {space.isService ? (
                                        <div className={`grid grid-cols-2 min-w-0 ${isCompactAdminGrid ? "gap-1.5 text-[10px] mb-0.5 tabular-nums" : "gap-4 text-sm mb-3"}`}>
                                            <div className="flex items-center text-gray-700 dark:text-gray-300 font-medium min-w-0">
                                                <Clock className={`${isCompactAdminGrid ? "w-2.5 h-2.5 mr-1" : "w-4 h-4 mr-2"} text-[var(--role-accent)] shrink-0`} />
                                                <span className="truncate">{space.availableHours || "09:00 - 18:00"}</span>
                                            </div>
                                            <div className="flex items-center text-gray-700 dark:text-gray-300 min-w-0">
                                                <CheckCircle2 className={`${isCompactAdminGrid ? "w-2.5 h-2.5 mr-1" : "w-4 h-4 mr-2"} text-emerald-600 shrink-0`} />
                                                <span className={`${isCompactAdminGrid ? "text-[9.5px]" : "text-xs"} font-semibold text-emerald-700 dark:text-emerald-400 truncate`}>
                                                    {space.active ? (t("service.availabilityNow") || "Disponibil Acum") : (t("service.availabilityUnavailable") || "Indisponibil")}
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className={`grid grid-cols-2 min-w-0 ${isCompactAdminGrid ? "gap-1.5 text-[10px] mb-0.5 tabular-nums" : "gap-4 text-sm mb-3"}`}>
                                            <div className="flex items-center text-gray-600 dark:text-gray-300 min-w-0">
                                                <Users className={`${isCompactAdminGrid ? "w-2.5 h-2.5 mr-1" : "w-4 h-4 mr-2"} text-gray-400 shrink-0`} />
                                                <span className="truncate">{space.capacity} {t("explore.ppl")}</span>
                                            </div>
                                            <div className="flex items-center text-gray-600 dark:text-gray-300 min-w-0">
                                                <Ruler className={`${isCompactAdminGrid ? "w-2.5 h-2.5 mr-1" : "w-4 h-4 mr-2"} text-gray-400 shrink-0`} />
                                                <span className="truncate">{space.size} m²</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Space Access Code (Visible and editable for actual spaces, NOT services) */}
                                    {!space.isService && (
                                        <div
                                            className={`bg-[var(--role-accent-tint)]/55 border border-[var(--role-accent-border)] flex items-center justify-between gap-1 min-w-0 ${
                                                isCompactAdminGrid
                                                    ? "mb-0.5 px-1.5 py-0.5 rounded text-[9px]"
                                                    : "mb-3 px-2.5 py-1.5 rounded-lg text-xs"
                                            }`}
                                        >
                                            <span className="flex items-center text-[var(--role-accent)] font-bold min-w-0 truncate">
                                                <KeyRound className={`${isCompactAdminGrid ? "w-2.5 h-2.5 mr-1" : "w-3.5 h-3.5 mr-1.5"} text-[var(--role-accent)] shrink-0`} />
                                                <span className="truncate">{t("owner.listings.accessCodeLabel") || "Cod Acces:"}</span>
                                            </span>
                                            <span
                                                title={space.accessCode || t("owner.listings.noAccessCode") || "Nespecificat"}
                                                className={`font-mono font-bold rounded border truncate ${
                                                    isCompactAdminGrid
                                                        ? "px-1 py-0 text-[9px] max-w-[52%]"
                                                        : "px-2 py-0.5 text-[11px]"
                                                } ${
                                                    space.accessCode
                                                        ? "bg-white text-[#111827] border-[var(--role-accent-border)]"
                                                        : "bg-gray-100 text-gray-500 border-gray-200 font-sans"
                                                }`}
                                            >
                                                {space.accessCode || t("owner.listings.noAccessCode") || "Nespecificat"}
                                            </span>
                                        </div>
                                    )}

                                    {occupancy.isOccupiedNow && (
                                        <div
                                            className={`bg-red-50 border border-red-200 ${
                                                isCompactAdminGrid ? "mb-0.5 px-1.5 py-1 rounded space-y-0.5" : "mb-3 px-2.5 py-2 rounded-lg space-y-1"
                                            }`}
                                        >
                                            <div className={`flex items-center justify-between ${isCompactAdminGrid ? "text-[8.5px]" : "text-[10px]"}`}>
                                                <span className="font-extrabold text-red-700 flex items-center gap-1">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse shrink-0" />
                                                    {t("card.occupied100")}
                                                </span>
                                                <span className="font-extrabold text-red-700 uppercase truncate">
                                                    {occupancy.isCurrentlyBlockedByOwner
                                                        ? t("card.otherSources")
                                                        : (t("card.fullyBookedNow") || "COMPLET REZERVAT")}
                                                </span>
                                            </div>
                                            <div className={`${isCompactAdminGrid ? "text-[8.5px]" : "text-[10px]"} font-bold text-red-700 leading-snug break-words`}>
                                                {t("card.blockedDatesLabel")} {blockedPeriods.join(", ")}
                                            </div>
                                        </div>
                                    )}

                                    {/* Confirmed / Reserved Bookings */}
                                    {confirmedRenterBookings.length > 0 && (
                                        isCompactAdminGrid ? (
                                            <div
                                                data-admin-confirmed-count={space.id}
                                                className="mb-0.5 text-[10px] font-semibold text-gray-600 dark:text-gray-300 tabular-nums truncate"
                                            >
                                                {t("owner.listings.confirmedReservationsTitle")}:{" "}
                                                <span className="font-bold text-gray-900 dark:text-gray-100">
                                                    {confirmedRenterBookings.length}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="mb-3 p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2">
                                                <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-900">
                                                    {t("owner.listings.confirmedReservationsTitle")} ({confirmedRenterBookings.length})
                                                </div>
                                                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                                    {confirmedRenterBookings.map((bk: any) => (
                                                        <OwnerConfirmedReservationItem key={bk.id} bk={bk} space={space} isAdmin={isAdmin} />
                                                    ))}
                                                </div>
                                            </div>
                                        )
                                    )}

                                    <div
                                        className={`flex items-center justify-between border-t mt-auto min-w-0 ${
                                            isCompactAdminGrid ? "pt-1.5 gap-1" : "flex-wrap pt-4 gap-1.5"
                                        }`}
                                    >
                                        <span
                                            className={`font-bold text-gray-900 dark:text-gray-100 whitespace-nowrap shrink-0 tabular-nums ${
                                                isCompactAdminGrid ? "text-[11px] leading-tight" : "text-sm sm:text-base"
                                            }`}
                                        >
                                            {isCompactAdminGrid ? (
                                                <>
                                                    <span className="block font-black">{space.hourlyRate} RON</span>
                                                    <span className="block text-[8.5px] font-normal text-gray-500 leading-none">
                                                        /{t("explore.perHour")}
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    {space.hourlyRate} RON
                                                    <span className="text-[11px] sm:text-xs font-normal text-gray-500">/{t("explore.perHour")}</span>
                                                </>
                                            )}
                                        </span>

                                        {isCompactAdminGrid && !space.isService && (() => {
                                            const currentFee =
                                                feeDrafts[space.id] !== undefined
                                                    ? feeDrafts[space.id]
                                                    : typeof space.platformFeePercent === "number"
                                                    ? Math.round(space.platformFeePercent)
                                                    : 15;
                                            return (
                                                <div
                                                    data-admin-fee-scale={space.id}
                                                    className="flex-1 min-w-[54px] max-w-[80px] px-0.5 py-0 bg-transparent opacity-35 hover:opacity-95 focus-within:opacity-95 transition-opacity flex flex-col gap-0"
                                                >
                                                    <div className="flex items-center justify-between text-[8px] font-bold leading-none">
                                                        <span className="text-black/60 dark:text-white/60 uppercase tracking-tight">Fee</span>
                                                        <span className="inline-flex items-center gap-0.5 text-black/75 dark:text-white/80 font-black tabular-nums">
                                                            {savingFeeId === space.id && (
                                                                <Loader2 className="w-2 h-2 animate-spin" />
                                                            )}
                                                            {currentFee}%
                                                        </span>
                                                    </div>
                                                    <input
                                                        type="range"
                                                        min={0}
                                                        max={15}
                                                        step={1}
                                                        value={currentFee}
                                                        aria-label={`Platform fee percentage for ${space.name}`}
                                                        onChange={(e) =>
                                                            handleFeeSliderChange(space.id, Number(e.target.value))
                                                        }
                                                        onPointerUp={(e) =>
                                                            savePlatformFee(
                                                                space.id,
                                                                Number((e.target as HTMLInputElement).value)
                                                            )
                                                        }
                                                        onKeyUp={(e) =>
                                                            savePlatformFee(
                                                                space.id,
                                                                Number((e.target as HTMLInputElement).value)
                                                            )
                                                        }
                                                        className="w-full h-3.5 appearance-none bg-transparent cursor-pointer [&::-webkit-slider-runnable-track]:h-[2.5px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-black/25 dark:[&::-webkit-slider-runnable-track]:bg-white/25 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:-mt-[3.75px] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-black/80 dark:[&::-webkit-slider-thumb]:bg-white/80 [&::-webkit-slider-thumb]:shadow-sm hover:[&::-webkit-slider-thumb]:scale-110 [&::-webkit-slider-thumb]:transition-transform [&::-moz-range-track]:h-[2.5px] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-black/25 [&::-moz-range-thumb]:h-2.5 [&::-moz-range-thumb]:w-2.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-black/80"
                                                    />
                                                    <div className="flex items-center justify-between text-[7px] font-semibold text-black/40 dark:text-white/40 leading-none">
                                                        <span>0%</span>
                                                        <span>15%</span>
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        <div className="flex items-center gap-1 shrink-0 justify-end">
                                            {canMakeChangesToThisSpace && (
                                                <Link href={`/owner/dashboard/listings/${space.id}/edit`}>
                                                    <Button size="sm" className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold h-8 text-xs role-transition">
                                                        <Pencil className="w-3.5 h-3.5 mr-1" />
                                                        {space.isService ? (t("service.editService") || "Editează Serviciul") : t("owner.listings.editSpace")}
                                                    </Button>
                                                </Link>
                                            )}
                                            <Link href={space.isService ? `/services/${space.id}` : `/spaces/${space.id}`}>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className={isCompactAdminGrid ? "h-6 px-1.5 text-[9.5px] font-semibold whitespace-nowrap" : "h-8 text-xs"}
                                                >
                                                    {space.isService ? (t("card.viewService") || "Vezi Serviciul") : t("owner.listings.viewSpace")}
                                                </Button>
                                            </Link>
                                            {canDeleteThisSpace && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setSpaceToDelete(space)}
                                                    className={
                                                        isCompactAdminGrid
                                                            ? "h-6 w-6 p-0 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 font-bold shrink-0"
                                                            : "h-8 text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 font-bold"
                                                    }
                                                    title={space.isService ? (t("service.deleteService") || "Șterge Serviciul") : (t("owner.listings.deleteSpace") || "Șterge Spațiul")}
                                                    aria-label={space.isService ? (t("service.deleteService") || "Șterge Serviciul") : (t("owner.listings.deleteSpace") || "Șterge Spațiul")}
                                                >
                                                    <Trash2 className={isCompactAdminGrid ? "w-3 h-3" : "w-3.5 h-3.5 mr-1"} />
                                                    {!isCompactAdminGrid && (
                                                        <span>{space.isService ? (t("service.deleteService") || "Șterge") : (t("owner.listings.deleteSpace") || "Șterge")}</span>
                                                    )}
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Confirmation Dialog for Space Deletion (Admin & Owner) */}
            <Dialog open={Boolean(spaceToDelete)} onOpenChange={(open) => !open && !deleting && setSpaceToDelete(null)}>
                <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6">
                    <DialogHeader className="space-y-2">
                        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-2">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <DialogTitle className="text-lg font-black text-center text-gray-900">
                            {spaceToDelete?.isService
                                ? (t("service.deleteConfirmTitle") || "Confirmă Ștergerea Serviciului")
                                : (t("owner.listings.deleteConfirmTitle") || "Confirmă Ștergerea Spațiului")}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-center text-gray-500">
                            {spaceToDelete?.isService
                                ? (t("service.deleteConfirmDesc") || "Ești sigur că vrei să ștergi acest serviciu de pe platformă? Această acțiune este ireversibilă.")
                                : (t("owner.listings.deleteConfirmDesc") || "Ești sigur că vrei să ștergi acest spațiu de pe platformă? Această acțiune este ireversibilă.")}
                        </DialogDescription>
                    </DialogHeader>

                    {spaceToDelete && (
                        <div className="my-3 p-3 bg-red-50/70 border border-red-200 rounded-xl text-center space-y-1">
                            <p className="text-sm font-bold text-red-950 truncate">{spaceToDelete.name}</p>
                            <p className="text-xs text-red-700">{spaceToDelete.city} • {spaceToDelete.address}</p>
                            {isAdmin && spaceToDelete.owner?.email && (
                                <p className="text-[11px] font-mono text-red-600">
                                    {t("space.ownerLabel") || "Owner:"} {spaceToDelete.owner.email}
                                </p>
                            )}
                        </div>
                    )}

                    <DialogFooter className="flex sm:justify-between gap-2 pt-2">
                        <Button
                            variant="outline"
                            onClick={() => setSpaceToDelete(null)}
                            disabled={deleting}
                            className="w-full sm:w-auto font-bold text-xs"
                        >
                            {t("common.cancel") || "Anulează"}
                        </Button>
                        <Button
                            onClick={handleDeleteSpace}
                            disabled={deleting}
                            className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-bold text-xs"
                        >
                            {deleting ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                    {t("owner.listings.deletingSpace") || "Se șterge..."}
                                </>
                            ) : (
                                <>
                                    <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                                    {spaceToDelete?.isService
                                        ? (t("service.deleteService") || "Șterge Serviciul")
                                        : (t("owner.listings.deleteSpace") || "Șterge Spațiul")}
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function OwnerConfirmedReservationItem({ bk, space, isAdmin = false }: { bk: any; space: any; isAdmin?: boolean }) {
    const { t } = useLanguage();
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div
            className={`p-2 rounded-md border text-[11px] transition-all ${
                isExpanded ? "bg-white border-emerald-300 shadow-sm" : "bg-white/90 border-emerald-200 hover:border-emerald-400 cursor-pointer"
            }`}
            onClick={() => {
                if (!isExpanded) setIsExpanded(true);
            }}
        >
            <div className="flex items-center justify-between gap-1">
                <div className="font-bold text-gray-800">
                    {formatReservationPeriod(bk)}
                </div>
                <div className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                        {space.isService ? (t("service.statusConfirmed") || "SERVICIU CONFIRMAT") : t("renter.status.approved")}
                    </span>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsExpanded(!isExpanded);
                        }}
                        className="p-0.5 rounded text-gray-500 hover:text-emerald-700"
                        title={isExpanded ? t("common.hideDetails") : t("common.showDetails")}
                    >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                </div>
            </div>

            {isExpanded && (
                <div className="mt-2 pt-2 border-t border-gray-100 space-y-1.5">
                    <BookingPriceBreakdown booking={bk} space={space} highlightOwnerNet compact />
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-gray-700 pt-1 border-t border-gray-100">
                        <span className="inline-flex items-center gap-1 font-bold text-[#111827]">
                            <User className="w-3 h-3 text-[var(--role-accent)]" />
                            {bk.renter?.name || (isAdmin ? bk.renter?.email : null) || "Customer"}
                        </span>
                        {!space?.isService && Number(bk.guestCount) > 0 && (
                            <span className="inline-flex items-center gap-1 font-bold text-[var(--role-accent)] bg-[var(--role-accent-tint)] px-1.5 py-0.5 rounded border border-[var(--role-accent-border)]">
                                <Users className="w-3 h-3 text-[var(--role-accent)]" />
                                {bk.guestCount} {t("explore.ppl")}
                            </span>
                        )}
                        {isAdmin ? (
                            <>
                                {bk.renter?.email && (
                                    <a
                                        href={`mailto:${bk.renter.email}`}
                                        className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline"
                                    >
                                        <Mail className="w-3 h-3 text-blue-600" />
                                        {bk.renter.email}
                                    </a>
                                )}
                                <span className="inline-flex items-center gap-1 font-semibold">
                                    <Phone className="w-3 h-3 text-emerald-600" />
                                    {bk.renter?.phone || t("owner.bookings.noPhoneProvided")}
                                </span>
                            </>
                        ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--role-accent)]">
                                💬 {t("privacy.useChatShort") || "Comunicare exclusiv prin Chat"}
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
