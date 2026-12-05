"use client";

import React, { useState, useRef, useEffect } from "react";
import { useLanguage, LANGUAGES, Language } from "@/lib/i18n/language-context";
import { Globe, ChevronDown, Check } from "lucide-react";

export function LanguageSelector({
    variant = "dropdown",
    theme = "light",
}: {
    variant?: "dropdown" | "pill";
    theme?: "light" | "dark";
}) {
    const { language, setLanguage, t } = useLanguage();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    const currentLang = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    if (variant === "pill") {
        return (
            <div className="inline-flex items-center p-1 bg-[#F8FAFC] border border-[#CBD5E1] rounded-full shadow-inner">
                {LANGUAGES.map((l) => {
                    const active = l.code === language;
                    return (
                        <button
                            key={l.code}
                            type="button"
                            onClick={() => setLanguage(l.code)}
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold role-transition ${
                                active
                                    ? "bg-[var(--role-accent)] text-white shadow-sm"
                                    : "text-[#4B5563] hover:text-[var(--role-accent)]"
                            }`}
                        >
                            <span>{l.flag}</span>
                            <span className="uppercase text-[11px]">{l.code}</span>
                        </button>
                    );
                })}
            </div>
        );
    }

    const isDarkTheme = theme === "dark";

    return (
        <div className="relative inline-block text-left" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border role-transition shadow-sm focus:outline-none ${
                    isDarkTheme
                        ? "bg-white/15 backdrop-blur-md text-white border-white/30 hover:bg-white/25 hover:border-white/50"
                        : "bg-[#F8FAFC] text-[#111827] border-[#CBD5E1] hover:border-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/35"
                }`}
                aria-expanded={open}
            >
                <span className="text-sm">{currentLang.flag}</span>
                <span className="font-semibold">{currentLang.label}</span>
                <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                        open
                            ? isDarkTheme
                                ? "rotate-180 text-white"
                                : "rotate-180 text-[var(--role-accent)]"
                            : isDarkTheme
                            ? "text-white/80"
                            : "text-gray-500"
                    }`}
                />
            </button>

            {open && (
                <div className="absolute right-0 mt-2 w-44 rounded-2xl bg-white shadow-xl border border-[#E2E8F0] py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3 py-1.5 border-b border-gray-100 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        {t("common.selectLanguage")}
                    </div>
                    {LANGUAGES.map((l) => {
                        const active = l.code === language;
                        return (
                            <button
                                key={l.code}
                                type="button"
                                onClick={() => {
                                    setLanguage(l.code);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors ${
                                    active
                                        ? "bg-[var(--role-accent-tint)]/60 text-[var(--role-accent)] font-bold"
                                        : "text-gray-700 hover:bg-[#F8FAFC]"
                                }`}
                            >
                                <div className="flex items-center gap-2.5">
                                    <span className="text-base">{l.flag}</span>
                                    <span>{l.label}</span>
                                </div>
                                {active && <Check className="w-3.5 h-3.5 text-[var(--role-accent)]" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
