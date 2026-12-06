"use client";

import { Space, SpacePhoto } from "@prisma/client";
import { SpaceCard } from "./space-card";
import { useLanguage } from "@/lib/i18n/language-context";
import type { SpaceRatingSummary } from "@/lib/review-utils";

interface SpaceGridProps {
    spaces: (Space & { photos: SpacePhoto[]; bookings?: any[]; reviews?: any[]; ratingSummary?: SpaceRatingSummary })[];
}

export function SpaceGrid({ spaces }: SpaceGridProps) {
    const { t } = useLanguage();

    if (spaces.length === 0) {
        return (
            <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-[#E2E8F0] dark:border-gray-700 shadow-sm">
                <h3 className="text-lg font-bold text-[#111827] dark:text-gray-100">{t("grid.noSpaces")}</h3>
                <p className="mt-2 text-[#4B5563] dark:text-gray-400">{t("grid.tryAdjusting")}</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {spaces.map((space) => (
                <SpaceCard key={space.id} space={space} />
            ))}
        </div>
    );
}
