"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
    Calendar,
    Lock,
    Eye,
    EyeOff,
    CheckCircle2,
    Circle,
    AlertTriangle,
    ArrowLeft,
    Loader2,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { PASSWORD_RULES, evaluatePasswordStrength } from "@/lib/auth-validation";

function ResetPasswordForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t } = useLanguage();

    const token = searchParams.get("token") || "";
    const email = searchParams.get("email") || "";

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const strength = evaluatePasswordStrength(password);
    const hasMissingParams = !token.trim() || !email.trim();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (hasMissingParams) return;

        if (!strength.valid) {
            toast.error(t("auth.passwordRuleMinLength"));
            return;
        }
        if (password !== confirmPassword) {
            toast.error(t("auth.resetPasswordsMismatch"));
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("/api/auth/reset-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email,
                    token,
                    password,
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                toast.error(data?.error || t("auth.resetInvalidLink"));
                return;
            }

            toast.success(t("auth.resetSuccessToast"));
            router.push("/login?reset=success");
        } catch {
            toast.error("Network error. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 border-t-4 border-t-[#0F4C5C]">
            <div className="text-center mb-6">
                <Link href="/" className="inline-flex items-center gap-2 font-bold text-2xl text-[#0F4C5C] mb-3">
                    <Calendar className="h-7 w-7" />
                    <span>MyGenie</span>
                </Link>
                <h1 className="text-2xl font-extrabold text-slate-900">
                    {t("auth.resetTitle")}
                </h1>
                <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                    {t("auth.resetSubtitle")}
                </p>
            </div>

            {hasMissingParams ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 space-y-3">
                    <div className="flex items-start gap-2.5">
                        <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">{t("auth.resetInvalidLink")}</p>
                    </div>
                    <div>
                        <Link
                            href="/forgot-password"
                            className="inline-flex items-center font-semibold text-[#0F4C5C] hover:underline"
                        >
                            {t("auth.forgotTitle")}
                        </Link>
                    </div>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="reset-password" className="text-slate-700 font-semibold text-sm">
                            {t("auth.resetNewPassword")}
                        </Label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                            <Input
                                id="reset-password"
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="pl-10 pr-10 h-11 rounded-xl border-slate-200 focus:border-[#0F4C5C]"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>

                        <ul className="mt-2 space-y-1 text-xs">
                            {PASSWORD_RULES.map((rule) => {
                                const passed = strength.checks[rule.id];
                                return (
                                    <li
                                        key={rule.id}
                                        className={`flex items-center gap-1.5 ${
                                            passed ? "text-emerald-700 font-medium" : "text-slate-500"
                                        }`}
                                    >
                                        {passed ? (
                                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                        ) : (
                                            <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                                        )}
                                        <span>{t(rule.labelKey)}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="reset-confirm" className="text-slate-700 font-semibold text-sm">
                            {t("auth.resetConfirmPassword")}
                        </Label>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                            <Input
                                id="reset-confirm"
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="pl-10 h-11 rounded-xl border-slate-200 focus:border-[#0F4C5C]"
                            />
                        </div>
                    </div>

                    <Button
                        type="submit"
                        disabled={loading || !strength.valid || password !== confirmPassword}
                        className="w-full h-11 rounded-xl bg-[#0F4C5C] hover:bg-[#09323D] text-white font-bold shadow-md transition-all"
                    >
                        {loading ? (
                            <span className="inline-flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t("auth.resetSubmitting")}
                            </span>
                        ) : (
                            t("auth.resetSubmit")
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
    );
}

export default function ResetPasswordPage() {
    return (
        <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <Suspense fallback={<div className="text-center text-sm text-slate-500">Loading...</div>}>
                    <ResetPasswordForm />
                </Suspense>
            </div>
        </div>
    );
}
