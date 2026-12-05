"use client";

import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";

export default function PrivacyPolicyPage() {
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

                <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-gray-700">
                    <div className="p-8 border-b border-[#E2E8F0] dark:border-gray-700 bg-[#F8FAFC] text-center">
                        <div className="w-16 h-16 bg-[#F1F5F9] border border-[#E2E8F0] dark:bg-gray-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <ShieldCheck className="w-8 h-8 text-[var(--role-accent)]" />
                        </div>
                        <h1 className="text-3xl font-black text-[#111827] dark:text-white">{t("privacy.title")}</h1>
                        <p className="mt-2 text-[#4B5563] dark:text-gray-400">{t("privacy.updated")}</p>
                    </div>

                    <div className="p-8 prose max-w-none">
                        <section className="mb-8">
                            <h2 className="text-xl font-semibold text-[#111827] dark:text-white mb-4">{t("privacy.s1Title")}</h2>
                            <p className="text-[#4B5563] dark:text-gray-300 leading-relaxed">
                                {t("privacy.s1Body")}
                            </p>
                        </section>

                        <section className="mb-8">
                            <h2 className="text-xl font-semibold text-[#111827] dark:text-white mb-4">{t("privacy.s2Title")}</h2>
                            <p className="text-[#4B5563] dark:text-gray-300 leading-relaxed">
                                {t("privacy.s2Body")}
                            </p>
                        </section>

                        <section className="mb-8">
                            <h2 className="text-xl font-semibold text-[#111827] dark:text-white mb-4">{t("privacy.s3Title")}</h2>
                            <p className="text-[#4B5563] dark:text-gray-300 leading-relaxed">
                                {t("privacy.s3Body")}
                            </p>
                        </section>

                        <section className="mb-8">
                            <h2 className="text-xl font-semibold text-[#111827] dark:text-white mb-4">{t("privacy.s4Title")}</h2>
                            <p className="text-[#4B5563] dark:text-gray-300 leading-relaxed">
                                {t("privacy.s4Body")}
                            </p>
                        </section>

                        <div className="mt-12 p-6 bg-[var(--role-accent-tint)]/55 dark:bg-gray-900 rounded-xl border border-[var(--role-accent-border)] dark:border-gray-700">
                            <p className="text-sm text-[var(--role-accent)] font-semibold">
                                {t("privacy.contact")}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
