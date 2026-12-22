"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface MyGenieBrandProps {
    /**
     * "split" renders the compact Genie-inside-G emblem + crisp MyGenie wordmark (Option 4).
     * "icon" renders only the emblem (for compact mobile badges, floating Referral Genie, and Support Chat).
     */
    variant?: "split" | "icon";
    /**
     * "light" for white/light surfaces (Petrol Teal -> Royal Navy emblem + dark My / role-accent Genie).
     * "dark" for dark surfaces like the #0F172A footer, transparent hero nav, or dark sidebar rails.
     */
    tone?: "light" | "dark";
    /**
     * "sm" (32px), "md" (36px - default navbar), "lg" (44px - auth/footer), "xl" (56px).
     */
    size?: "sm" | "md" | "lg" | "xl";
    className?: string;
    wordmarkClassName?: string;
    iconClassName?: string;
}

const ICON_SIZES: Record<NonNullable<MyGenieBrandProps["size"]>, string> = {
    sm: "w-8 h-8",
    md: "w-9 h-9",
    lg: "w-11 h-11",
    xl: "w-14 h-14",
};

const TEXT_SIZES: Record<NonNullable<MyGenieBrandProps["size"]>, string> = {
    sm: "text-base",
    md: "text-xl",
    lg: "text-2xl",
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
    const src =
        tone === "dark"
            ? "/brand/mygenie-emblem-white.png"
            : "/brand/mygenie-emblem.png";

    const emblem = (
        <img
            src={src}
            alt="MyGenie"
            className={cn(
                ICON_SIZES[size],
                "object-contain shrink-0 select-none transition-transform duration-200",
                iconClassName
            )}
            draggable={false}
        />
    );

    if (variant === "icon") {
        return <span className={cn("inline-flex items-center justify-center", className)}>{emblem}</span>;
    }

    return (
        <span className={cn("inline-flex items-center gap-2 shrink-0", className)}>
            {emblem}
            <span
                className={cn(
                    TEXT_SIZES[size],
                    "font-extrabold tracking-tight leading-none",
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
