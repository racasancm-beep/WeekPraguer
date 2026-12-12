"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";

interface OAuthButtonsProps {
    mode: "login" | "register";
    role?: "RENTER" | "OWNER" | "SERVICE_OWNER";
    referralCode?: string;
    callbackUrl?: string | null;
    beforeStart?: () => boolean;
    disabled?: boolean;
}

export function OAuthButtons({
    mode,
    role = "RENTER",
    referralCode,
    callbackUrl,
    beforeStart,
    disabled = false,
}: OAuthButtonsProps) {
    const { t } = useLanguage();
    const [configured, setConfigured] = useState<{ google: boolean; apple: boolean } | null>(null);
    const [loadingProvider, setLoadingProvider] = useState<"google" | "apple" | null>(null);

    useEffect(() => {
        let active = true;
        fetch("/api/auth/oauth-providers", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (active && data && typeof data.google === "boolean" && typeof data.apple === "boolean") {
                    setConfigured({ google: data.google, apple: data.apple });
                } else if (active) {
                    setConfigured({ google: false, apple: false });
                }
            })
            .catch(() => {
                if (active) setConfigured({ google: false, apple: false });
            });

        return () => {
            active = false;
        };
    }, []);

    const resolveTargetUrl = () => {
        if (mode === "register") {
            if (role === "SERVICE_OWNER") return "/owner/dashboard/listings/create?type=SERVICE";
            if (role === "OWNER") return "/owner/dashboard/listings/create";
        }
        if (callbackUrl && callbackUrl.startsWith("/") && callbackUrl !== "/dashboard") {
            return callbackUrl;
        }
        return "/portal";
    };

    const handleOAuthClick = async (provider: "google" | "apple") => {
        if (disabled || loadingProvider) return;
        if (beforeStart && !beforeStart()) {
            return;
        }

        setLoadingProvider(provider);
        try {
            let isProviderEnabled = configured ? configured[provider] : false;
            if (configured === null) {
                const checkRes = await fetch("/api/auth/oauth-providers", { cache: "no-store" });
                if (checkRes.ok) {
                    const checkJson = await checkRes.json();
                    setConfigured(checkJson);
                    isProviderEnabled = Boolean(checkJson?.[provider]);
                }
            }

            if (!isProviderEnabled) {
                const providerLabel = provider === "google" ? "Google" : "Apple";
                toast.info(
                    `${providerLabel}: ${
                        t("auth.oauthNotConfigured") ||
                        "Această metodă de autentificare nu este configurată încă pe server."
                    }`
                );
                setLoadingProvider(null);
                return;
            }

            if (mode === "register") {
                const intentRes = await fetch("/api/auth/oauth-intent", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        role,
                        referralCode: referralCode?.trim() || undefined,
                    }),
                });
                if (!intentRes.ok) {
                    const errJson = await intentRes.json().catch(() => ({}));
                    toast.error(errJson?.error || "Could not prepare account signup.");
                    setLoadingProvider(null);
                    return;
                }
            }

            await signIn(provider, {
                callbackUrl: resolveTargetUrl(),
            });
        } catch {
            toast.error("Failed to start authentication.");
            setLoadingProvider(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="relative">
                <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase font-bold tracking-wider">
                    <span className="px-2.5 bg-white dark:bg-gray-900 text-gray-400">
                        {t("register.orContinueWith") || "Sau continuă cu"}
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Button
                    type="button"
                    variant="outline"
                    data-oauth-btn="google"
                    disabled={disabled || loadingProvider !== null}
                    onClick={() => handleOAuthClick("google")}
                    className="h-11 border-[#CBD5E1] bg-white hover:border-[var(--role-accent)] hover:bg-slate-50 font-semibold rounded-xl role-transition"
                >
                    {loadingProvider === "google" ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                        <svg className="w-4 h-4 mr-2 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                                fill="#4285F4"
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                            />
                            <path
                                fill="#34A853"
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                            />
                            <path
                                fill="#FBBC05"
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                            />
                            <path
                                fill="#EA4335"
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                            />
                        </svg>
                    )}
                    <span>Google</span>
                </Button>

                <Button
                    type="button"
                    variant="outline"
                    data-oauth-btn="apple"
                    disabled={disabled || loadingProvider !== null}
                    onClick={() => handleOAuthClick("apple")}
                    className="h-11 border-[#CBD5E1] bg-white hover:border-[#111827] hover:bg-slate-50 font-semibold rounded-xl transition-all"
                >
                    {loadingProvider === "apple" ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                        <svg className="w-4 h-4 mr-2 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                        </svg>
                    )}
                    <span>Apple</span>
                </Button>
            </div>
        </div>
    );
}
