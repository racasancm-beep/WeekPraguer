"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Calendar, Mail, ArrowLeft, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { normalizeEmail, validateEmailSyntaxAndDomain } from "@/lib/auth-validation";
import { TurnstileWidget, isClientTurnstileEnabled } from "@/components/security/turnstile-widget";
import { useEmailDomainCheck } from "@/hooks/use-email-domain-check";
import { EmailDomainFeedback } from "@/components/security/email-domain-feedback";
import { MyGenieBrand } from "@/components/brand/mygenie-brand";

export default function ForgotPasswordPage() {
    const { t, language } = useLanguage();
    const [email, setEmail] = useState("");
    const emailCheck = useEmailDomainCheck(email, language);
    const [loading, setLoading] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileResetKey, setTurnstileResetKey] = useState(0);
    const [sent, setSent] = useState(false);
    const [serviceUnavailable, setServiceUnavailable] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!emailCheck.isValid) {
            emailCheck.onBlur();
            toast.error(emailCheck.errorMessage || t("auth.invalidEmail"));
            return;
        }
        const normalized = normalizeEmail(email);
        const check = validateEmailSyntaxAndDomain(normalized);
        if (!check.valid) {
            toast.error(
                check.reason === "disposable_domain"
                    ? t("auth.disposableEmail")
                    : t("auth.invalidEmail")
            );
            return;
        }

        if (isClientTurnstileEnabled && !turnstileToken) {
            toast.error("Please complete the security check.");
            return;
        }

        setLoading(true);
        setServiceUnavailable(false);
        try {
            const res = await fetch("/api/auth/forgot-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: normalized, turnstileToken, language }),
            });

            const data = await res.json().catch(() => ({}));

            if (res.status === 503 || data?.code === "EMAIL_SERVICE_NOT_CONFIGURED") {
                setServiceUnavailable(true);
                return;
            }

            if (!res.ok) {
                toast.error(data?.error || t("auth.invalidEmail"));
                return;
            }

            setSent(true);
        } catch {
            toast.error("Network error. Please try again.");
        } finally {
            setLoading(false);
            setTurnstileResetKey((k) => k + 1);
            setTurnstileToken("");
        }
    };

    return (
        <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 border-t-4 border-t-[#0F4C5C]">
                    <div className="text-center mb-6">
                        <Link href="/" className="inline-flex items-center justify-center mb-3">
                            <MyGenieBrand
                                variant="split"
                                tone="light"
                                size="lg"
                                wordmarkClassName="text-2xl font-black"
                            />
                        </Link>
                        <h1 className="text-2xl font-extrabold text-slate-900">
                            {t("auth.forgotTitle")}
                        </h1>
                        <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                            {t("auth.forgotSubtitle")}
                        </p>
                    </div>

                    {serviceUnavailable ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 space-y-3">
                            <div className="flex items-start gap-2.5">
                                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                                <div className="space-y-1">
                                    <p className="font-bold">{t("auth.emailServiceUnavailableTitle")}</p>
                                    <p className="text-amber-800 leading-relaxed">
                                        {t("auth.emailServiceUnavailableDesc")}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : sent ? (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 space-y-2 text-center">
                            <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                            <p className="font-bold text-base">{t("auth.forgotSentTitle")}</p>
                            <p className="text-emerald-800 leading-relaxed">
                                {t("auth.forgotSentDesc")}
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="space-y-1.5">
                                <Label htmlFor="forgot-email" className="text-slate-700 font-semibold text-sm">
                                    {t("auth.forgotEmailLabel")}
                                </Label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                                    <Input
                                        id="forgot-email"
                                        type="email"
                                        placeholder="you@domain.com"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        onBlur={emailCheck.onBlur}
                                        aria-invalid={Boolean(emailCheck.errorMessage)}
                                        className={`pl-10 h-11 rounded-xl ${
                                            emailCheck.errorMessage
                                                ? "border-rose-500 focus:border-rose-500"
                                                : "border-slate-200 focus:border-[#0F4C5C]"
                                        }`}
                                    />
                                </div>
                                <EmailDomainFeedback
                                    isChecking={emailCheck.isChecking}
                                    errorMessage={emailCheck.errorMessage}
                                    suggestedDomain={emailCheck.suggestedDomain}
                                    language={language}
                                    onApplySuggestion={() => setEmail(emailCheck.applySuggestion(email))}
                                />
                            </div>

                            {emailCheck.isValid && (
                                <TurnstileWidget
                                    action="forgot_password"
                                    theme="light"
                                    resetKey={turnstileResetKey}
                                    onTokenChange={setTurnstileToken}
                                />
                            )}

                            <Button
                                type="submit"
                                disabled={
                                    loading ||
                                    !emailCheck.isValid ||
                                    (isClientTurnstileEnabled && !turnstileToken)
                                }
                                className="w-full h-11 rounded-xl bg-[#0F4C5C] hover:bg-[#09323D] text-white font-bold shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {loading ? (
                                    <span className="inline-flex items-center gap-2">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        {t("auth.forgotSending")}
                                    </span>
                                ) : (
                                    t("auth.forgotSubmit")
                                )}
                            </Button>
                        </form>
                    )}

                    <div className="mt-6 text-center">
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F4C5C] hover:underline"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            {t("auth.forgotBackToLogin")}
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
