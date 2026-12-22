"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface MyGenieBrandProps {
    /**
     * "split" renders the crisp Genie-inside-G emblem badge + MyGenie wordmark (Option 4).
     * "icon" renders only the emblem badge (for compact widgets & mobile badges).
     */
    variant?: "split" | "icon";
    /**
     * "light" for white/light surfaces (dark My + role-accent Genie).
     * "dark" for dark surfaces (dark footer, transparent hero navbar, dark sidebar rails).
     */
    tone?: "light" | "dark";
    /**
     * "sm" (36px), "md" (44px–48px navbar/footer), "lg" (56px auth cards), "xl" (64px).
     */
    size?: "sm" | "md" | "lg" | "xl";
    className?: string;
    wordmarkClassName?: string;
    iconClassName?: string;
}

const BADGE_SIZES: Record<NonNullable<MyGenieBrandProps["size"]>, string> = {
    sm: "w-9 h-9 p-1 rounded-xl",
    md: "w-11 h-11 sm:w-12 sm:h-12 p-1 rounded-xl sm:rounded-2xl",
    lg: "w-14 h-14 p-1.5 rounded-2xl",
    xl: "w-16 h-16 p-1.5 rounded-2xl",
};

const TEXT_SIZES: Record<NonNullable<MyGenieBrandProps["size"]>, string> = {
    sm: "text-base",
    md: "text-xl sm:text-2xl",
    lg: "text-2xl sm:text-3xl",
    xl: "text-3xl",
};

export function MyGenieBrand({
    variant = "split",
    tone = "light",
    size = "md",
    className,
    wordmarkClassName,
    iconClassName,
}: MyGenieBrandProps) {
    // Always use the full-detail Petrol Teal -> Royal Navy + Gold Star emblem
    // inside a crisp white badge so every facial detail, the G ring, and the gold star
    // remain razor-sharp and 100% consistent on BOTH light and dark surfaces.
    const emblem = (
        <span
            className={cn(
                "inline-flex items-center justify-center shrink-0 bg-white select-none transition-transform duration-200",
                tone === "dark"
                    ? "shadow-lg shadow-black/30 ring-2 ring-white/40"
                    : "shadow-sm ring-1 ring-[var(--role-accent-border)]",
                BADGE_SIZES[size],
                iconClassName
            )}
        >
            <img
                src="/brand/mygenie-emblem.png"
                alt="MyGenie"
                className="w-full h-full object-contain"
                draggable={false}
            />
        </span>
    );

    if (variant === "icon") {
        return <span className={cn("inline-flex items-center justify-center", className)}>{emblem}</span>;
    }

    return (
        <span className={cn("inline-flex items-center gap-2.5 shrink-0", className)}>
            {emblem}
            <span
                className={cn(
                    TEXT_SIZES[size],
                    "font-black tracking-tight leading-none",
                    tone === "dark" ? "text-white" : "text-[#111827]",
                    wordmarkClassName
                )}
            >
                My
                <span
                    className={
                        tone === "dark"
                            ? "text-[#93C5FD]"
                            : "text-[var(--role-accent)]"
                    }
                >
                    Genie
                </span>
            </span>
        </span>
    );
}
