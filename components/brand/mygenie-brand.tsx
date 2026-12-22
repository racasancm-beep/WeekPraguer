"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface MyGenieBrandProps {
    /**
     * "split" renders the transparent Genie-inside-G emblem + crisp MyGenie wordmark.
     * "icon" renders only the transparent emblem (no background box, no margin).
     */
    variant?: "split" | "icon";
    /**
     * "light" for white/light surfaces (Petrol Teal -> Royal Navy emblem + dark My / role-accent Genie).
     * "dark" for dark surfaces (luminous Teal -> Sky Blue emblem + white My / sky Genie).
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

const ICON_SIZES: Record<NonNullable<MyGenieBrandProps["size"]>, string> = {
    sm: "w-9 h-9",
    md: "w-11 h-11 sm:w-12 sm:h-12",
    lg: "w-14 h-14",
    xl: "w-16 h-16",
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
    const src =
        tone === "dark"
            ? "/brand/mygenie-emblem-dark.png"
            : "/brand/mygenie-emblem.png";

    const emblem = (
        <img
            src={src}
            alt="MyGenie"
            className={cn(
                ICON_SIZES[size],
                "block object-contain shrink-0 select-none transition-transform duration-200",
                tone === "dark" && "drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]",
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
