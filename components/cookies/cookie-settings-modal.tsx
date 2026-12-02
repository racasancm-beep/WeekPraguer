"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Loader2,
    X,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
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

    const [introExpanded, setIntroExpanded] = useState(false);
    const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});

    if (!isModalOpen) {
        return null;
    }

    const isToggleOn = (key: CookieCategoryKey): boolean => {
        if (key === "necessary") return true;
        return Boolean(draftCategories[key]);
    };

    const toggleCategoryExpand = (key: string) => {
        setExpandedCats((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 sm:p-6 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-modal-title"
        >
            <div className="relative w-full max-w-[740px] max-h-[88vh] flex flex-col rounded-lg bg-white border border-gray-200 shadow-2xl overflow-hidden text-[#111827]">
                {/* Header matching clean white design */}
                <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-gray-200 bg-white shrink-0">
                    <h2
                        id="cookie-modal-title"
                        className="text-lg font-bold text-[#111827] tracking-tight"
                    >
                        {copy.modalTitle}
                    </h2>

                    {(hasConsented || confirmationVisible) && (
                        <button
                            type="button"
                            onClick={confirmationVisible ? dismissConfirmation : closeModal}
                            aria-label="Close"
                            className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    )}
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                    {confirmationVisible ? (
                        <div
                            id="cookie-consent-confirmation"
                            className="my-4 p-6 sm:p-8 rounded-lg bg-gray-50 border border-gray-200 text-center space-y-5"
                        >
                            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-[#188038] flex items-center justify-center">
                                <CheckCircle2 className="w-7 h-7" />
                            </div>
                            <div className="space-y-2 max-w-lg mx-auto">
                                <h3 className="text-lg font-bold text-[#111827]">
                                    {copy.confirmationTitle}
                                </h3>
                                <p className="text-sm font-semibold text-[#111827]">
                                    {copy.confirmationLine1}
                                </p>
                                <p className="text-[13px] text-[#4b5563] leading-relaxed">
                                    {copy.confirmationLine2}
                                </p>
                                <p className="text-[13px] font-medium text-[#188038]">
                                    {copy.confirmationLine3}
                                </p>
                            </div>

                            <div className="flex flex-wrap justify-center gap-2 pt-1">
                                {copy.categories.map((cat) => {
                                    const active = cat.key === "necessary" ? true : Boolean(categories[cat.key]);
                                    return (
                                        <span
                                            key={cat.key}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border ${
                                                active
                                                    ? "bg-white text-[#111827] border-gray-300"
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
                                <button
                                    type="button"
                                    onClick={dismissConfirmation}
                                    className="h-10 px-8 rounded-[4px] bg-black hover:bg-neutral-800 text-white text-[13px] font-semibold transition-colors cursor-pointer"
                                >
                                    {copy.confirmationContinueBtn}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Concise Intro + Blue "Show more" Link matching Screenshot 2 */}
                            <div className="space-y-3 text-[13px] sm:text-sm text-[#374151] leading-relaxed">
                                <p>{copy.introParagraph}</p>
                                <p>
                                    {copy.introNecessaryNote}{" "}
                                    <button
                                        type="button"
                                        onClick={() => setIntroExpanded((prev) => !prev)}
                                        className="text-[#1a73e8] hover:underline font-medium inline cursor-pointer"
                                    >
                                        {introExpanded ? copy.showLess : copy.showMore}
                                    </button>
                                </p>

                                {introExpanded && (
                                    <div className="mt-3 p-4 rounded-md bg-gray-50 border border-gray-200 space-y-4 text-xs sm:text-[13px] text-[#374151]">
                                        <div className="space-y-1.5">
                                            <p className="font-bold text-[#111827]">{copy.introListTitle}</p>
                                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 list-disc pl-5">
                                                {copy.introBullets.map((b) => (
                                                    <li key={b}>{b}</li>
                                                ))}
                                            </ul>
                                            <p className="pt-1">{copy.introChoiceNote} {copy.introModifyNote}</p>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-gray-200">
                                            <div className="space-y-1">
                                                <p className="font-bold text-[#111827]">{copy.consentLoggingTitle}</p>
                                                <p>{copy.consentLoggingIntro}</p>
                                                <ul className="list-disc pl-4 space-y-0.5 text-xs text-[#4b5563]">
                                                    {copy.consentLoggingItems.map((i) => (
                                                        <li key={i}>{i}</li>
                                                    ))}
                                                </ul>
                                                <p className="text-xs italic text-[#4b5563] pt-1">{copy.consentLoggingFootnote}</p>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="font-bold text-[#111827]">{copy.userRightsTitle}</p>
                                                <p>{copy.userRightsIntro}</p>
                                                <ul className="list-disc pl-4 space-y-0.5 text-xs text-[#4b5563]">
                                                    {copy.userRightsItems.map((i) => (
                                                        <li key={i}>{i}</li>
                                                    ))}
                                                </ul>
                                                <p className="text-xs italic text-[#4b5563] pt-1">{copy.userRightsFootnote}</p>
                                            </div>
                                        </div>

                                        <div className="pt-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b5563]">
                                            <span className="font-semibold">
                                                {copy.policyVersionLabel}: v{consentVersion}
                                            </span>
                                            <div className="flex flex-wrap items-center gap-3">
                                                <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="text-[#1a73e8] hover:underline">
                                                    {copy.footerPrivacy}
                                                </Link>
                                                <Link href="/cookies" target="_blank" rel="noopener noreferrer" className="text-[#1a73e8] hover:underline">
                                                    {copy.footerCookiePolicy}
                                                </Link>
                                                <Link href="/terms" target="_blank" rel="noopener noreferrer" className="text-[#1a73e8] hover:underline">
                                                    {copy.footerTerms}
                                                </Link>
                                                <a href="mailto:dpo@MyGenie.com" className="text-[#1a73e8] hover:underline">
                                                    {copy.footerDpo}
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Hairline-Divided Cookie Categories matching Screenshot 2 */}
                            <div className="divide-y divide-gray-200 border-t border-gray-200">
                                {copy.categories.map((cat) => {
                                    const isNecessary = cat.key === "necessary";
                                    const checked = isToggleOn(cat.key);
                                    const isCatExpanded = Boolean(expandedCats[cat.key]);

                                    return (
                                        <div
                                            key={cat.key}
                                            data-cookie-category={cat.key}
                                            data-always-active={isNecessary ? "true" : "false"}
                                            className="py-4"
                                        >
                                            <div className="flex items-center justify-between gap-4">
                                                <button
                                                    type="button"
                                                    onClick={() => toggleCategoryExpand(cat.key)}
                                                    className="flex items-center gap-2 text-left group cursor-pointer"
                                                >
                                                    {isCatExpanded ? (
                                                        <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                                                    ) : (
                                                        <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                                                    )}
                                                    <span className="text-[15px] font-bold text-[#111827] group-hover:text-black">
                                                        {cat.title}
                                                    </span>
                                                </button>

                                                <div className="shrink-0">
                                                    {isNecessary ? (
                                                        <span
                                                            className="text-[13px] font-bold text-[#188038]"
                                                            aria-label={`${cat.title}: ${cat.statusLabel}`}
                                                        >
                                                            {cat.statusLabel}
                                                        </span>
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
                                                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                                                                checked ? "bg-[#111827]" : "bg-[#d1d5db]"
                                                            }`}
                                                        >
                                                            <span
                                                                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                                                                    checked ? "translate-x-[22px]" : "translate-x-0.5"
                                                                }`}
                                                            />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <p className="mt-1.5 pl-6 text-[13px] text-[#4b5563] leading-relaxed">
                                                {cat.description}
                                            </p>

                                            {isCatExpanded && (
                                                <div className="mt-3 ml-6 p-3.5 rounded-md bg-gray-50 border border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#374151]">
                                                    <div className="space-y-1">
                                                        <p className="font-bold text-[#111827]">{cat.examplesTitle}</p>
                                                        <ul className="list-disc pl-4 space-y-0.5">
                                                            {cat.examples.map((ex) => (
                                                                <li key={ex}>{ex}</li>
                                                            ))}
                                                        </ul>
                                                    </div>

                                                    <div className="space-y-2">
                                                        <div>
                                                            <p className="font-bold text-[#111827]">{cat.purposeTitle}</p>
                                                            {cat.purposeIntro && <p className="mt-0.5">{cat.purposeIntro}</p>}
                                                            {cat.purposeText && <p className="mt-0.5">{cat.purposeText}</p>}
                                                            {cat.purposeItems && (
                                                                <ul className="list-disc pl-4 space-y-0.5 mt-0.5">
                                                                    {cat.purposeItems.map((p) => (
                                                                        <li key={p}>{p}</li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                        </div>
                                                        <div className="pt-1.5 border-t border-gray-200 space-y-1">
                                                            <p>
                                                                <span className="font-bold text-[#111827]">{cat.legalBasisTitle}: </span>
                                                                {cat.legalBasis.join(" • ")}
                                                            </p>
                                                            <p>
                                                                <span className="font-bold text-[#111827]">{cat.retentionTitle}: </span>
                                                                {cat.retention}
                                                            </p>
                                                        </div>
                                                        {cat.extraNote && (
                                                            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded p-2">
                                                                {cat.extraNote}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                {/* Equal-Prominence 3-Button Footer matching Screenshot 2 */}
                {!confirmationVisible && (
                    <div className="px-6 py-4 border-t border-gray-200 bg-white shrink-0">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <button
                                type="button"
                                disabled={isSaving}
                                data-cookie-action="reject"
                                onClick={rejectNonEssentialCookies}
                                className="min-h-[44px] py-2 w-full rounded-[4px] border-[1.5px] border-[#111827] bg-white hover:bg-gray-50 text-[#111827] text-[13px] font-semibold leading-tight text-center px-3 flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5 shrink-0" />}
                                <span>{copy.btnRejectAll}</span>
                            </button>

                            <button
                                type="button"
                                disabled={isSaving}
                                data-cookie-action="save"
                                onClick={saveCustomPreferences}
                                className="min-h-[44px] py-2 w-full rounded-[4px] border-[1.5px] border-[#111827] bg-white hover:bg-gray-50 text-[#111827] text-[13px] font-semibold leading-tight text-center px-3 flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5 shrink-0" />}
                                <span>{isSaving ? copy.savingLabel : copy.btnSave}</span>
                            </button>

                            <button
                                type="button"
                                disabled={isSaving}
                                data-cookie-action="accept"
                                onClick={acceptAllCookies}
                                className="min-h-[44px] py-2 w-full rounded-[4px] border-[1.5px] border-black bg-black hover:bg-neutral-800 text-white text-[13px] font-semibold leading-tight text-center px-3 flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
                            >
                                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5 shrink-0" />}
                                <span>{copy.btnAcceptAll}</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
