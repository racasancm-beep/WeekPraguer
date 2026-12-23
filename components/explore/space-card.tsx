"use client";

import { Space, SpacePhoto } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Users, Ruler, Star, Zap, Clock, Shield, Sparkles } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";
import { getActiveSpaceOccupancy } from "@/lib/space-occupancy";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import {
    computeSpaceRatingSummary,
    countConfirmedReservations,
    MIN_CONFIRMED_RESERVATIONS_FOR_VERIFIED,
    SpaceRatingSummary,
} from "@/lib/review-utils";
import { OptimizedListingImage } from "@/components/ui/optimized-listing-image";
import { getSpacePath } from "@/lib/seo";

interface SpaceCardProps {
    space: Space & {
        photos: SpacePhoto[];
        bookings?: any[];
        reviews?: any[];
        ratingSummary?: SpaceRatingSummary;
        confirmedBookingsCount?: number;
        isService?: boolean;
        serviceCategory?: string | null;
        availableHours?: string | null;
    };
}

export function SpaceCard({ space }: SpaceCardProps) {
    const { t, translateCategory } = useLanguage();

    // Occupancy & Owner Block logic (active right now only — unchanged business rules)
    const occupancy = getActiveSpaceOccupancy(space.bookings || []);
    const blockedPeriods = occupancy.isCurrentlyBlockedByOwner
        ? occupancy.activeBlockedPeriods
        : occupancy.activeFullyBookedPeriods;
    const occupancyPercent = occupancy.occupancyPercentToday;
    const ratingSummary =
        space.ratingSummary ||
        computeSpaceRatingSummary(space.id, space.reviews, {
            createdAt: space.createdAt,
            ownerId: space.ownerId,
        });
    const hasVisibleRating = ratingSummary.reviewCount > 0 || ratingSummary.isSeededInitial;
    const filledStars = hasVisibleRating
        ? Math.max(1, Math.min(5, Math.round(ratingSummary.averageRating)))
        : 0;
    const isInstantBook = (space as any).bookingMode === "INSTANT_BOOK";
    const confirmedReservations =
        typeof space.confirmedBookingsCount === "number"
            ? space.confirmedBookingsCount
            : countConfirmedReservations(space.bookings);
    const isVerifiedListing =
        confirmedReservations >= MIN_CONFIRMED_RESERVATIONS_FOR_VERIFIED;
    const verifiedBadgeLabel = space.isService
        ? t("space.verifiedService") || "Serviciu Verificat"
        : t("space.verifiedHost") || "Gazdă Verificată";
    const customerPrice = calculateSpaceCustomerPrice(
        space.hourlyRate,
        space.isService,
        (space as any).platformFeePercent
    );

    return (
        <Link href={getSpacePath(space)} className="block group h-full">
            <Card className="h-full flex flex-col overflow-hidden hover:shadow-lg transition-all duration-300 border border-[#E2E8F0] hover:border-[var(--role-accent)]/60 rounded-2xl bg-white dark:bg-gray-800 role-transition">
                {/* Photo Header */}
                <div className="aspect-[16/10] w-full bg-gray-100 relative overflow-hidden shrink-0">
                    {space.photos[0] ? (
                        <OptimizedListingImage
                            src={space.photos[0].url}
                            alt={space.name}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                            {t("card.noImage")}
                        </div>
                    )}
                    {(space.serviceCategory || space.category) && (
                        <div className="absolute top-2.5 left-2.5 bg-[var(--role-accent)]/90 text-white backdrop-blur-md px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider shadow-sm flex items-center gap-1 role-transition">
                            {space.isService && <span>★</span>}
                            {space.isService
                                ? space.serviceCategory || space.category || "Serviciu"
                                : translateCategory(space.category)}
                        </div>
                    )}
                    {space.photos.length > 1 && (
                        <div className="absolute bottom-2 right-2 bg-black/60 text-white backdrop-blur-sm px-2 py-0.5 rounded-md text-[10px] font-semibold">
                            📷 {space.photos.length}
                        </div>
                    )}
                </div>

                {/* Compact Card Body */}
                <CardContent className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1.5">
                        {/* Title + Compact Booking Mode Badge */}
                        <div className="flex items-center justify-between gap-2">
                            <h3
                                className="font-bold text-[15px] leading-snug line-clamp-1 text-[#111827] dark:text-gray-100 group-hover:text-[var(--role-accent)] transition-colors min-w-0"
                                title={space.name}
                            >
                                {space.name}
                            </h3>
                            {isInstantBook ? (
                                <span
                                    title={t("bookingMode.badgeInstant") || "Rezervare Instant"}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold shrink-0 whitespace-nowrap"
                                >
                                    <Zap className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                                    {t("bookingMode.badgeInstantShort") || "Instant"}
                                </span>
                            ) : (
                                <span
                                    title={t("bookingMode.badgeRequest") || "Cu aprobare proprietar"}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold shrink-0 whitespace-nowrap"
                                >
                                    <Clock className="w-2.5 h-2.5 text-slate-500" />
                                    {t("bookingMode.badgeRequestShort") || "La cerere"}
                                </span>
                            )}
                        </div>

                        {/* Compact Location + Capacity / Hours Row */}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#4B5563] dark:text-gray-400">
                            <span className="inline-flex items-center min-w-0">
                                <MapPin className="w-3.5 h-3.5 mr-1 text-[var(--role-accent)] shrink-0" />
                                <span className="truncate">
                                    {space.city}
                                    {space.district ? ` • ${space.district}` : ""}
                                </span>
                            </span>
                            {space.isService ? (
                                <>
                                    <span className="text-slate-300">·</span>
                                    <span className="inline-flex items-center text-[var(--role-accent)] font-medium whitespace-nowrap">
                                        🕒 {space.availableHours || "09:00 - 18:00"}
                                    </span>
                                </>
                            ) : (
                                <>
                                    <span className="text-slate-300">·</span>
                                    <span className="inline-flex items-center whitespace-nowrap">
                                        <Users className="w-3 h-3 mr-1 text-gray-400" />
                                        {space.capacity} {t("card.pers")}
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span className="inline-flex items-center whitespace-nowrap">
                                        <Ruler className="w-3 h-3 mr-1 text-gray-400" />
                                        {space.size} m²
                                    </span>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Bottom Stack: 1. Price -> 2. Occupancy Info (Screenshot 3) -> 3. Reviews & Status Badge */}
                    <div className="pt-2 border-t border-[#F1F5F9] dark:border-gray-700/70 space-y-2">
                        {/* 1. Price */}
                        <div className="flex items-baseline justify-between gap-2">
                            <div>
                                <span className="font-black text-base text-[var(--role-accent)]">
                                    {customerPrice} RON
                                </span>
                                <span className="text-xs text-gray-500 ml-1">/ h</span>
                            </div>
                            {space.isService && (
                                <span className="inline-flex items-center text-[11px] text-emerald-700 font-bold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                                    {t("service.availabilityNow") || "Disponibil"}
                                </span>
                            )}
                        </div>

                        {/* 2. Occupancy Info (Screenshot 3) — Placed between Price and Reviews */}
                        {occupancy.isOccupiedNow ? (
                            <div className="px-2.5 py-1.5 rounded-xl bg-red-50 border border-red-200 space-y-0.5">
                                <div className="flex items-center justify-between gap-1 text-[10px]">
                                    <div className="flex items-center gap-1.5 font-extrabold text-red-700">
                                        <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                                        <span>{t("card.occupied100")}</span>
                                    </div>
                                    <span className="text-red-700 font-extrabold tracking-wider uppercase truncate">
                                        {occupancy.isCurrentlyBlockedByOwner
                                            ? t("card.otherSources")
                                            : t("card.fullyBookedNow") || "COMPLET REZERVAT"}
                                    </span>
                                </div>
                                <div className="text-[10px] font-bold text-red-700 leading-snug line-clamp-1">
                                    {t("card.blockedDatesLabel")} {blockedPeriods.join(", ")}
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between gap-2 text-[10px] bg-[var(--role-accent-tint)]/45 px-2.5 py-1.5 rounded-xl border border-[var(--role-accent-border)]/70 role-transition">
                                <div className="flex items-center gap-1.5 font-semibold text-[var(--role-accent)] min-w-0">
                                    <span className="w-2 h-2 rounded-full bg-[var(--role-accent)] animate-pulse shrink-0" />
                                    <span className="truncate">
                                        {occupancyPercent}% {t("card.occupiedToday")}
                                    </span>
                                </div>
                                <span className="text-gray-500 font-bold tracking-wider uppercase shrink-0">
                                    {t("card.viaSite")}
                                </span>
                            </div>
                        )}

                        {/* 3. Reviews / Rating + Consistent Verified / New on Site Badge */}
                        <div className="flex items-center justify-between gap-2">
                            <div
                                data-card-rating="true"
                                className="flex items-center gap-1.5 text-[11px] font-bold text-[#111827] dark:text-gray-200 whitespace-nowrap"
                            >
                                <div className="flex items-center gap-0.5 shrink-0">
                                    {[0, 1, 2, 3, 4].map((idx) => (
                                        <Star
                                            key={idx}
                                            className={`w-3 h-3 ${
                                                idx < filledStars
                                                    ? "fill-amber-400 text-amber-500"
                                                    : "fill-gray-200 text-gray-200"
                                            }`}
                                        />
                                    ))}
                                </div>
                                {hasVisibleRating && (
                                    <>
                                        <span>{ratingSummary.averageRating.toFixed(1)}</span>
                                        {ratingSummary.reviewCount > 0 && (
                                            <span className="text-[10px] font-medium text-gray-500">
                                                ({ratingSummary.reviewCount})
                                            </span>
                                        )}
                                    </>
                                )}
                            </div>

                            {isVerifiedListing ? (
                                <span
                                    data-listing-status-badge="verified"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold shrink-0 whitespace-nowrap"
                                >
                                    <Shield className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                    {verifiedBadgeLabel}
                                </span>
                            ) : (
                                <span
                                    data-listing-status-badge="new"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-semibold shrink-0 whitespace-nowrap"
                                >
                                    <Sparkles className="w-2.5 h-2.5 text-sky-600 shrink-0" />
                                    {t("space.newOnSiteBadge") || "Nou pe site"}
                                </span>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}
