"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cookie } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { COOKIE_TRANSLATIONS } from "@/lib/i18n/cookie-translations";
import { useCookieConsent } from "@/components/cookies/cookie-consent-context";

export function GlobalCookieFooter() {
    const pathname = usePathname();
    const { language } = useLanguage();
    const copy = COOKIE_TRANSLATIONS[language] || COOKIE_TRANSLATIONS.en;
    const { openModal } = useCookieConsent();

    // Homepage already renders a comprehensive footer containing the permanent Privacy & Cookie Settings link.
    if (pathname === "/") {
        return null;
    }

    const hasSidebar =
        pathname?.startsWith("/admin") ||
        pathname?.startsWith("/owner") ||
        pathname?.startsWith("/dashboard");

    return (
        <footer
            id="global-cookie-footer"
            className={`w-full border-t border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-950/95 text-xs text-gray-600 dark:text-gray-400 py-3.5 px-4 sm:px-6 ${
                hasSidebar ? "md:pl-68" : ""
            }`}
        >
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <span className="font-semibold text-gray-500">
                    &copy; {new Date().getFullYear()} MyGenie
                </span>

                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                    <Link href="/privacy" className="hover:text-[#008080] transition-colors">
                        {copy.footerPrivacy}
                    </Link>
                    <Link href="/cookies" className="hover:text-[#008080] transition-colors">
                        {copy.footerCookiePolicy}
                    </Link>
                    <Link href="/terms" className="hover:text-[#008080] transition-colors">
                        {copy.footerTerms}
                    </Link>
                    <Link href="/gdpr" className="hover:text-[#008080] transition-colors">
                        {copy.footerGdpr}
                    </Link>
                    <button
                        type="button"
                        onClick={openModal}
                        data-cookie-settings-trigger="true"
                        className="inline-flex items-center gap-1.5 font-bold text-[#006F6F] hover:text-[#008080] underline underline-offset-2 cursor-pointer"
                    >
                        <Cookie className="w-3.5 h-3.5" />
                        <span>{copy.permanentFooterLink}</span>
                    </button>
                </div>
            </div>
        </footer>
    );
}
