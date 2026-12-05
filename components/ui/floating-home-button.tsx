"use client";

import Link from "next/link";
import { Home } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";

export function FloatingHomeButton() {
    const pathname = usePathname();
    const { t } = useLanguage();
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    // Don't show the button if not mounted or already on the home page or in messages
    if (!mounted || pathname === "/" || pathname?.startsWith("/messages")) return null;

    return (
        <Link
            href="/"
            className="fixed bottom-2.5 right-2.5 sm:bottom-6 sm:right-6 z-40 flex items-center justify-center w-10 h-10 sm:w-14 sm:h-14 bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white rounded-full shadow-xl hover:shadow-2xl role-transition hover:-translate-y-1 group"
            aria-label={t("common.backToHome")}
        >
            <Home className="w-5 h-5 sm:w-6 sm:h-6 group-hover:scale-110 transition-transform duration-300" />

            {/* Tooltip on hover */}
            <span className="hidden sm:block absolute right-full mr-4 bg-gray-900 text-white text-sm font-semibold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none whitespace-nowrap">
                {t("common.backToHome")}
            </span>
        </Link>
    );
}
