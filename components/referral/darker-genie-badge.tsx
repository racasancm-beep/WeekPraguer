"use client";

import React from "react";
import { useLanguage } from "@/lib/i18n/language-context";

interface DarkerGenieBadgeProps {
    level: number; // 0 to 7
    size?: "sm" | "md" | "lg" | "xl";
    showTooltip?: boolean;
    className?: string;
}

export function DarkerGenieBadge({
    level = 0,
    size = "md",
    showTooltip = true,
    className = "",
}: DarkerGenieBadgeProps) {
    const { t } = useLanguage();
    const safeLevel = Math.min(7, Math.max(0, level));
    const levelFraction = safeLevel / 7;
    const isGoldLevel = safeLevel === 7;

    const sizeClasses = {
        sm: "w-14 h-14",
        md: "w-20 h-20",
        lg: "w-32 h-32",
        xl: "w-48 h-48",
    };

    const dimension = sizeClasses[size] || sizeClasses.md;

    const levelDescriptions = [
        `${t("referral.genieLevel") || "Genie Level"} 0`,
        `${t("referral.genieLevel") || "Genie Level"} 1`,
        `${t("referral.genieLevel") || "Genie Level"} 2`,
        `${t("referral.genieLevel") || "Genie Level"} 3`,
        `${t("referral.genieLevel") || "Genie Level"} 4`,
        `${t("referral.genieLevel") || "Genie Level"} 5`,
        `${t("referral.genieLevel") || "Genie Level"} 6`,
        `${t("referral.genieLevel") || "Genie Level"} 7`,
    ];

    return (
        <div
            className={`relative inline-flex items-center justify-center shrink-0 select-none rounded-xl bg-gradient-to-br from-[var(--role-accent-tint)]/80 to-white dark:from-gray-800 dark:to-gray-900 border border-[var(--role-accent-border)] dark:border-gray-700 p-1 group/badge ${dimension} ${className} role-transition`}
            title={showTooltip ? levelDescriptions[safeLevel] : undefined}
        >
            {/* Ambient Aura */}
            <div
                className="absolute inset-0 rounded-xl blur-md transition-all duration-300 pointer-events-none"
                style={{
                    background: isGoldLevel
                        ? "radial-gradient(circle, rgba(218,165,32,0.6) 0%, transparent 70%)"
                        : `radial-gradient(circle, rgba(15,92,102,${0.3 + levelFraction * 0.5}) 0%, transparent 70%)`,
                    opacity: 0.6 + levelFraction * 0.4,
                }}
            />

            {/* Level 0: Translucent White Genie */}
            <img
                src="/genie-translucent.png?v=7lvl"
                alt="Genie"
                className="relative w-full h-full object-contain pointer-events-none transition-all duration-300"
                style={{
                    opacity: Math.max(0.2, 1 - levelFraction * 0.8),
                    filter: "drop-shadow(0 2px 4px rgba(15,92,102,0.25))",
                }}
            />

            {/* Levels 1..6: Darker Solid Genie */}
            {safeLevel > 0 && !isGoldLevel && (
                <img
                    src="/genie-solid.png?v=7lvl"
                    alt={`Genie Level ${safeLevel}`}
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-all duration-300"
                    style={{
                        opacity: levelFraction,
                        filter: `brightness(${1.1 - levelFraction * 0.45}) contrast(${1 + levelFraction * 0.3}) drop-shadow(0 2px 6px rgba(0,0,0,${0.3 + levelFraction * 0.4}))`,
                    }}
                />
            )}

            {/* Level 7: Golden Crown & Jewels Dark Genie */}
            {isGoldLevel && (
                <img
                    src="/genie-gold.png?v=7lvl"
                    alt="Gold Level 7 Genie"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none animate-pulse transition-opacity duration-300"
                    style={{
                        filter: "contrast(1.15) drop-shadow(0 2px 8px rgba(218,165,32,0.7))",
                    }}
                />
            )}

            {/* Tiny Level Pill Badge */}
            <span
                className={`absolute bottom-0.5 right-0.5 font-black rounded-full border shadow-sm ${
                    size === "lg" || size === "xl" ? "text-[11px] px-2 py-0.5" : "text-[9px] px-1.5 py-0.5"
                } ${
                    isGoldLevel
                        ? "bg-amber-400 text-amber-950 border-amber-300"
                        : safeLevel > 0
                        ? "bg-gray-900 text-white border-gray-700"
                        : "bg-[var(--role-accent-tint)] text-[var(--role-accent)] border-[var(--role-accent-border)]"
                }`}
            >
                L{safeLevel}
            </span>
        </div>
    );
}
