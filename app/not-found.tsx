"use client";

import Link from "next/link";
import { Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";

export default function NotFoundPage() {
    const { t } = useLanguage();

    return (
        <div className="min-h-[75vh] bg-[#F8FAFC] flex items-center justify-center px-4 py-16">
            <div className="max-w-md w-full bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-8 text-center space-y-5">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[var(--role-accent-tint)] text-[var(--role-accent)] text-2xl font-black border border-[var(--role-accent-border)]">
                    404
                </div>
                <div className="space-y-2">
                    <h1 className="text-2xl font-black text-[#111827]">
                        {t("error.notFoundTitle")}
                    </h1>
                    <p className="text-sm text-[#4B5563] leading-relaxed">
                        {t("error.notFoundDesc")}
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
                    <Link href="/">
                        <Button className="w-full sm:w-auto bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl gap-2">
                            <Home className="w-4 h-4" />
                            <span>{t("common.backToHome")}</span>
                        </Button>
                    </Link>
                    <Link href="/explore?type=spaces">
                        <Button
                            variant="outline"
                            className="w-full sm:w-auto border-[#CBD5E1] text-[#111827] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] font-bold rounded-xl gap-2"
                        >
                            <Search className="w-4 h-4" />
                            <span>{t("nav.explore")}</span>
                        </Button>
                    </Link>
                </div>
            </div>
        </div>
    );
}
