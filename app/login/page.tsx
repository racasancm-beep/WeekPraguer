"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, Mail, Lock, Eye, EyeOff, CheckCircle2, AlertTriangle } from "lucide-react";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { MyGenieBrand } from "@/components/brand/mygenie-brand";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { useEmailDomainCheck } from "@/hooks/use-email-domain-check";
import { EmailDomainFeedback } from "@/components/security/email-domain-feedback";

function LoginFormContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t, language } = useLanguage();
    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });
    const emailCheck = useEmailDomainCheck(formData.email, language);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [resolvedCallbackUrl, setResolvedCallbackUrl] = useState<string | null>(null);

    const paramCallbackUrl = searchParams.get("callbackUrl");
    const resetSuccess = searchParams.get("reset") === "success";
    const authError = searchParams.get("error");

    const isSafeInternalPath = (p: string | null): p is string =>
        Boolean(p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/\\") && !/[\r\n]/.test(p));

    useEffect(() => {
        if (isSafeInternalPath(paramCallbackUrl)) {
            setResolvedCallbackUrl(paramCallbackUrl);
            try {
                sessionStorage.setItem("postAuthRedirectUrl", paramCallbackUrl);
            } catch {
                // ignore storage errors
            }
        } else {
            try {
                const stored = sessionStorage.getItem("postAuthRedirectUrl");
                if (isSafeInternalPath(stored)) {
                    setResolvedCallbackUrl(stored);
                }
            } catch {
                // ignore storage errors
            }
        }
    }, [paramCallbackUrl]);

    const getTargetRedirect = (fallback: string) => {
        const candidate = paramCallbackUrl || resolvedCallbackUrl;
        if (isSafeInternalPath(candidate)) {
            try {
                sessionStorage.removeItem("postAuthRedirectUrl");
            } catch {
                // ignore
            }
            if (candidate === "/dashboard" || candidate === "/") {
                return "/portal";
            }
            return candidate;
        }
        return fallback;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!emailCheck.isValid) {
            emailCheck.onBlur();
            if (emailCheck.errorMessage) {
                toast.error(emailCheck.errorMessage);
            }
            return;
        }
        setLoading(true);

        try {
            const result = await signIn("credentials", {
                email: formData.email.trim(),
                password: formData.password,
                redirect: false,
            });

            if (result?.error) {
                toast.error(
                    result.error === "EMAIL_NOT_VERIFIED"
                        ? t("auth.emailNotVerified")
                        : t("login.invalidCredentials")
                );
                return;
            }

            if (result?.ok) {
                toast.success(t("login.welcomeBack"));
                const targetUrl = getTargetRedirect("/portal");
                router.push(targetUrl);
                router.refresh();
            }
        } catch (error) {
            toast.error("Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    const activeCallback = paramCallbackUrl || resolvedCallbackUrl;
    const registerHref = activeCallback
        ? `/register?callbackUrl=${encodeURIComponent(activeCallback)}`
        : "/register";

    return (
        <CardContent className="space-y-4 sm:space-y-6 p-4 sm:p-6 pt-2">
            {resetSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t("auth.passwordResetSuccessBanner")}</span>
                </div>
            )}

            {authError && (
                <div
                    data-oauth-error-banner="true"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-center gap-2"
                >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                        {authError === "AccessDenied"
                            ? t("auth.oauthAccessDenied") ||
                              "Autentificarea externă a fost refuzată pentru acest cont."
                            : t("auth.oauthGenericError") ||
                              "Nu s-a putut finaliza autentificarea. Te rugăm să încerci din nou."}
                    </span>
                </div>
            )}

            {/* Step 1: 1-Click Social Login (Single Row) + On-Demand Role Picker */}
            <OAuthButtons mode="login" placement="top" callbackUrl={activeCallback} disabled={loading} />

            {/* Step 2: Email-First Progressive Login (Auto-reveals Password & Submit once email is valid — 1 click) */}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="email" className="block text-sm font-medium mb-2">
                        {t("login.emailAddress")}
                    </label>
                    <div className="relative">
                        <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <Input
                            id="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@domain.com"
                            className={`pl-10 ${emailCheck.isValid ? "pr-10 border-emerald-500/70" : ""} ${
                                emailCheck.errorMessage
                                    ? "border-rose-500 focus-visible:ring-rose-500"
                                    : ""
                            }`}
                            aria-invalid={Boolean(emailCheck.errorMessage)}
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            onBlur={emailCheck.onBlur}
                            required
                        />
                        {emailCheck.isValid && (
                            <CheckCircle2
                                className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-emerald-600 pointer-events-none"
                                aria-hidden="true"
                            />
                        )}
                    </div>
                    <EmailDomainFeedback
                        isChecking={emailCheck.isChecking}
                        errorMessage={emailCheck.errorMessage}
                        suggestedDomain={emailCheck.suggestedDomain}
                        language={language}
                        onApplySuggestion={() =>
                            setFormData({
                                ...formData,
                                email: emailCheck.applySuggestion(formData.email),
                            })
                        }
                    />
                </div>

                {(emailCheck.isValid || formData.password.length > 0) && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-top-1 duration-200">
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label htmlFor="password" className="block text-sm font-medium">
                                    {t("login.password")}
                                </label>
                                <Link href="/forgot-password" className="text-sm text-[var(--role-accent)] hover:underline">
                                    {t("login.forgot")}
                                </Link>
                            </div>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <Input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    className="pl-10 pr-10"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    aria-pressed={showPassword}
                                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--role-accent)] rounded"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-5 h-5" />
                                    ) : (
                                        <Eye className="w-5 h-5" />
                                    )}
                                </button>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            className="w-full h-12 text-base bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl role-transition disabled:opacity-40 disabled:cursor-not-allowed"
                            disabled={loading || !emailCheck.isValid || !formData.password}
                        >
                            {loading ? t("login.signingIn") : t("login.signInBtn")}
                        </Button>
                    </div>
                )}

                <p className="text-center text-sm text-[#4B5563] dark:text-gray-400 pt-1">
                    {t("login.noAccount")}{" "}
                    <Link href={registerHref} className="text-[var(--role-accent)] font-semibold hover:underline">
                        {t("login.signUpFree")}
                    </Link>
                </p>
            </form>
        </CardContent>
    );
}

export default function LoginPage() {
    const { t } = useLanguage();

    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 flex items-center justify-center px-4 py-5 pb-20 sm:py-10">
            <Card className="w-full max-w-md shadow-xl border border-[#E2E8F0] border-t-4 border-t-[var(--role-accent)]">
                <CardHeader className="text-center p-4 sm:p-6 pb-2 sm:pb-4">
                    <Link href="/" className="flex items-center justify-center mb-2 sm:mb-4">
                        <MyGenieBrand
                            variant="split"
                            tone="light"
                            size="lg"
                            wordmarkClassName="text-xl sm:text-2xl font-black dark:text-white"
                        />
                    </Link>
                    <CardTitle className="text-2xl sm:text-3xl font-bold">{t("login.welcomeBack")}</CardTitle>
                    <CardDescription className="text-sm sm:text-base">
                        {t("login.subtitle")}
                    </CardDescription>
                </CardHeader>

                <Suspense fallback={<div className="p-8 text-center">{t("common.loading")}</div>}>
                    <LoginFormContent />
                </Suspense>
            </Card>
        </div>
    );
}
