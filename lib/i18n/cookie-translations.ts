"use client";

import { useEffect, useState } from "react";
import type { Language } from "@/lib/i18n/language-context";
import type { CookieCategoryKey } from "@/lib/cookie-consent";
import { cookieRo } from "./cookie-locales/ro";

export interface CookieCategoryCopy {
    key: CookieCategoryKey;
    title: string;
    statusLabel: string;
    toggleLabel: string;
    alwaysActiveBadge?: string;
    description: string;
    examplesTitle: string;
    examples: string[];
    purposeTitle: string;
    purposeIntro?: string;
    purposeItems?: string[];
    purposeText?: string;
    legalBasisTitle: string;
    legalBasis: string[];
    retentionTitle: string;
    retention: string;
    extraNote?: string;
}

export interface CookieTranslations {
    modalTitle: string;
    policyVersionLabel: string;
    introParagraph: string;
    introListTitle: string;
    introBullets: string[];
    introChoiceNote: string;
    introNecessaryNote: string;
    introModifyNote: string;
    categoriesHeading: string;
    statusHeading: string;
    toggleOn: string;
    toggleOff: string;
    toggleDisabled: string;
    categories: CookieCategoryCopy[];
    consentLoggingTitle: string;
    consentLoggingIntro: string;
    consentLoggingItems: string[];
    consentLoggingFootnote: string;
    userRightsTitle: string;
    userRightsIntro: string;
    userRightsItems: string[];
    userRightsFootnote: string;
    btnSave: string;
    btnAcceptAll: string;
    btnRejectAll: string;
    savingLabel: string;
    footerPrivacy: string;
    footerCookiePolicy: string;
    footerTerms: string;
    footerDpo: string;
    footerGdpr: string;
    confirmationTitle: string;
    confirmationLine1: string;
    confirmationLine2: string;
    confirmationLine3: string;
    confirmationContinueBtn: string;
    permanentFooterLink: string;
    consentRecordSectionTitle: string;
    consentRecordEmpty: string;
    consentRecordVersion: string;
    consentRecordStatus: string;
    consentRecordTimestamp: string;
    policyPageTitle: string;
    policyPageSubtitle: string;
    policyPageOpenSettingsBtn: string;
    showMore: string;
    showLess: string;
}

const cookieLocaleCache: Partial<Record<Language, CookieTranslations>> = {
    ro: cookieRo,
};

const pendingCookieLoads: Partial<Record<Language, Promise<CookieTranslations>>> = {};

export async function loadCookieTranslations(lang: Language): Promise<CookieTranslations> {
    if (cookieLocaleCache[lang]) {
        return cookieLocaleCache[lang]!;
    }
    if (!pendingCookieLoads[lang]) {
        pendingCookieLoads[lang] = (async () => {
            let loaded: CookieTranslations;
            switch (lang) {
                case "en":
                    loaded = (await import("./cookie-locales/en")).cookieEn;
                    break;
                case "hu":
                    loaded = (await import("./cookie-locales/hu")).cookieHu;
                    break;
                case "de":
                    loaded = (await import("./cookie-locales/de")).cookieDe;
                    break;
                case "ro":
                default:
                    loaded = cookieRo;
                    break;
            }
            cookieLocaleCache[lang] = loaded;
            return loaded;
        })();
    }
    return pendingCookieLoads[lang]!;
}

/**
 * Loads the cookie policy translations lazily for non-default languages (`en`, `hu`, `de`),
 * keeping only `ro` in the initial JS bundle.
 */
export function useCookieTranslations(
    language: Language,
    enabled = true
): CookieTranslations {
    const [copyMap, setCopyMap] = useState<Partial<Record<Language, CookieTranslations>>>(() => ({
        ...cookieLocaleCache,
    }));

    useEffect(() => {
        if (!enabled || copyMap[language]) return;
        let active = true;
        loadCookieTranslations(language)
            .then((loaded) => {
                if (!active) return;
                setCopyMap((prev) => (prev[language] ? prev : { ...prev, [language]: loaded }));
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, [language, enabled, copyMap]);

    return copyMap[language] || cookieRo;
}
