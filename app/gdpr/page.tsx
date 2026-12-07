"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";

export default function GDPRPage() {
    const { t } = useLanguage();

    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <Link href="/">
                        <Button variant="ghost" className="pl-0 hover:bg-transparent -ml-2 text-[#111827]">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            {t("common.backToHome")}
                        </Button>
                    </Link>
                </div>

                <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-gray-700 min-h-[240px]" />
            </div>
        </div>
    );
}
