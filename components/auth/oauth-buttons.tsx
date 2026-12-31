"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2, User, Building2, ChevronDown, ChevronUp } from "lucide-react";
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
    placement?: "bottom" | "top";
    variant?: "default" | "liquid-glass";
}

export function OAuthButtons({
    mode,
    role = "RENTER",
    referralCode,
    callbackUrl,
    beforeStart,
    disabled = false,
    placement = "bottom",
    variant = "default",
}: OAuthButtonsProps) {
    const isGlass = variant === "liquid-glass";
    const { t } = useLanguage();
    const [configured, setConfigured] = useState<{ google: boolean; apple: boolean; facebook: boolean } | null>(null);
    const [loadingProvider, setLoadingProvider] = useState<"google" | "apple" | "facebook" | null>(null);
    const [selectedLoginRole, setSelectedLoginRole] = useState<"RENTER" | "OWNER">("RENTER");
    const [rolePickerOpen, setRolePickerOpen] = useState(false);

    useEffect(() => {
        let active = true;
        fetch("/api/auth/oauth-providers", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (
                    active &&
                    data &&
                    typeof data.google === "boolean" &&
                    typeof data.apple === "boolean" &&
                    typeof data.facebook === "boolean"
                ) {
                    setConfigured({ google: data.google, apple: data.apple, facebook: data.facebook });
                } else if (active) {
                    setConfigured({ google: false, apple: false, facebook: false });
                }
            })
            .catch(() => {
                if (active) setConfigured({ google: false, apple: false, facebook: false });
            });

        return () => {
            active = false;
        };
    }, []);

    const resolveTargetUrl = () => {
        if (mode === "register") {
            if (role === "SERVICE_OWNER") return "/owner/dashboard/listings/create?type=SERVICE";
            if (role === "OWNER") return "/owner/dashboard/listings/create";
            return "/portal";
        }
        // Google & Apple login always route users to the main page of their profile (/portal -> /dashboard or /owner/dashboard/bookings), never /messages
        return "/portal";
    };

    const handleOAuthClick = async (provider: "google" | "apple" | "facebook") => {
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
                const providerLabel =
                    provider === "google" ? "Google" : provider === "apple" ? "Apple" : "Facebook";
                toast.info(
                    `${providerLabel}: ${
                        t("auth.oauthNotConfigured") ||
                        "Această metodă de autentificare nu este configurată încă pe server."
                    }`
                );
                setLoadingProvider(null);
                return;
            }

            const chosenRole = mode === "login" ? selectedLoginRole : role;
            const intentRes = await fetch("/api/auth/oauth-intent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    role: chosenRole,
                    referralCode: referralCode?.trim() || undefined,
                }),
            });
            if (!intentRes.ok) {
                const errJson = await intentRes.json().catch(() => ({}));
                toast.error(errJson?.error || "Could not prepare authentication.");
                setLoadingProvider(null);
                return;
            }

            if (mode === "login") {
                try {
                    sessionStorage.removeItem("postAuthRedirectUrl");
                } catch {
                    // ignore storage errors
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

    const dividerBlock = isGlass ? (
        <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-400/45 to-slate-400/45" />
            <span className="text-[11px] uppercase font-bold tracking-[0.12em] text-slate-600/90">
                {t("register.orContinueWith") || "Sau continuă cu"}
            </span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-slate-400/45 to-slate-400/45" />
        </div>
    ) : (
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
    );

    const glassPillClass = isGlass
        ? "h-11 px-2.5 rounded-full liquid-glass-light-pill text-slate-900 font-semibold text-xs sm:text-sm transition-all duration-200 hover:-translate-y-0.5"
        : null;

    return (
        <div className="space-y-3.5">
            {placement === "bottom" && dividerBlock}

            <div className="grid grid-cols-3 gap-2.5">
                <Button
                    type="button"
                    variant="outline"
                    data-oauth-btn="google"
                    disabled={disabled || loadingProvider !== null}
                    onClick={() => handleOAuthClick("google")}
                    className={
                        glassPillClass ||
                        "h-11 px-2.5 border-[#CBD5E1] bg-white hover:border-[var(--role-accent)] hover:bg-slate-50 font-semibold text-xs sm:text-sm rounded-xl role-transition"
                    }
                >
                    {loadingProvider === "google" ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin shrink-0" />
                    ) : (
                        <svg className="w-4 h-4 mr-1.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                    <span className="truncate">Google</span>
                </Button>

                <Button
                    type="button"
                    variant="outline"
                    data-oauth-btn="apple"
                    disabled={disabled || loadingProvider !== null}
                    onClick={() => handleOAuthClick("apple")}
                    className={
                        glassPillClass ||
                        "h-11 px-2.5 border-[#CBD5E1] bg-white hover:border-[#111827] hover:bg-slate-50 font-semibold text-xs sm:text-sm rounded-xl transition-all"
                    }
                >
                    {loadingProvider === "apple" ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin shrink-0" />
                    ) : (
                        <svg className="w-4 h-4 mr-1.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                        </svg>
                    )}
                    <span className="truncate">Apple</span>
                </Button>

                <Button
                    type="button"
                    variant="outline"
                    data-oauth-btn="facebook"
                    disabled={disabled || loadingProvider !== null}
                    onClick={() => handleOAuthClick("facebook")}
                    className={
                        glassPillClass ||
                        "h-11 px-2.5 border-[#CBD5E1] bg-white hover:border-[#1877F2] hover:bg-slate-50 font-semibold text-xs sm:text-sm rounded-xl transition-all"
                    }
                >
                    {loadingProvider === "facebook" ? (
                        <Loader2 className="w-4 h-4 mr-1.5 animate-spin shrink-0" />
                    ) : (
                        <svg className="w-4 h-4 mr-1.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                                fill="#1877F2"
                                d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
                            />
                        </svg>
                    )}
                    <span className="truncate">Facebook</span>
                </Button>
            </div>

            {mode === "login" && (
                <div className="text-center">
                    <button
                        type="button"
                        onClick={() => setRolePickerOpen((prev) => !prev)}
                        aria-expanded={rolePickerOpen}
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                            isGlass
                                ? "text-slate-700 hover:text-[var(--role-accent)]"
                                : "text-[#64748B] hover:text-[var(--role-accent)]"
                        }`}
                    >
                        <span>
                            {t("auth.oauthFirstTimeRolePrompt") || "Primul cont cu Google / Apple / Facebook? Alege tipul profilului:"}
                        </span>
                        {rolePickerOpen ? (
                            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                        )}
                    </button>

                    {rolePickerOpen && (
                        <div
                            className={`mt-2 rounded-2xl p-2 animate-in fade-in slide-in-from-top-1 duration-150 ${
                                isGlass
                                    ? "bg-white/55 backdrop-blur-md border border-white/80 shadow-inner"
                                    : "border border-[#E2E8F0] bg-[#F8FAFC] dark:bg-gray-800/50"
                            }`}
                        >
                            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Profile type">
                                <button
                                    type="button"
                                    data-oauth-login-role="RENTER"
                                    disabled={disabled || loadingProvider !== null}
                                    onClick={() => setSelectedLoginRole("RENTER")}
                                    className={`flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-all ${
                                        selectedLoginRole === "RENTER"
                                            ? "bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs"
                                            : "bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0F4C5C]"
                                    }`}
                                >
                                    <User className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("renter.roleBadge") || "Client"}</span>
                                </button>
                                <button
                                    type="button"
                                    data-oauth-login-role="OWNER"
                                    disabled={disabled || loadingProvider !== null}
                                    onClick={() => setSelectedLoginRole("OWNER")}
                                    className={`flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-bold border transition-all ${
                                        selectedLoginRole === "OWNER"
                                            ? "bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs"
                                            : "bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0F4C5C]"
                                    }`}
                                >
                                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>{t("owner.roleBadge") || "Proprietar"}</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {placement === "top" && dividerBlock}
        </div>
    );
}
