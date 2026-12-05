"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Cookie, ShieldCheck, Scale, Clock, FileText, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { COOKIE_TRANSLATIONS } from "@/lib/i18n/cookie-translations";
import { useCookieConsent } from "@/components/cookies/cookie-consent-context";
import { COOKIE_POLICY_VERSION } from "@/lib/cookie-consent";

interface ConsentRecordSummary {
    id: string;
    consentStatus: string;
    necessary: boolean;
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
    referral: boolean;
    consentVersion: string;
    createdAt: string;
}

export default function CookiePolicyPage() {
    const { language, t } = useLanguage();
    const copy = COOKIE_TRANSLATIONS[language] || COOKIE_TRANSLATIONS.en;
    const { openModal, lastSavedAt, categories } = useCookieConsent();
    const [latestRecord, setLatestRecord] = useState<ConsentRecordSummary | null>(null);

    useEffect(() => {
        let active = true;
        fetch("/api/cookie-consent")
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
                if (active && json?.latestRecord) {
                    setLatestRecord(json.latestRecord);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [lastSavedAt, categories]);

    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 py-10 px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href="/">
                        <Button variant="ghost" className="pl-0 hover:bg-transparent -ml-2 text-[#111827]">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            {t("common.backToHome")}
                        </Button>
                    </Link>

                    <Button
                        type="button"
                        onClick={openModal}
                        className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl shadow-sm role-transition"
                    >
                        <SlidersHorizontal className="w-4 h-4 mr-2" />
                        {copy.policyPageOpenSettingsBtn}
                    </Button>
                </div>

                <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-gray-700">
                    <div className="p-8 border-b border-[#E2E8F0] dark:border-gray-700 bg-[#F8FAFC] dark:from-gray-800 dark:to-gray-900 text-center space-y-3">
                        <div className="w-16 h-16 bg-[#F1F5F9] border border-[#E2E8F0] rounded-2xl flex items-center justify-center mx-auto">
                            <Cookie className="w-8 h-8 text-[var(--role-accent)]" />
                        </div>
                        <h1 className="text-3xl font-black text-[#111827] dark:text-white tracking-tight">
                            {copy.policyPageTitle}
                        </h1>
                        <p className="text-sm text-[#4B5563] dark:text-gray-300 max-w-2xl mx-auto">
                            {copy.policyPageSubtitle}
                        </p>
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)] text-xs font-bold text-[var(--role-accent)]">
                            {copy.policyVersionLabel}: v{COOKIE_POLICY_VERSION}
                        </span>
                    </div>

                    <div className="p-6 sm:p-8 space-y-8 text-sm text-gray-700 dark:text-gray-300">
                        {/* Introduction */}
                        <section className="space-y-3">
                            <p className="font-semibold text-[#111827] dark:text-white">{copy.introParagraph}</p>
                            <p className="text-xs font-bold uppercase tracking-wider text-[var(--role-accent)]">{copy.introListTitle}</p>
                            <ul className="grid sm:grid-cols-2 gap-1.5 text-sm">
                                {copy.introBullets.map((b) => (
                                    <li key={b} className="flex items-start gap-2">
                                        <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[var(--role-accent)] shrink-0" />
                                        <span>{b}</span>
                                    </li>
                                ))}
                            </ul>
                            <p className="text-[#4B5563] dark:text-gray-400">{copy.introNecessaryNote}</p>
                        </section>

                        {/* Latest Recorded Consent */}
                        <section className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-gray-900 border border-[#E2E8F0] dark:border-gray-700 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-sm font-black uppercase tracking-wider text-[#111827] dark:text-white">
                                    {copy.consentRecordSectionTitle}
                                </h2>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={openModal}
                                    className="border-[var(--role-accent)] text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/40 font-bold text-xs rounded-xl"
                                >
                                    {copy.policyPageOpenSettingsBtn}
                                </Button>
                            </div>
                            {latestRecord ? (
                                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                                    <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-[#E2E8F0] dark:border-gray-700">
                                        <p className="text-gray-400 uppercase font-bold text-[10px]">{copy.consentRecordStatus}</p>
                                        <p className="font-black text-[#111827] dark:text-white mt-0.5">{latestRecord.consentStatus}</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-[#E2E8F0] dark:border-gray-700">
                                        <p className="text-gray-400 uppercase font-bold text-[10px]">{copy.consentRecordVersion}</p>
                                        <p className="font-black text-[var(--role-accent)] mt-0.5">v{latestRecord.consentVersion}</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-[#E2E8F0] dark:border-gray-700">
                                        <p className="text-gray-400 uppercase font-bold text-[10px]">{copy.consentRecordTimestamp}</p>
                                        <p className="font-bold text-gray-800 dark:text-gray-200 mt-0.5">
                                            {new Date(latestRecord.createdAt).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-gray-500">{copy.consentRecordEmpty}</p>
                            )}
                        </section>

                        {/* All 5 Categories */}
                        <section className="space-y-4">
                            <h2 className="text-xl font-black text-[#111827] dark:text-white">{copy.categoriesHeading}</h2>
                            {copy.categories.map((cat) => (
                                <div key={cat.key} className="p-5 rounded-2xl border border-[#E2E8F0] dark:border-gray-700 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="font-black text-base text-[#111827] dark:text-white">{cat.title}</h3>
                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)]">
                                            {cat.alwaysActiveBadge || cat.statusLabel}
                                        </span>
                                    </div>
                                    <p>{cat.description}</p>
                                    <div className="grid sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-gray-100 dark:border-gray-700">
                                        <div>
                                            <p className="font-bold uppercase text-gray-500 mb-1">{cat.examplesTitle}</p>
                                            <ul className="list-disc pl-4 space-y-0.5">
                                                {cat.examples.map((ex) => (
                                                    <li key={ex}>{ex}</li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div className="space-y-2">
                                            <div>
                                                <p className="font-bold uppercase text-gray-500 mb-1">{cat.purposeTitle}</p>
                                                {cat.purposeText && <p>{cat.purposeText}</p>}
                                                {cat.purposeItems && (
                                                    <ul className="list-disc pl-4 space-y-0.5">
                                                        {cat.purposeItems.map((p) => (
                                                            <li key={p}>{p}</li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                            <div className="flex items-start gap-1.5">
                                                <Scale className="w-3.5 h-3.5 text-[var(--role-accent)] mt-0.5 shrink-0" />
                                                <div>
                                                    <span className="font-bold">{cat.legalBasisTitle}: </span>
                                                    <span>{cat.legalBasis.join(" • ")}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-start gap-1.5">
                                                <Clock className="w-3.5 h-3.5 text-[var(--role-accent)] mt-0.5 shrink-0" />
                                                <div>
                                                    <span className="font-bold">{cat.retentionTitle}: </span>
                                                    <span>{cat.retention}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {cat.extraNote && (
                                        <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-3">
                                            {cat.extraNote}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </section>

                        {/* Consent Logging + User Rights */}
                        <div className="grid sm:grid-cols-2 gap-4">
                            <section className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-gray-900 border border-[#E2E8F0] dark:border-gray-700 space-y-2 text-xs">
                                <div className="flex items-center gap-2 font-black text-[#111827] dark:text-white">
                                    <FileText className="w-4 h-4 text-[var(--role-accent)]" />
                                    <h3>{copy.consentLoggingTitle}</h3>
                                </div>
                                <p className="font-semibold">{copy.consentLoggingIntro}</p>
                                <ul className="list-disc pl-4 space-y-0.5">
                                    {copy.consentLoggingItems.map((i) => (
                                        <li key={i}>{i}</li>
                                    ))}
                                </ul>
                                <p className="italic text-gray-500">{copy.consentLoggingFootnote}</p>
                            </section>

                            <section className="p-5 rounded-2xl bg-[#F8FAFC] dark:bg-gray-900 border border-[#E2E8F0] dark:border-gray-700 space-y-2 text-xs">
                                <div className="flex items-center gap-2 font-black text-[#111827] dark:text-white">
                                    <ShieldCheck className="w-4 h-4 text-[var(--role-accent)]" />
                                    <h3>{copy.userRightsTitle}</h3>
                                </div>
                                <p className="font-semibold">{copy.userRightsIntro}</p>
                                <ul className="list-disc pl-4 space-y-0.5">
                                    {copy.userRightsItems.map((i) => (
                                        <li key={i}>{i}</li>
                                    ))}
                                </ul>
                                <p className="italic text-gray-500">{copy.userRightsFootnote}</p>
                            </section>
                        </div>

                        <div className="p-5 rounded-2xl bg-[var(--role-accent-tint)]/55 dark:bg-gray-900 border border-[var(--role-accent-border)] dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                            <a href="mailto:dpo@MyGenie.com" className="font-bold text-[var(--role-accent)] hover:underline">
                                {copy.footerDpo}: dpo@MyGenie.com
                            </a>
                            <div className="flex items-center gap-4 font-semibold text-[#4B5563] dark:text-gray-300">
                                <Link href="/privacy" className="hover:text-[var(--role-accent)]">{copy.footerPrivacy}</Link>
                                <Link href="/terms" className="hover:text-[var(--role-accent)]">{copy.footerTerms}</Link>
                                <Link href="/gdpr" className="hover:text-[var(--role-accent)]">{copy.footerGdpr}</Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
