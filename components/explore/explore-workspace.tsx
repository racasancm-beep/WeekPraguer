"use client";

import React, { useState } from "react";
import { Map as MapIcon, List } from "lucide-react";
import { SpaceFilters } from "./space-filters";
import { SpaceGrid } from "./space-grid";
import MapComponent from "@/components/ui/map-component";
import { useLanguage } from "@/lib/i18n/language-context";
import type { AmenityCategoryGroup } from "@/lib/amenities-utils";

interface ExploreWorkspaceProps {
    spaces: any[];
    isServiceMode: boolean;
    centerLat: number;
    centerLng: number;
    initialType?: string;
    initialCategory?: string;
    initialQuery?: string;
    initialCity?: string;
    topSpaceCities: string[];
    topServiceCities: string[];
    amenityCategories: AmenityCategoryGroup[];
}

export function ExploreWorkspace({
    spaces,
    isServiceMode,
    centerLat,
    centerLng,
    initialType,
    initialCategory,
    initialQuery,
    initialCity,
    topSpaceCities,
    topServiceCities,
    amenityCategories,
}: ExploreWorkspaceProps) {
    const { t } = useLanguage();
    const [showMap, setShowMap] = useState(false);
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    return (
        <div className="space-y-5">
            {/* Full-Width Top Category Strip + Unified Compact Filter Bar */}
            <React.Suspense
                fallback={
                    <div className="h-28 animate-pulse bg-white dark:bg-gray-800 rounded-2xl border border-[#E2E8F0]" />
                }
            >
                <SpaceFilters
                    initialType={initialType}
                    initialCategory={initialCategory}
                    initialQuery={initialQuery}
                    initialCity={initialCity}
                    topSpaceCities={topSpaceCities}
                    topServiceCities={topServiceCities}
                    amenityCategories={amenityCategories}
                    resultsCount={spaces.length}
                    showMap={showMap}
                    onToggleMap={() => setShowMap((prev) => !prev)}
                    onMobileDrawerChange={setMobileFiltersOpen}
                />
            </React.Suspense>

            {/* Main Listing Area: Full-Width 4-Column Grid OR Split-Screen Map Mode */}
            {showMap ? (
                <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
                    {/* Mobile Map (shown on top when toggled on mobile) */}
                    <div className="lg:hidden w-full h-[65vh] min-h-[380px]">
                        <MapComponent
                            lat={centerLat}
                            lng={centerLng}
                            zoom={13}
                            showDirectionsLink={false}
                            spaces={spaces}
                        />
                    </div>

                    {/* Desktop Left: 2-Column Scrollable Cards */}
                    <div className="hidden lg:block lg:col-span-7">
                        <SpaceGrid spaces={spaces} isServiceMode={isServiceMode} columnsMode="split" />
                    </div>

                    {/* Desktop Right: Sticky Split-Screen Map */}
                    <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-24">
                        <div className="w-full h-[calc(100vh-130px)] min-h-[520px]">
                            <MapComponent
                                lat={centerLat}
                                lng={centerLng}
                                zoom={13}
                                showDirectionsLink={false}
                                spaces={spaces}
                            />
                        </div>
                    </div>
                </div>
            ) : (
                <SpaceGrid spaces={spaces} isServiceMode={isServiceMode} columnsMode="wide" />
            )}

            {/* Mobile Floating Centered Map/List Toggle (Auto-hides while Filters drawer is open) */}
            {!mobileFiltersOpen && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 lg:hidden">
                    <button
                        type="button"
                        onClick={() => setShowMap((prev) => !prev)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white text-xs font-extrabold shadow-xl border border-white/15 transition-transform active:scale-95 whitespace-nowrap"
                    >
                        {showMap ? (
                            <>
                                <List className="w-4 h-4" />
                                <span>{t("explore.showList") || "Listă"}</span>
                            </>
                        ) : (
                            <>
                                <MapIcon className="w-4 h-4" />
                                <span>{t("explore.mapLabel") || "Hartă"}</span>
                            </>
                        )}
                    </button>
                </div>
            )}
        </div>
    );
}
