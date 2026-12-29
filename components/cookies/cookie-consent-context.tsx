"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
    ALL_ACCEPTED_CATEGORIES,
    COOKIE_POLICY_VERSION,
    CookieCategories,
    CookieCategoryKey,
    ConsentStatus,
    DEFAULT_COOKIE_CATEGORIES,
    StoredCookieConsent,
    clearNonEssentialCookies,
    getOrCreateVisitorId,
    isConsentCurrent,
    normalizeCategories,
    readStoredConsent,
    writeClientConsentCookie,
} from "@/lib/cookie-consent";

const LEGAL_READING_ROUTES = ["/privacy", "/cookies", "/terms", "/gdpr"];

interface CookieConsentContextValue {
    isInitialized: boolean;
    hasConsented: boolean;
    isModalOpen: boolean;
    isSaving: boolean;
    confirmationVisible: boolean;
    consentVersion: string;
    categories: CookieCategories;
    draftCategories: CookieCategories;
    lastSavedAt: string | null;
    lastConsentStatus: ConsentStatus | null;
    hasCategoryConsent: (category: CookieCategoryKey) => boolean;
    openModal: () => void;
    closeModal: () => void;
    setDraftCategory: (key: Exclude<CookieCategoryKey, "necessary">, value: boolean) => void;
    saveCustomPreferences: () => Promise<void>;
    acceptAllCookies: () => Promise<void>;
    rejectNonEssentialCookies: () => Promise<void>;
    dismissConfirmation: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | undefined>(undefined);

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const [isInitialized, setIsInitialized] = useState(false);
    const [hasConsented, setHasConsented] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [confirmationVisible, setConfirmationVisible] = useState(false);
    const [categories, setCategories] = useState<CookieCategories>(DEFAULT_COOKIE_CATEGORIES);
    const [draftCategories, setDraftCategories] = useState<CookieCategories>(DEFAULT_COOKIE_CATEGORIES);
    const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
    const [lastConsentStatus, setLastConsentStatus] = useState<ConsentStatus | null>(null);

    const isLegalReadingRoute = useMemo(() => {
        if (!pathname) return false;
        return LEGAL_READING_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
    }, [pathname]);

    useEffect(() => {
        const stored = readStoredConsent();
        if (stored && isConsentCurrent(stored)) {
            const normalized = normalizeCategories(stored.categories);
            setCategories(normalized);
            setDraftCategories(normalized);
            setHasConsented(true);
            setLastSavedAt(stored.updatedAt);
            setLastConsentStatus(stored.consentStatus);
            setIsModalOpen(false);
            clearNonEssentialCookies(normalized);
        } else {
            // Block all non-essential cookies until valid consent for current policy version is given
            setCategories(DEFAULT_COOKIE_CATEGORIES);
            setDraftCategories(DEFAULT_COOKIE_CATEGORIES);
            setHasConsented(false);
            clearNonEssentialCookies(DEFAULT_COOKIE_CATEGORIES);
            setIsModalOpen(!isLegalReadingRoute);
        }
        setIsInitialized(true);
    }, [isLegalReadingRoute]);

    const openModal = useCallback(() => {
        setConfirmationVisible(false);
        setDraftCategories(hasConsented ? categories : DEFAULT_COOKIE_CATEGORIES);
        setIsModalOpen(true);
    }, [hasConsented, categories]);

    const closeModal = useCallback(() => {
        if (!hasConsented) return;
        setConfirmationVisible(false);
        setIsModalOpen(false);
    }, [hasConsented]);

    const dismissConfirmation = useCallback(() => {
        setConfirmationVisible(false);
        setIsModalOpen(false);
    }, []);

    const setDraftCategory = useCallback((key: Exclude<CookieCategoryKey, "necessary">, value: boolean) => {
        setDraftCategories((prev) => ({
            ...prev,
            necessary: true,
            [key]: value,
        }));
    }, []);

    const submitConsent = useCallback(async (consentStatus: ConsentStatus, nextCategories: CookieCategories) => {
        setIsSaving(true);
        const normalized = normalizeCategories(nextCategories);
        const visitorId = getOrCreateVisitorId();
        const nowIso = new Date().toISOString();

        const stored: StoredCookieConsent = {
            version: COOKIE_POLICY_VERSION,
            visitorId,
            consentStatus,
            categories: normalized,
            updatedAt: nowIso,
        };

        // Immediately enforce cookie state on client and close the modal without an extra confirmation screen
        writeClientConsentCookie(stored);
        setCategories(normalized);
        setDraftCategories(normalized);
        setHasConsented(true);
        setLastSavedAt(nowIso);
        setLastConsentStatus(consentStatus);
        setConfirmationVisible(false);
        setIsModalOpen(false);

        try {
            const res = await fetch("/api/cookie-consent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    consentStatus,
                    categories: normalized,
                    consentVersion: COOKIE_POLICY_VERSION,
                    visitorId,
                }),
            });
            if (res.ok) {
                const json = await res.json();
                if (json?.timestamp) {
                    setLastSavedAt(String(json.timestamp));
                }
            }
        } catch (err) {
            console.error("Error logging GDPR cookie consent:", err);
        } finally {
            setIsSaving(false);
        }
    }, []);

    const saveCustomPreferences = useCallback(async () => {
        await submitConsent("CUSTOM", draftCategories);
    }, [submitConsent, draftCategories]);

    const acceptAllCookies = useCallback(async () => {
        await submitConsent("ACCEPTED_ALL", ALL_ACCEPTED_CATEGORIES);
    }, [submitConsent]);

    const rejectNonEssentialCookies = useCallback(async () => {
        await submitConsent("REJECTED_NON_ESSENTIAL", DEFAULT_COOKIE_CATEGORIES);
    }, [submitConsent]);

    const hasCategoryConsent = useCallback(
        (category: CookieCategoryKey) => {
            if (category === "necessary") return true;
            if (!hasConsented) return false;
            return Boolean(categories[category]);
        },
        [hasConsented, categories]
    );

    const value = useMemo<CookieConsentContextValue>(
        () => ({
            isInitialized,
            hasConsented,
            isModalOpen,
            isSaving,
            confirmationVisible,
            consentVersion: COOKIE_POLICY_VERSION,
            categories,
            draftCategories,
            lastSavedAt,
            lastConsentStatus,
            hasCategoryConsent,
            openModal,
            closeModal,
            setDraftCategory,
            saveCustomPreferences,
            acceptAllCookies,
            rejectNonEssentialCookies,
            dismissConfirmation,
        }),
        [
            isInitialized,
            hasConsented,
            isModalOpen,
            isSaving,
            confirmationVisible,
            categories,
            draftCategories,
            lastSavedAt,
            lastConsentStatus,
            hasCategoryConsent,
            openModal,
            closeModal,
            setDraftCategory,
            saveCustomPreferences,
            acceptAllCookies,
            rejectNonEssentialCookies,
            dismissConfirmation,
        ]
    );

    return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>;
}

export function useCookieConsent() {
    const ctx = useContext(CookieConsentContext);
    if (!ctx) {
        throw new Error("useCookieConsent must be used within a CookieConsentProvider");
    }
    return ctx;
}
