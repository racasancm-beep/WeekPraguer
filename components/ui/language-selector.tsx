"use client";

import React, { useState, useRef, useEffect } from "react";
import { useLanguage, LANGUAGES, Language } from "@/lib/i18n/language-context";
import { ChevronDown, Check } from "lucide-react";

const COUNTRY_DISPLAY_CODE: Record<Language, string> = {
    ro: "RO",
    en: "GB",
    hu: "HU",
    de: "DE",
};

function CountryFlag({ code, className = "w-5 h-3.5" }: { code: Language; className?: string }) {
    if (code === "ro") {
        return (
            <svg viewBox="0 0 3 2" className={`${className} rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)] shrink-0`} aria-hidden="true">
                <rect width="1" height="2" x="0" fill="#002B7F" />
                <rect width="1" height="2" x="1" fill="#FCD116" />
                <rect width="1" height="2" x="2" fill="#CE1126" />
            </svg>
        );
    }
    if (code === "en") {
        return (
            <svg viewBox="0 0 60 36" className={`${className} rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)] shrink-0`} aria-hidden="true">
                <rect width="60" height="36" fill="#012169" />
                <path d="M0 0 L60 36 M60 0 L0 36" stroke="#FFFFFF" strokeWidth="6" />
                <path d="M0 0 L60 36 M60 0 L0 36" stroke="#C8102E" strokeWidth="2.4" />
                <path d="M30 0 V36 M0 18 H60" stroke="#FFFFFF" strokeWidth="10" />
                <path d="M30 0 V36 M0 18 H60" stroke="#C8102E" strokeWidth="6" />
            </svg>
        );
    }
    if (code === "hu") {
        return (
            <svg viewBox="0 0 3 2" className={`${className} rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)] shrink-0`} aria-hidden="true">
                <rect width="3" height="0.67" y="0" fill="#CE2939" />
                <rect width="3" height="0.67" y="0.665" fill="#FFFFFF" />
                <rect width="3" height="0.67" y="1.33" fill="#477050" />
            </svg>
        );
    }
    return (
        <svg viewBox="0 0 3 2" className={`${className} rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)] shrink-0`} aria-hidden="true">
            <rect width="3" height="0.67" y="0" fill="#000000" />
            <rect width="3" height="0.67" y="0.665" fill="#DD0000" />
            <rect width="3" height="0.67" y="1.33" fill="#FFCE00" />
        </svg>
    );
}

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
    const currentDisplayCode = COUNTRY_DISPLAY_CODE[currentLang.code] || "RO";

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
                    const displayCode = COUNTRY_DISPLAY_CODE[l.code];
                    return (
                        <button
                            key={l.code}
                            type="button"
                            title={l.label}
                            aria-label={l.label}
                            onClick={() => setLanguage(l.code)}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold role-transition ${
                                active
                                    ? "bg-[var(--role-accent)] text-white shadow-sm"
                                    : "text-[#4B5563] hover:text-[var(--role-accent)]"
                            }`}
                        >
                            <CountryFlag code={l.code} className="w-4 h-3" />
                            <span className="uppercase text-[11px]">{displayCode}</span>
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
                title={currentLang.label}
                aria-label={`${t("common.selectLanguage")}: ${currentLang.label}`}
                onClick={() => setOpen(!open)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold border role-transition shadow-sm focus:outline-none ${
                    isDarkTheme
                        ? "bg-white/15 backdrop-blur-md text-white border-white/30 hover:bg-white/25 hover:border-white/50"
                        : "bg-[#F8FAFC] text-[#111827] border-[#CBD5E1] hover:border-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/35"
                }`}
                aria-expanded={open}
            >
                <CountryFlag code={currentLang.code} className="w-5 h-3.5" />
                <span className="font-bold tracking-wide">{currentDisplayCode}</span>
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
                <div className="absolute right-0 mt-2 w-32 rounded-2xl bg-white shadow-xl border border-[#E2E8F0] py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    {LANGUAGES.map((l) => {
                        const active = l.code === language;
                        const displayCode = COUNTRY_DISPLAY_CODE[l.code];
                        return (
                            <button
                                key={l.code}
                                type="button"
                                title={l.label}
                                aria-label={l.label}
                                onClick={() => {
                                    setLanguage(l.code);
                                    setOpen(false);
                                }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors ${
                                    active
                                        ? "bg-[var(--role-accent-tint)]/60 text-[var(--role-accent)] font-bold"
                                        : "text-gray-700 hover:bg-[#F8FAFC] font-semibold"
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <CountryFlag code={l.code} className="w-5 h-3.5" />
                                    <span className="tracking-wide">{displayCode}</span>
                                </div>
                                {active && <Check className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
