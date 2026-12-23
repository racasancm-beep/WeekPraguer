"use client";

import { Space, SpacePhoto } from "@prisma/client";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, Users, Ruler, Star, Zap, Clock } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";
import { getActiveSpaceOccupancy } from "@/lib/space-occupancy";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import { computeSpaceRatingSummary, SpaceRatingSummary } from "@/lib/review-utils";
import { OptimizedListingImage } from "@/components/ui/optimized-listing-image";
import { getSpacePath } from "@/lib/seo";

interface SpaceCardProps {
    space: Space & {
        photos: SpacePhoto[];
        bookings?: any[];
        reviews?: any[];
        ratingSummary?: SpaceRatingSummary;
        isService?: boolean;
        serviceCategory?: string | null;
        availableHours?: string | null;
    };
}

export function SpaceCard({ space }: SpaceCardProps) {
    const { t, translateCategory } = useLanguage();

    // Occupancy & Owner Block logic (active right now only)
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

    return (
        <Card className="overflow-hidden hover:shadow-lg transition-all duration-300 border border-[#E2E8F0] hover:border-[var(--role-accent)]/50 rounded-2xl group bg-white role-transition">
            <Link href={getSpacePath(space)} className="aspect-video w-full bg-gray-100 relative group overflow-hidden block">
                {space.photos[0] ? (
                    <OptimizedListingImage
                        src={space.photos[0].url}
                        alt={space.name}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400">
                        {t("card.noImage")}
                    </div>
                )}
                {(space.serviceCategory || space.category) && (
                    <div className="absolute top-2.5 left-2.5 bg-[var(--role-accent)]/90 text-white backdrop-blur-md px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider shadow-sm flex items-center gap-1 role-transition">
                        {space.isService && <span>★</span>}
                        {space.isService ? (space.serviceCategory || space.category || "Serviciu") : translateCategory(space.category)}
                    </div>
                )}
                {space.photos.length > 1 && (
                    <div className="absolute bottom-2.5 right-2.5 bg-black/60 text-white backdrop-blur-sm px-2 py-0.5 rounded-md text-[11px] font-medium">
                        📷 {space.photos.length}
                    </div>
                )}
            </Link>

            <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="font-bold text-base line-clamp-1 text-[#111827] group-hover:text-[var(--role-accent)] transition-colors min-w-0" title={space.name}>
                        {space.name}
                    </h3>
                    {(space as any).bookingMode === "INSTANT_BOOK" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold shrink-0 whitespace-nowrap">
                            <Zap className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                            {t("bookingMode.badgeInstant") || "Rezervare Instant"}
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold shrink-0 whitespace-nowrap">
                            <Clock className="w-2.5 h-2.5 text-slate-500" />
                            {t("bookingMode.badgeRequest") || "Cu aprobare proprietar"}
                        </span>
                    )}
                </div>
                <div className="flex items-center text-xs text-[#4B5563] mb-3">
                    <MapPin className="w-3.5 h-3.5 mr-1 text-[var(--role-accent)] flex-shrink-0" />
                    <span className="truncate">{space.city}{space.district ? ` • ${space.district}` : ""}</span>
                </div>

                {space.isService ? (
                    <div className="grid grid-cols-2 gap-2 text-xs text-[#4B5563] mb-3">
                        <div className="flex items-center text-[var(--role-accent)] font-medium truncate">
                            <span className="mr-1">🕒</span>
                            {space.availableHours || "09:00 - 18:00"}
                        </div>
                        <div className="flex items-center text-emerald-700 font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></span>
                            {t("service.availabilityNow") || "Disponibil"}
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2 text-xs text-[#4B5563] mb-3">
                        <div className="flex items-center">
                            <Users className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                            {space.capacity} {t("card.pers")}
                        </div>
                        <div className="flex items-center">
                            <Ruler className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                            {space.size} m²
                        </div>
                    </div>
                )}

                <p className="text-xs text-[#4B5563] line-clamp-2 h-8">
                    {space.description}
                </p>

                {occupancy.isOccupiedNow ? (
                    <div className="mt-3 px-2.5 py-2 rounded-lg bg-red-50 border border-red-200 space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                            <div className="flex items-center gap-1.5 font-extrabold text-red-700">
                                <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></span>
                                {t("card.occupied100")}
                            </div>
                            <span className="text-red-700 font-extrabold tracking-wider uppercase">
                                {occupancy.isCurrentlyBlockedByOwner
                                    ? t("card.otherSources")
                                    : (t("card.fullyBookedNow") || "COMPLET REZERVAT")}
                            </span>
                        </div>
                        <div className="text-[10px] font-bold text-red-700 leading-snug break-words">
                            {t("card.blockedDatesLabel")} {blockedPeriods.join(", ")}
                        </div>
                    </div>
                ) : (
                    <div className="mt-3 flex items-center justify-between text-[10px] bg-[var(--role-accent-tint)]/55 px-2.5 py-1.5 rounded-lg border border-[var(--role-accent-border)]/70 role-transition">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--role-accent)]">
                            <span className="w-2 h-2 rounded-full bg-[var(--role-accent)] animate-pulse"></span>
                            {occupancyPercent}% {t("card.occupiedToday")}
                        </div>
                        <span className="text-gray-500 font-bold tracking-wider">{t("card.viaSite")}</span>
                    </div>
                )}
            </CardContent>

            <CardFooter className="p-4 pt-3 flex items-center justify-between gap-2 border-t border-[#E2E8F0] mt-1">
                <div className="min-w-0">
                    <div>
                        <span className="font-black text-lg text-[var(--role-accent)]">
                            {calculateSpaceCustomerPrice(space.hourlyRate, space.isService, (space as any).platformFeePercent)} RON
                        </span>
                        <span className="text-xs text-gray-500 ml-1">/ h</span>
                    </div>
                    <div
                        data-card-rating="true"
                        className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#111827] whitespace-nowrap"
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
                        {hasVisibleRating ? (
                            <>
                                <span>{ratingSummary.averageRating.toFixed(1)}</span>
                                {ratingSummary.reviewCount > 0 && (
                                    <span className="text-[10px] font-medium text-gray-500">
                                        ({ratingSummary.reviewCount})
                                    </span>
                                )}
                            </>
                        ) : (
                            <span className="text-[10px] font-semibold text-sky-700">
                                {t("space.newOnSiteBadge") || "Nou pe site"}
                            </span>
                        )}
                    </div>
                </div>
                <Link href={getSpacePath(space)} className="shrink-0">
                    <Button size="sm" className="bg-[#111827] hover:bg-[var(--role-accent)] text-white rounded-xl text-xs font-semibold h-8 px-3.5 role-transition">
                        {space.isService ? (t("card.viewService") || "Vezi Serviciul") : t("card.viewSpace")}
                    </Button>
                </Link>
            </CardFooter>
        </Card>
    );
}
