"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/i18n/language-context";
import { COOKIE_TRANSLATIONS } from "@/lib/i18n/cookie-translations";
import { useCookieConsent } from "@/components/cookies/cookie-consent-context";

export function FloatingCookieButton() {
    const pathname = usePathname();
    const { language } = useLanguage();
    const copy = COOKIE_TRANSLATIONS[language] || COOKIE_TRANSLATIONS.en;
    const { isModalOpen, openModal } = useCookieConsent();

    if (isModalOpen) {
        return null;
    }

    const isHomePage = pathname === "/";

    return (
        <button
            type="button"
            onClick={openModal}
            data-cookie-settings-trigger="true"
            aria-label={copy.permanentFooterLink}
            title={copy.permanentFooterLink}
            className={`fixed left-4 z-50 w-12 h-12 rounded-xl bg-white border border-gray-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.18)] hover:scale-105 active:scale-95 transition-transform flex items-center justify-center cursor-pointer ${
                isHomePage ? "bottom-[74px] sm:bottom-4" : "bottom-4"
            }`}
        >
            {/* Bitten cookie outline icon matching reference screenshot */}
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="#243040"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-7 h-7"
                aria-hidden="true"
            >
                <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
                <circle cx="8.5" cy="9.5" r="1.2" />
                <circle cx="10.5" cy="15.5" r="1.4" />
                <circle cx="15.5" cy="14" r="1.1" />
                <circle cx="7.5" cy="13.5" r="0.7" fill="#243040" />
                <circle cx="13.5" cy="10.5" r="0.7" fill="#243040" />
            </svg>
        </button>
    );
}
