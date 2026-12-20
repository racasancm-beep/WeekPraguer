"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { normalizePlatformLang } from "@/lib/auth-validation";

const CHECKING_LABELS: Record<"ro" | "en" | "hu" | "de", string> = {
    ro: "Se verifică domeniul emailului...",
    en: "Verifying email domain...",
    hu: "Email-domain ellenőrzése...",
    de: "E-Mail-Domain wird geprüft...",
};

const FIX_LABELS: Record<"ro" | "en" | "hu" | "de", string> = {
    ro: "Folosește",
    en: "Use",
    hu: "Használd:",
    de: "Verwenden:",
};

interface EmailDomainFeedbackProps {
    isChecking: boolean;
    errorMessage: string | null;
    suggestedDomain?: string;
    language?: string | null;
    variant?: "light" | "dark";
    onApplySuggestion?: () => void;
}

export function EmailDomainFeedback({
    isChecking,
    errorMessage,
    suggestedDomain,
    language,
    variant = "light",
    onApplySuggestion,
}: EmailDomainFeedbackProps) {
    const lang = normalizePlatformLang(language);

    if (isChecking) {
        return (
            <p
                data-email-domain-checking="true"
                className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                    variant === "dark" ? "text-[#93C5FD]" : "text-slate-500"
                }`}
            >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{CHECKING_LABELS[lang]}</span>
            </p>
        );
    }

    if (!errorMessage) {
        return null;
    }

    return (
        <div
            role="alert"
            data-email-domain-error="true"
            className={`mt-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium flex items-start justify-between gap-2 ${
                variant === "dark"
                    ? "bg-rose-500/15 border border-rose-400/40 text-rose-200"
                    : "bg-rose-50 border border-rose-200 text-rose-700"
            }`}
        >
            <div className="flex items-start gap-1.5 min-w-0">
                <AlertTriangle
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                        variant === "dark" ? "text-rose-300" : "text-rose-600"
                    }`}
                />
                <span className="leading-snug break-words">{errorMessage}</span>
            </div>
            {suggestedDomain && onApplySuggestion && (
                <button
                    type="button"
                    onClick={onApplySuggestion}
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors ${
                        variant === "dark"
                            ? "bg-rose-400/25 hover:bg-rose-400/40 text-white"
                            : "bg-white hover:bg-rose-100 text-rose-800 border border-rose-300"
                    }`}
                >
                    {FIX_LABELS[lang]} @{suggestedDomain}
                </button>
            )}
        </div>
    );
}
