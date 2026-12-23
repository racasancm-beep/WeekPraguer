"use client";

import { Space, SpacePhoto } from "@prisma/client";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { SpaceCard } from "./space-card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import type { SpaceRatingSummary } from "@/lib/review-utils";

interface SpaceGridProps {
    spaces: (Space & { photos: SpacePhoto[]; bookings?: any[]; reviews?: any[]; ratingSummary?: SpaceRatingSummary })[];
    isServiceMode?: boolean;
    columnsMode?: "wide" | "split";
}

export function SpaceGrid({ spaces, isServiceMode = false, columnsMode = "wide" }: SpaceGridProps) {
    const { t } = useLanguage();

    if (spaces.length === 0) {
        const resetHref = isServiceMode ? "/explore?type=servicii" : "/explore?type=spaces";
        return (
            <div className="text-center py-20 px-6 bg-white dark:bg-gray-800 rounded-2xl border border-[#E2E8F0] dark:border-gray-700 shadow-sm">
                <h3 className="text-lg font-bold text-[#111827] dark:text-gray-100">{t("grid.noSpaces")}</h3>
                <p className="mt-2 text-[#4B5563] dark:text-gray-400">{t("grid.tryAdjusting")}</p>
                <div className="mt-5">
                    <Link href={resetHref}>
                        <Button
                            type="button"
                            variant="outline"
                            className="rounded-xl border-[#CBD5E1] text-[#111827] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] font-bold gap-2"
                        >
                            <RotateCcw className="w-4 h-4" />
                            <span>{t("filters.reset")}</span>
                        </Button>
                    </Link>
                </div>
            </div>
        );
    }

    const gridClass =
        columnsMode === "split"
            ? "grid grid-cols-1 sm:grid-cols-2 gap-5"
            : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5";

    return (
        <div className={gridClass}>
            {spaces.map((space) => (
                <SpaceCard key={space.id} space={space} />
            ))}
        </div>
    );
}
