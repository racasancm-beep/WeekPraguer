"use client";

import React from "react";
import Link from "next/link";
import {
    ShieldCheck,
    Lock,
    Cookie,
    CheckCircle2,
    FileText,
    Scale,
    Clock,
    X,
    Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { LanguageSelector } from "@/components/ui/language-selector";
import { COOKIE_TRANSLATIONS } from "@/lib/i18n/cookie-translations";
import { useCookieConsent } from "@/components/cookies/cookie-consent-context";
import type { CookieCategoryKey } from "@/lib/cookie-consent";

export function CookieSettingsModal() {
    const { language } = useLanguage();
    const copy = COOKIE_TRANSLATIONS[language] || COOKIE_TRANSLATIONS.en;

    const {
        isModalOpen,
        hasConsented,
        isSaving,
        confirmationVisible,
        consentVersion,
        draftCategories,
        categories,
        closeModal,
        setDraftCategory,
        saveCustomPreferences,
        acceptAllCookies,
        rejectNonEssentialCookies,
        dismissConfirmation,
    } = useCookieConsent();

    if (!isModalOpen) {
        return null;
    }

    const isToggleOn = (key: CookieCategoryKey): boolean => {
        if (key === "necessary") return true;
        return Boolean(draftCategories[key]);
    };

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-6 animate-in fade-in duration-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-modal-title"
        >
            <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-gray-950 border border-teal-200 dark:border-teal-900 shadow-2xl overflow-hidden">
                {/* Sticky Header */}
                <div className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 bg-gradient-to-r from-[#F0F9F9] via-white to-[#F0F9F9] dark:from-gray-900 dark:via-gray-950 dark:to-gray-900 border-b border-teal-100 dark:border-gray-800 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[#008080] text-white flex items-center justify-center shadow-md shadow-[#008080]/20 shrink-0">
                            <Cookie className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h2
                                id="cookie-modal-title"
                                className="text-lg sm:text-xl font-black text-gray-900 dark:text-white tracking-tight truncate"
                            >
                                {copy.modalTitle}
                            </h2>
                            <p className="text-[11px] font-bold text-[#006F6F] dark:text-teal-400">
                                {copy.policyVersionLabel}: v{consentVersion}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <LanguageSelector variant="dropdown" />
                        {hasConsented && !confirmationVisible && (
                            <button
                                type="button"
                                onClick={closeModal}
                                aria-label="Close"
                                className="p-2 rounded-xl text-gray-500 hover:text-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-6 text-sm text-gray-700 dark:text-gray-300">
                    {confirmationVisible ? (
                        <div
                            id="cookie-consent-confirmation"
                            className="my-4 p-6 sm:p-8 rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-800 text-center space-y-5"
                        >
                            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg">
                                <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <div className="space-y-2 max-w-xl mx-auto">
                                <h3 className="text-xl font-black text-emerald-950 dark:text-emerald-200">
                                    {copy.confirmationTitle}
                                </h3>
                                <p className="text-sm font-bold text-emerald-900 dark:text-emerald-100">
                                    {copy.confirmationLine1}
                                </p>
                                <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 leading-relaxed">
                                    {copy.confirmationLine2}
                                </p>
                                <p className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                                    {copy.confirmationLine3}
                                </p>
                            </div>

                            {/* Quick Summary of Active Categories */}
                            <div className="flex flex-wrap justify-center gap-2 pt-1">
                                {copy.categories.map((cat) => {
                                    const active = cat.key === "necessary" ? true : Boolean(categories[cat.key]);
                                    return (
                                        <span
                                            key={cat.key}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                                                active
                                                    ? "bg-white text-emerald-800 border-emerald-300"
                                                    : "bg-gray-100 text-gray-500 border-gray-200"
                                            }`}
                                        >
                                            <span>{cat.title}</span>
                                            <span>•</span>
                                            <span>{active ? copy.toggleOn : copy.toggleOff}</span>
                                        </span>
                                    );
                                })}
                            </div>

                            <div className="pt-2">
                                <Button
                                    type="button"
                                    onClick={dismissConfirmation}
                                    className="bg-[#008080] hover:bg-[#006F6F] text-white font-bold px-8 h-11 rounded-2xl shadow-md"
                                >
                                    {copy.confirmationContinueBtn}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Introduction Section */}
                            <section className="p-4 sm:p-5 rounded-2xl bg-[#F7FAFA] dark:bg-gray-900 border border-[#DCEAEA] dark:border-gray-800 space-y-3">
                                <p className="font-semibold text-gray-900 dark:text-gray-100 leading-relaxed">
                                    {copy.introParagraph}
                                </p>
                                <div>
                                    <p className="font-bold text-xs uppercase tracking-wider text-[#006F6F] dark:text-teal-400 mb-2">
                                        {copy.introListTitle}
                                    </p>
                                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm">
                                        {copy.introBullets.map((item) => (
                                            <li key={item} className="flex items-start gap-2">
                                                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#008080] shrink-0" />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <div className="pt-2 border-t border-[#DCEAEA] dark:border-gray-800 space-y-1 text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                                    <p className="font-semibold text-gray-800 dark:text-gray-200">{copy.introChoiceNote}</p>
                                    <p>{copy.introNecessaryNote}</p>
                                    <p>{copy.introModifyNote}</p>
                                </div>
                            </section>

                            {/* Cookie Categories */}
                            <section className="space-y-4">
                                <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
                                    {copy.categoriesHeading}
                                </h3>

                                <div className="space-y-4">
                                    {copy.categories.map((cat) => {
                                        const isNecessary = cat.key === "necessary";
                                        const checked = isToggleOn(cat.key);

                                        return (
                                            <div
                                                key={cat.key}
                                                data-cookie-category={cat.key}
                                                className={`rounded-2xl border-2 p-4 sm:p-5 transition-colors ${
                                                    checked
                                                        ? "border-teal-200 bg-white dark:bg-gray-900 dark:border-teal-800"
                                                        : "border-gray-200 bg-gray-50/60 dark:bg-gray-900/60 dark:border-gray-800"
                                                }`}
                                            >
                                                {/* Category Header + Accessible Toggle */}
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-gray-800">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <h4 className="text-sm sm:text-base font-black text-gray-900 dark:text-white tracking-tight">
                                                                {cat.title}
                                                            </h4>
                                                            {cat.alwaysActiveBadge ? (
                                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-extrabold">
                                                                    {cat.alwaysActiveBadge}
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 text-[11px] font-bold">
                                                                    {copy.statusHeading}: {cat.statusLabel}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                                                            {cat.description}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
                                                        {isNecessary ? (
                                                            <div
                                                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-500"
                                                                title={cat.toggleLabel}
                                                            >
                                                                <Lock className="w-3.5 h-3.5 text-emerald-700" />
                                                                <span>{cat.toggleLabel}</span>
                                                                <button
                                                                    type="button"
                                                                    role="switch"
                                                                    aria-checked={true}
                                                                    aria-label={cat.title}
                                                                    disabled
                                                                    className="relative inline-flex h-5 w-9 items-center rounded-full bg-[#008080] opacity-75 cursor-not-allowed"
                                                                >
                                                                    <span className="inline-block h-3.5 w-3.5 translate-x-[18px] rounded-full bg-white shadow-xs" />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                role="switch"
                                                                aria-checked={checked}
                                                                aria-label={cat.title}
                                                                onClick={() =>
                                                                    setDraftCategory(
                                                                        cat.key as Exclude<CookieCategoryKey, "necessary">,
                                                                        !checked
                                                                    )
                                                                }
                                                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-black transition-all cursor-pointer ${
                                                                    checked
                                                                        ? "bg-teal-50 border-[#008080] text-[#006F6F]"
                                                                        : "bg-white border-gray-300 text-gray-600 hover:border-gray-400"
                                                                }`}
                                                            >
                                                                <span>{checked ? copy.toggleOn : copy.toggleOff}</span>
                                                                <span
                                                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                                                        checked ? "bg-[#008080]" : "bg-gray-300"
                                                                    }`}
                                                                >
                                                                    <span
                                                                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                                                                            checked ? "translate-x-[18px]" : "translate-x-1"
                                                                        }`}
                                                                    />
                                                                </span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Examples, Purpose, Legal Basis, Retention */}
                                                <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                                    <div className="space-y-1.5">
                                                        <p className="font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 text-[10px]">
                                                            {cat.examplesTitle}
                                                        </p>
                                                        <ul className="space-y-1 text-gray-700 dark:text-gray-300">
                                                            {cat.examples.map((ex) => (
                                                                <li key={ex} className="flex items-start gap-1.5">
                                                                    <span className="mt-1.5 w-1 h-1 rounded-full bg-gray-400 shrink-0" />
                                                                    <span>{ex}</span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>

                                                    <div className="space-y-3">
                                                        <div className="space-y-1">
                                                            <p className="font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 text-[10px]">
                                                                {cat.purposeTitle}
                                                            </p>
                                                            {cat.purposeIntro && (
                                                                <p className="font-semibold text-gray-800 dark:text-gray-200">
                                                                    {cat.purposeIntro}
                                                                </p>
                                                            )}
                                                            {cat.purposeText && (
                                                                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                                                                    {cat.purposeText}
                                                                </p>
                                                            )}
                                                            {cat.purposeItems && (
                                                                <ul className="space-y-1 text-gray-700 dark:text-gray-300">
                                                                    {cat.purposeItems.map((p) => (
                                                                        <li key={p} className="flex items-start gap-1.5">
                                                                            <span className="mt-1.5 w-1 h-1 rounded-full bg-[#008080] shrink-0" />
                                                                            <span>{p}</span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                        </div>

                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                                                            <div>
                                                                <p className="font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 text-[10px] flex items-center gap-1">
                                                                    <Scale className="w-3 h-3 text-[#008080]" />
                                                                    <span>{cat.legalBasisTitle}</span>
                                                                </p>
                                                                <ul className="mt-0.5 space-y-0.5 text-gray-800 dark:text-gray-200 font-semibold">
                                                                    {cat.legalBasis.map((lb) => (
                                                                        <li key={lb}>{lb}</li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                            <div>
                                                                <p className="font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 text-[10px] flex items-center gap-1">
                                                                    <Clock className="w-3 h-3 text-[#008080]" />
                                                                    <span>{cat.retentionTitle}</span>
                                                                </p>
                                                                <p className="mt-0.5 text-gray-800 dark:text-gray-200 font-semibold">
                                                                    {cat.retention}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {cat.extraNote && (
                                                    <div className="mt-3 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 font-medium leading-relaxed">
                                                        {cat.extraNote}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* Consent Logging Notice + User Rights */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <section className="p-4 rounded-2xl bg-slate-50 dark:bg-gray-900 border border-slate-200 dark:border-gray-800 space-y-2 text-xs">
                                    <div className="flex items-center gap-2 font-black text-gray-900 dark:text-white uppercase tracking-wider">
                                        <FileText className="w-4 h-4 text-[#008080]" />
                                        <h4>{copy.consentLoggingTitle}</h4>
                                    </div>
                                    <p className="font-semibold text-gray-700 dark:text-gray-300">{copy.consentLoggingIntro}</p>
                                    <ul className="space-y-1 text-gray-600 dark:text-gray-400">
                                        {copy.consentLoggingItems.map((item) => (
                                            <li key={item} className="flex items-start gap-1.5">
                                                <span className="mt-1.5 w-1 h-1 rounded-full bg-[#008080] shrink-0" />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="pt-1 text-gray-600 dark:text-gray-400 italic">{copy.consentLoggingFootnote}</p>
                                </section>

                                <section className="p-4 rounded-2xl bg-slate-50 dark:bg-gray-900 border border-slate-200 dark:border-gray-800 space-y-2 text-xs">
                                    <div className="flex items-center gap-2 font-black text-gray-900 dark:text-white uppercase tracking-wider">
                                        <ShieldCheck className="w-4 h-4 text-[#008080]" />
                                        <h4>{copy.userRightsTitle}</h4>
                                    </div>
                                    <p className="font-semibold text-gray-700 dark:text-gray-300">{copy.userRightsIntro}</p>
                                    <ul className="space-y-1 text-gray-600 dark:text-gray-400">
                                        {copy.userRightsItems.map((item) => (
                                            <li key={item} className="flex items-start gap-1.5">
                                                <span className="mt-1.5 w-1 h-1 rounded-full bg-[#008080] shrink-0" />
                                                <span>{item}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <p className="pt-1 text-gray-600 dark:text-gray-400 italic">{copy.userRightsFootnote}</p>
                                </section>
                            </div>
                        </>
                    )}
                </div>

                {/* Sticky Footer: 3 Equal-Prominence Action Buttons + Legal Links */}
                <div className="px-5 sm:px-7 py-4 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 space-y-3 shrink-0">
                    {!confirmationVisible && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isSaving}
                                data-cookie-action="reject"
                                onClick={rejectNonEssentialCookies}
                                className="h-11 w-full rounded-xl border-2 border-[#008080] bg-white hover:bg-teal-50 text-[#006F6F] font-bold text-xs sm:text-sm px-3"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                                {copy.btnRejectAll}
                            </Button>

                            <Button
                                type="button"
                                disabled={isSaving}
                                data-cookie-action="save"
                                onClick={saveCustomPreferences}
                                className="h-11 w-full rounded-xl bg-[#008080] hover:bg-[#006F6F] text-white font-bold text-xs sm:text-sm px-3 shadow-sm"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                                {isSaving ? copy.savingLabel : copy.btnSave}
                            </Button>

                            <Button
                                type="button"
                                variant="outline"
                                disabled={isSaving}
                                data-cookie-action="accept"
                                onClick={acceptAllCookies}
                                className="h-11 w-full rounded-xl border-2 border-[#008080] bg-teal-50/70 hover:bg-teal-100 text-[#006F6F] font-bold text-xs sm:text-sm px-3"
                            >
                                {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                                {copy.btnAcceptAll}
                            </Button>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                        <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-[#008080] underline-offset-2 hover:underline">
                            {copy.footerPrivacy}
                        </Link>
                        <span>•</span>
                        <Link href="/cookies" target="_blank" rel="noopener noreferrer" className="hover:text-[#008080] underline-offset-2 hover:underline">
                            {copy.footerCookiePolicy}
                        </Link>
                        <span>•</span>
                        <Link href="/terms" target="_blank" rel="noopener noreferrer" className="hover:text-[#008080] underline-offset-2 hover:underline">
                            {copy.footerTerms}
                        </Link>
                        <span>•</span>
                        <a href="mailto:dpo@MyGenie.com" className="hover:text-[#008080] underline-offset-2 hover:underline">
                            {copy.footerDpo}
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
