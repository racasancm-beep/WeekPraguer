"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
    type EmailValidationReason,
    getEmailDomainErrorMessage,
    normalizeEmail,
    validateEmailSyntaxAndDomain,
} from "@/lib/auth-validation";

type DomainCheckStatus = "empty" | "typing" | "checking" | "valid" | "invalid";

const clientDomainMxCache = new Map<string, boolean>();

export interface EmailDomainCheckState {
    status: DomainCheckStatus;
    isValid: boolean;
    isChecking: boolean;
    errorMessage: string | null;
    suggestedDomain?: string;
    onBlur: () => void;
    applySuggestion: (currentEmail: string) => string;
}

export function useEmailDomainCheck(
    rawEmail: string,
    language: string | null | undefined
): EmailDomainCheckState {
    const [blurred, setBlurred] = useState(false);
    const [status, setStatus] = useState<DomainCheckStatus>("empty");
    const [errorReason, setErrorReason] = useState<EmailValidationReason | null>(null);
    const [errorDomain, setErrorDomain] = useState<string | undefined>(undefined);
    const [suggestedDomain, setSuggestedDomain] = useState<string | undefined>(undefined);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    const normalized = normalizeEmail(rawEmail || "");

    useEffect(() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        if (abortRef.current) abortRef.current.abort();

        if (!normalized) {
            setStatus("empty");
            setErrorReason(null);
            setErrorDomain(undefined);
            setSuggestedDomain(undefined);
            setBlurred(false);
            return;
        }

        const atIdx = normalized.indexOf("@");
        const afterAt = atIdx >= 0 ? normalized.slice(atIdx + 1) : "";

        // Before `@` or before a dot + 2-char TLD is typed: only surface format error after blur or pause
        if (atIdx < 1 || !afterAt.includes(".") || (afterAt.split(".").pop() || "").length < 2) {
            if (blurred) {
                setStatus("invalid");
                setErrorReason("invalid_format");
                setErrorDomain(afterAt || undefined);
                setSuggestedDomain(undefined);
                return;
            }
            setStatus("typing");
            setErrorReason(null);
            setErrorDomain(undefined);
            setSuggestedDomain(undefined);

            // If user stops typing an incomplete email/domain for 900ms after `@`, show inline error automatically
            if (atIdx >= 1) {
                timerRef.current = setTimeout(() => {
                    setStatus("invalid");
                    setErrorReason(afterAt ? "invalid_domain" : "invalid_format");
                    setErrorDomain(afterAt || undefined);
                    setSuggestedDomain(undefined);
                }, 900);
            }
            return () => {
                if (timerRef.current) clearTimeout(timerRef.current);
            };
        }

        // Instant synchronous check (syntax, common provider typos, disposable/placeholder domains)
        const syntax = validateEmailSyntaxAndDomain(normalized);
        if (!syntax.valid) {
            setStatus("invalid");
            setErrorReason(syntax.reason || "invalid_domain");
            setErrorDomain(syntax.domain);
            setSuggestedDomain(syntax.suggestedDomain);
            return;
        }

        const domain = syntax.domain!;
        if (clientDomainMxCache.has(domain)) {
            const ok = clientDomainMxCache.get(domain)!;
            if (ok) {
                setStatus("valid");
                setErrorReason(null);
                setErrorDomain(undefined);
                setSuggestedDomain(undefined);
            } else {
                setStatus("invalid");
                setErrorReason("no_mx");
                setErrorDomain(domain);
                setSuggestedDomain(undefined);
            }
            return;
        }

        // Live DNS MX lookup via server endpoint
        setStatus("checking");
        setErrorReason(null);
        setErrorDomain(domain);
        setSuggestedDomain(undefined);

        const controller = new AbortController();
        abortRef.current = controller;

        timerRef.current = setTimeout(async () => {
            try {
                const res = await fetch(
                    `/api/email/verify-domain?email=${encodeURIComponent(normalized)}`,
                    { signal: controller.signal }
                );
                if (!res.ok || controller.signal.aborted) return;
                const data = await res.json();
                if (controller.signal.aborted) return;

                if (data?.valid) {
                    clientDomainMxCache.set(domain, true);
                    setStatus("valid");
                    setErrorReason(null);
                    setErrorDomain(undefined);
                    setSuggestedDomain(undefined);
                } else {
                    if (data?.reason === "no_mx") {
                        clientDomainMxCache.set(domain, false);
                    }
                    setStatus("invalid");
                    setErrorReason((data?.reason as EmailValidationReason) || "no_mx");
                    setErrorDomain(data?.domain || domain);
                    setSuggestedDomain(data?.suggestedDomain);
                }
            } catch {
                // If offline/aborted while syntax is valid, keep syntax result if not aborted
                if (!controller.signal.aborted) {
                    setStatus("valid");
                    setErrorReason(null);
                }
            }
        }, 320);

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
            controller.abort();
        };
    }, [normalized, blurred]);

    const onBlur = useCallback(() => {
        if (normalized) {
            setBlurred(true);
        }
    }, [normalized]);

    const applySuggestion = useCallback(
        (currentEmail: string): string => {
            if (!suggestedDomain) return currentEmail;
            const trimmed = currentEmail.trim();
            const idx = trimmed.lastIndexOf("@");
            if (idx < 1) return currentEmail;
            return `${trimmed.slice(0, idx + 1)}${suggestedDomain}`;
        },
        [suggestedDomain]
    );

    const errorMessage =
        status === "invalid" && errorReason
            ? getEmailDomainErrorMessage(language, errorReason, {
                  domain: errorDomain,
                  suggestedDomain,
              })
            : null;

    return {
        status,
        isValid: status === "valid",
        isChecking: status === "checking",
        errorMessage,
        suggestedDomain,
        onBlur,
        applySuggestion,
    };
}
