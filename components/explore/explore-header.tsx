"use client";

import { useLanguage } from "@/lib/i18n/language-context";

interface ExploreHeaderProps {
    isServiceMode: boolean;
    count: number;
    variant?: "default" | "glass-ribbon";
}

export function ExploreHeader({ isServiceMode, count, variant = "default" }: ExploreHeaderProps) {
    const { t } = useLanguage();
    const isRibbon = variant === "glass-ribbon";

    return (
        <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-4 ${isRibbon ? "mb-4" : "mb-6"}`}>
            <div>
                <h1
                    className={`text-2xl sm:text-3xl font-black tracking-tight ${
                        isRibbon
                            ? "text-white drop-shadow-[0_2px_10px_rgba(15,23,42,0.45)]"
                            : "text-[#111827] dark:text-gray-100"
                    }`}
                >
                    {isServiceMode ? t("explore.servicesTitle") : t("explore.title")}
                </h1>
                <p
                    className={`mt-1 text-xs sm:text-sm font-medium ${
                        isRibbon
                            ? "text-white/85 drop-shadow-[0_1px_6px_rgba(15,23,42,0.35)]"
                            : "text-[#4B5563] dark:text-gray-400"
                    }`}
                >
                    {isServiceMode
                        ? `${t("explore.servicesSubtitle")} (${count} ${count === 1 ? (t("service.unitSingular") || "serviciu") : (t("service.unitPlural") || "servicii")}).`
                        : `${t("explore.subtitle")} (${count} ${t("explore.spacesAvailable")}).`}
                </p>
            </div>
        </div>
    );
}
