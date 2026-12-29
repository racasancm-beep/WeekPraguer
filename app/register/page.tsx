"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { Calendar, Lock, User, Briefcase, Eye, EyeOff, Link2, CheckCircle2, XCircle, Sparkles, Circle, AlertTriangle, Mail, Loader2 } from "lucide-react";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { MyGenieBrand } from "@/components/brand/mygenie-brand";
import { TurnstileWidget, isClientTurnstileEnabled } from "@/components/security/turnstile-widget";
import { useEmailDomainCheck } from "@/hooks/use-email-domain-check";
import { EmailDomainFeedback } from "@/components/security/email-domain-feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import {
    PASSWORD_RULES,
    evaluatePasswordStrength,
    normalizeEmail,
    validateEmailSyntaxAndDomain,
} from "@/lib/auth-validation";
import {
    extractReferralCode,
    getStoredReferralCode,
    saveReferralAttribution,
    clearStoredReferralCode,
} from "@/lib/referral-utils";

type UserRole = "OWNER" | "RENTER" | "SERVICE_OWNER";

function RegisterForm() {
    const router = useRouter();
    const { data: session, status } = useSession();
    const { t, language } = useLanguage();
    const searchParams = useSearchParams();
    const initialRole = searchParams.get("role")?.toUpperCase() as UserRole;
    const mode = searchParams.get("mode") || searchParams.get("context");
    const isOwnerOnlyMode =
        mode === "owner" ||
        mode === "list-space" ||
        initialRole === "OWNER" ||
        initialRole === "SERVICE_OWNER" ||
        searchParams.get("type") === "owner";

    const paramCallbackUrl = searchParams.get("callbackUrl");
    const [resolvedCallbackUrl, setResolvedCallbackUrl] = useState<string | null>(null);
    const [role, setRole] = useState<UserRole>(
        isOwnerOnlyMode
            ? (initialRole === "SERVICE_OWNER" ? "SERVICE_OWNER" : "OWNER")
            : (["OWNER", "RENTER", "SERVICE_OWNER"].includes(initialRole) ? initialRole : "RENTER")
    );
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        phone: "",
    });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    // Referral link/code attribution states
    const urlRef = searchParams.get("ref");
    const [hasReferral, setHasReferral] = useState<boolean>(Boolean(urlRef));
    const [referralCode, setReferralCode] = useState<string>(urlRef ? extractReferralCode(urlRef) : "");
    const [verifiedReferrer, setVerifiedReferrer] = useState<{ name: string; role: string } | null>(null);
    const [referralError, setReferralError] = useState<string | null>(null);

    // 2-step email verification states
    const [verificationStep, setVerificationStep] = useState<"form" | "code">("form");
    const [verificationCode, setVerificationCode] = useState("");
    const [sendingCode, setSendingCode] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [emailServiceUnavailable, setEmailServiceUnavailable] = useState(false);
    const [gdprAccepted, setGdprAccepted] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileResetKey, setTurnstileResetKey] = useState(0);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
        return () => clearTimeout(timer);
    }, [resendCooldown]);

    const passwordStrength = evaluatePasswordStrength(formData.password);
    const emailCheck = useEmailDomainCheck(formData.email, language);

    const verifyCode = async (codeToVerify: string, fromStoredAttribution: boolean = false) => {
        const clean = extractReferralCode(codeToVerify);
        if (!clean) {
            setVerifiedReferrer(null);
            setReferralError(null);
            return;
        }

        try {
            const res = await fetch(`/api/referrals/verify?code=${encodeURIComponent(clean)}`);
            const json = await res.json();
            if (json.valid) {
                const resolvedRoleLabel =
                    json.referrerRole === "SERVICE_OWNER"
                        ? (t("service.serviceOwner") || "Service Owner")
                        : json.referrerRole === "OWNER"
                        ? (t("owner.roleBadge") || "Owner")
                        : (t("renter.roleBadge") || "Customer");
                setVerifiedReferrer({
                    name: json.referrerName,
                    role: resolvedRoleLabel,
                });
                setReferralError(null);
            } else {
                setVerifiedReferrer(null);
                if (fromStoredAttribution) {
                    clearStoredReferralCode();
                    setReferralCode("");
                    setHasReferral(false);
                    setReferralError(null);
                } else {
                    setReferralError(json.error || "Link sau cod de recomandare invalid.");
                }
            }
        } catch {
            setVerifiedReferrer(null);
            setReferralError("Eroare la verificarea codului de recomandare.");
        }
    };

    useEffect(() => {
        if (urlRef) {
            const cleanUrlRef = saveReferralAttribution(urlRef);
            if (cleanUrlRef) {
                setReferralCode(cleanUrlRef);
                setHasReferral(true);
                verifyCode(cleanUrlRef, true);
                return;
            }
        }
        const storedCode = getStoredReferralCode();
        if (storedCode) {
            setReferralCode(storedCode);
            setHasReferral(true);
            verifyCode(storedCode, true);
        }
    }, [urlRef]);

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

    const activeCallback = isSafeInternalPath(paramCallbackUrl)
        ? paramCallbackUrl
        : isSafeInternalPath(resolvedCallbackUrl)
        ? resolvedCallbackUrl
        : null;

    // If user is already logged in, route Service Owner to Create Service, Owner to Create Space, or callback
    useEffect(() => {
        if (status === "authenticated" && session?.user) {
            const userRole = (session.user as any).role;
            try {
                sessionStorage.removeItem("postAuthRedirectUrl");
            } catch {
                // ignore
            }

            if (userRole === "SERVICE_OWNER") {
                router.push("/owner/dashboard/listings/create?type=SERVICE");
                return;
            }
            if (userRole === "OWNER") {
                router.push("/owner/dashboard/listings/create");
                return;
            }
            if (userRole === "ADMIN") {
                router.push("/admin/dashboard");
                return;
            }
            if (isSafeInternalPath(activeCallback) && activeCallback !== "/dashboard") {
                router.push(activeCallback);
                return;
            }
            router.push("/dashboard");
        }
    }, [status, session, router, activeCallback]);

    const requestVerificationCode = async () => {
        if (!emailCheck.isValid) {
            emailCheck.onBlur();
            toast.error(emailCheck.errorMessage || t("auth.invalidEmail"));
            return false;
        }
        const normalized = normalizeEmail(formData.email);
        const syntaxCheck = validateEmailSyntaxAndDomain(normalized);
        if (!syntaxCheck.valid) {
            toast.error(
                syntaxCheck.reason === "disposable_domain"
                    ? t("auth.disposableEmail")
                    : t("auth.invalidEmail")
            );
            return false;
        }

        if (!passwordStrength.valid) {
            toast.error(t("auth.passwordRuleMinLength"));
            return false;
        }

        if (isClientTurnstileEnabled && !turnstileToken) {
            toast.error("Please complete the security check.");
            return false;
        }

        setSendingCode(true);
        setEmailServiceUnavailable(false);
        try {
            const res = await fetch("/api/auth/send-verification-code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: normalized,
                    turnstileToken,
                    isResend: verificationStep === "code",
                    language,
                }),
            });
            const data = await res.json().catch(() => ({}));

            if (res.status === 503 || data?.code === "EMAIL_SERVICE_NOT_CONFIGURED") {
                setEmailServiceUnavailable(true);
                return false;
            }

            if (res.status === 429 && data?.retryAfterSeconds) {
                setResendCooldown(Number(data.retryAfterSeconds));
                toast.error(data.error || "Please wait before requesting another code");
                return false;
            }

            if (!res.ok) {
                toast.error(data?.error || t("auth.invalidEmail"));
                return false;
            }

            setVerificationStep("code");
            setResendCooldown(60);
            toast.success(`${t("auth.verificationCodeSent")} ${normalized}`);
            return true;
        } catch {
            toast.error("Network error. Please try again.");
            return false;
        } finally {
            setSendingCode(false);
            setTurnstileResetKey((k) => k + 1);
            setTurnstileToken("");
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (verificationStep === "form") {
            await requestVerificationCode();
            return;
        }

        const trimmedCode = verificationCode.trim();
        if (!/^\d{6}$/.test(trimmedCode)) {
            toast.error(t("auth.verificationCodeRequired"));
            return;
        }

        if (isClientTurnstileEnabled && !turnstileToken) {
            toast.error("Please complete the security check.");
            return;
        }

        setLoading(true);
        try {
            const payload: any = {
                ...formData,
                email: normalizeEmail(formData.email),
                role,
                verificationCode: trimmedCode,
                turnstileToken,
                language,
            };
            if (hasReferral && referralCode.trim()) {
                payload.referralCode = extractReferralCode(referralCode);
            }

            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const data = await response.json().catch(() => ({}));

            if (response.ok) {
                clearStoredReferralCode();
                toast.success(t("register.createBtn"));
                const signInResult = await signIn("credentials", {
                    email: normalizeEmail(formData.email),
                    password: formData.password,
                    redirect: false,
                });

                if (signInResult?.ok) {
                    try {
                        sessionStorage.removeItem("postAuthRedirectUrl");
                    } catch {
                        // ignore
                    }

                    if (role === "SERVICE_OWNER") {
                        router.push("/owner/dashboard/listings/create?type=SERVICE");
                    } else if (role === "OWNER") {
                        router.push("/owner/dashboard/listings/create");
                    } else if (activeCallback && activeCallback.startsWith("/") && activeCallback !== "/dashboard") {
                        router.push(activeCallback);
                    } else {
                        router.push("/dashboard");
                    }
                } else {
                    const loginUrl = activeCallback
                        ? `/login?registered=true&callbackUrl=${encodeURIComponent(activeCallback)}`
                        : "/login?registered=true";
                    router.push(loginUrl);
                }
            } else {
                toast.error(data.error || data.message || "Registration failed");
            }
        } catch (error) {
            toast.error("Something went wrong");
        } finally {
            setLoading(false);
            setTurnstileResetKey((k) => k + 1);
            setTurnstileToken("");
        }
    };

    const loginHref = activeCallback
        ? `/login?callbackUrl=${encodeURIComponent(activeCallback)}`
        : "/login";

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* Role Selection */}
            <div>
                <label className="block text-sm font-medium mb-3">{t("register.iWantTo")}</label>
                {isOwnerOnlyMode ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => setRole("OWNER")}
                            className={`p-4 rounded-xl border-2 role-transition flex flex-col items-center justify-center text-center ${
                                role === "OWNER"
                                    ? "border-[#1E3A8A] bg-[#DBEAFE]/60 text-[#1E3A8A] shadow-sm font-bold"
                                    : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]"
                            }`}
                        >
                            <User className={`w-6 h-6 mb-2 ${role === "OWNER" ? "text-[#1E3A8A]" : "text-[#4B5563]"}`} />
                            <div className="text-sm font-semibold">{t("register.listSpace")}</div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setRole("SERVICE_OWNER")}
                            className={`p-4 rounded-xl border-2 role-transition flex flex-col items-center justify-center text-center ${
                                role === "SERVICE_OWNER"
                                    ? "border-[#1F6E58] bg-[#D1FAE5]/60 text-[#1F6E58] shadow-sm font-bold"
                                    : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]"
                            }`}
                        >
                            <Sparkles className={`w-6 h-6 mb-2 ${role === "SERVICE_OWNER" ? "text-[#1F6E58]" : "text-[#4B5563]"}`} />
                            <div className="text-sm font-semibold">{t("register.serviceOwner") || "Service owner"}</div>
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        <button
                            type="button"
                            onClick={() => setRole("RENTER")}
                            className={`p-2.5 sm:p-4 rounded-xl border-2 role-transition flex flex-col items-center justify-center text-center ${
                                role === "RENTER"
                                    ? "border-[#0F5C66] bg-[#E0F2F3]/60 text-[#0F5C66] shadow-sm"
                                    : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]"
                            }`}
                        >
                            <Briefcase className={`w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 sm:mb-2 ${role === "RENTER" ? "text-[#0F5C66]" : "text-[#4B5563]"}`} />
                            <div className="text-[11px] sm:text-sm font-bold leading-tight">{t("register.rentSpace")}</div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setRole("OWNER")}
                            className={`p-2.5 sm:p-4 rounded-xl border-2 role-transition flex flex-col items-center justify-center text-center ${
                                role === "OWNER"
                                    ? "border-[#1E3A8A] bg-[#DBEAFE]/60 text-[#1E3A8A] shadow-sm"
                                    : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]"
                            }`}
                        >
                            <User className={`w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 sm:mb-2 ${role === "OWNER" ? "text-[#1E3A8A]" : "text-[#4B5563]"}`} />
                            <div className="text-[11px] sm:text-sm font-bold leading-tight">{t("register.listSpace")}</div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setRole("SERVICE_OWNER")}
                            className={`p-2.5 sm:p-4 rounded-xl border-2 role-transition flex flex-col items-center justify-center text-center ${
                                role === "SERVICE_OWNER"
                                    ? "border-[#1F6E58] bg-[#D1FAE5]/60 text-[#1F6E58] shadow-sm"
                                    : "border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]"
                            }`}
                        >
                            <Sparkles className={`w-5 h-5 sm:w-6 sm:h-6 mx-auto mb-1 sm:mb-2 ${role === "SERVICE_OWNER" ? "text-[#1F6E58]" : "text-[#4B5563]"}`} />
                            <div className="text-[11px] sm:text-sm font-bold leading-tight">{t("register.serviceOwner") || "Service owner"}</div>
                        </button>
                    </div>
                )}
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
                <div>
                    <label htmlFor="name" className="block text-sm font-medium mb-2">
                        {t("register.fullName")}
                    </label>
                    <Input
                        id="name"
                        type="text"
                        placeholder={t("register.fullNamePlaceholder")}
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                    />
                </div>

                <div>
                    <label htmlFor="email" className="block text-sm font-medium mb-2">
                        {t("register.emailAddress")}
                    </label>
                    <Input
                        id="email"
                        type="email"
                        placeholder="you@domain.com"
                        value={formData.email}
                        aria-invalid={Boolean(emailCheck.errorMessage)}
                        className={
                            emailCheck.errorMessage
                                ? "border-rose-500 focus-visible:ring-rose-500"
                                : ""
                        }
                        onChange={(e) => {
                            setFormData({ ...formData, email: e.target.value });
                            if (verificationStep === "code") {
                                setVerificationStep("form");
                                setVerificationCode("");
                            }
                        }}
                        onBlur={emailCheck.onBlur}
                        disabled={verificationStep === "code"}
                        required
                    />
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

                <div>
                    <label htmlFor="password" className="block text-sm font-medium mb-2">
                        {t("register.password")}
                    </label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            className="pl-10 pr-10"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            required
                            minLength={8}
                            maxLength={128}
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
                    <ul className="mt-2 space-y-1 text-xs">
                        {PASSWORD_RULES.map((rule) => {
                            const passed = passwordStrength.checks[rule.id];
                            return (
                                <li
                                    key={rule.id}
                                    className={`flex items-center gap-1.5 ${
                                        passed ? "text-emerald-700 font-medium" : "text-slate-500"
                                    }`}
                                >
                                    {passed ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    ) : (
                                        <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                    )}
                                    <span>{t(rule.labelKey)}</span>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <div>
                    <label htmlFor="phone" className="block text-sm font-medium mb-2">
                        {t("register.phone")} <span className="text-gray-400 font-normal">{t("register.optional")}</span>
                    </label>
                    <Input
                        id="phone"
                        type="tel"
                        placeholder="+40 700 000 000"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                </div>
            </div>

            {/* Referral Link / Code Option */}
            <div className="p-4 rounded-2xl bg-[var(--role-accent-tint)]/35 border border-[var(--role-accent-border)] space-y-3 role-transition">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-sm font-bold text-[#111827] flex items-center gap-2">
                        <Link2 className="w-4 h-4 text-[var(--role-accent)] shrink-0" />
                        <span>{t("register.hasReferralQuestion") || "Ai un link sau cod de recomandare de la un utilizator existent?"}</span>
                    </label>
                    <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#CBD5E1] text-xs font-semibold self-start sm:self-auto shrink-0">
                        <button
                            type="button"
                            data-referral-toggle="no"
                            aria-pressed={!hasReferral}
                            onClick={() => {
                                setHasReferral(false);
                                setReferralCode("");
                                setVerifiedReferrer(null);
                                setReferralError(null);
                                clearStoredReferralCode();
                            }}
                            className={`px-3 py-1 rounded-lg transition-all ${
                                !hasReferral ? "bg-gray-200 text-gray-800 font-bold shadow-sm" : "text-gray-500 hover:text-gray-700"
                            }`}
                        >
                            {t("common.no") || "Nu"}
                        </button>
                        <button
                            type="button"
                            data-referral-toggle="yes"
                            aria-pressed={hasReferral}
                            onClick={() => setHasReferral(true)}
                            className={`px-3 py-1 rounded-lg role-transition ${
                                hasReferral ? "bg-[var(--role-accent)] text-white font-bold shadow-sm" : "text-gray-500 hover:text-gray-700"
                            }`}
                        >
                            {t("register.yesHaveReferral") || "Da"}
                        </button>
                    </div>
                </div>

                {hasReferral && (
                    <div className="space-y-3 pt-2 border-t border-[var(--role-accent-border)]/50">
                        <div>
                            <label htmlFor="referralCode" className="block text-xs font-bold text-gray-700 mb-1">
                                {t("register.enterReferralLinkOrCode") || "Lipește linkul de recomandare sau introdu codul:"}
                            </label>
                            <Input
                                id="referralCode"
                                type="text"
                                placeholder={
                                    t("register.referralLinkPlaceholder") ||
                                    "https://www.mygenieurope.com/register?ref=MG-... sau MG-..."
                                }
                                value={referralCode}
                                onChange={(e) => {
                                    const rawVal = e.target.value;
                                    const extracted = rawVal.includes("ref=")
                                        ? extractReferralCode(rawVal)
                                        : rawVal.toUpperCase();
                                    setReferralCode(extracted);
                                    if (extracted) {
                                        saveReferralAttribution(extracted);
                                    }
                                    verifyCode(extracted);
                                }}
                                className="h-10 text-xs font-mono font-bold tracking-wider bg-white"
                            />
                        </div>

                        {/* Verification Status */}
                        {verifiedReferrer && (
                            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 flex items-center gap-2 text-xs text-emerald-900 font-bold">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>
                                    {t("register.referrerVerified") || "Recomandat de"}:{" "}
                                    <span className="text-emerald-950 font-black">{verifiedReferrer.name}</span> ({verifiedReferrer.role})
                                </span>
                            </div>
                        )}

                        {referralError && (
                            <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 flex items-center gap-2 text-xs text-red-800 font-semibold">
                                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                                <span>{referralError}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* GDPR Consent */}
            <div className="flex items-start gap-3">
                <input
                    id="gdprConsent"
                    type="checkbox"
                    checked={gdprAccepted}
                    onChange={(e) => setGdprAccepted(e.target.checked)}
                    required
                    className="mt-1 w-4 h-4 text-[var(--role-accent)] accent-[var(--role-accent)] border-[#CBD5E1] rounded focus:ring-[var(--role-accent)]"
                />
                <label htmlFor="gdprConsent" className="text-sm text-[#4B5563] dark:text-gray-400">
                    {t("register.gdprPrefix")}{" "}
                    <Link href="/terms" className="text-[var(--role-accent)] hover:underline">
                        {t("footer.terms")}
                    </Link>{" "}
                    {t("register.and")}{" "}
                    <Link href="/privacy" className="text-[var(--role-accent)] hover:underline">
                        {t("footer.privacy")}
                    </Link>
                    {t("register.gdprSuffix")}
                </label>
            </div>

            {emailServiceUnavailable && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1.5">
                    <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-bold">{t("auth.emailServiceUnavailableTitle")}</p>
                            <p className="text-amber-800 leading-relaxed mt-0.5">
                                {t("auth.emailServiceUnavailableDesc")}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {verificationStep === "code" && (
                <div className="rounded-2xl border border-[#0F4C5C]/25 bg-[#F0F9FA] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="text-xs text-[#0F4C5C]">
                            <p className="font-bold flex items-center gap-1.5">
                                <Mail className="w-4 h-4 shrink-0" />
                                <span>{t("auth.verificationCodeLabel")}</span>
                            </p>
                            <p className="mt-1 text-slate-600">
                                {t("auth.verificationCodeSent")} <strong>{normalizeEmail(formData.email)}</strong>
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setVerificationStep("form");
                                setVerificationCode("");
                            }}
                            className="text-xs font-semibold text-[#0F4C5C] hover:underline shrink-0"
                        >
                            {t("auth.changeEmail")}
                        </button>
                    </div>

                    <Input
                        id="verificationCode"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={t("auth.verificationCodePlaceholder")}
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="text-center text-lg font-mono tracking-[0.35em] bg-white"
                        required
                    />

                    <div className="flex justify-end">
                        <button
                            type="button"
                            disabled={sendingCode || resendCooldown > 0}
                            onClick={() => requestVerificationCode()}
                            className="text-xs font-semibold text-[#0F4C5C] hover:underline disabled:opacity-50"
                        >
                            {resendCooldown > 0
                                ? `${t("auth.resendCodeIn")} ${resendCooldown}s`
                                : t("auth.resendCode")}
                        </button>
                    </div>
                </div>
            )}

            {emailCheck.isValid && isClientTurnstileEnabled && (
                <div className={turnstileToken ? "hidden" : "space-y-2"}>
                    <p className="text-xs font-semibold text-[#0F4C5C]">
                        {language === "ro"
                            ? "* Verificare de securitate obligatorie pentru a continua"
                            : "* Security verification required to continue"}
                    </p>
                    <TurnstileWidget
                        key={verificationStep}
                        action={verificationStep === "code" ? "register" : "register_otp"}
                        theme="light"
                        resetKey={turnstileResetKey}
                        onTokenChange={setTurnstileToken}
                    />
                </div>
            )}

            <Button
                type="submit"
                className="w-full h-12 text-base bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl role-transition disabled:opacity-40 disabled:cursor-not-allowed"
                disabled={
                    loading ||
                    sendingCode ||
                    !emailCheck.isValid ||
                    (isClientTurnstileEnabled && !turnstileToken)
                }
            >
                {sendingCode ? (
                    <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t("auth.sendingCode")}
                    </span>
                ) : loading ? (
                    t("register.creating")
                ) : verificationStep === "code" ? (
                    t("auth.verifyAndCreateAccount")
                ) : (
                    t("auth.sendVerificationCode")
                )}
            </Button>

            <OAuthButtons
                mode="register"
                role={role}
                referralCode={hasReferral ? referralCode : ""}
                callbackUrl={activeCallback}
                disabled={loading || sendingCode}
                beforeStart={() => {
                    if (!gdprAccepted) {
                        toast.error(
                            t("auth.oauthGdprRequired") ||
                                "Bifează acordul pentru Termeni și GDPR înainte de a continua."
                        );
                        return false;
                    }
                    return true;
                }}
            />

            <p className="text-center text-sm text-[#4B5563] dark:text-gray-400">
                {t("register.alreadyHaveAccount")}{" "}
                <Link href={loginHref} className="text-[var(--role-accent)] font-semibold hover:underline">
                    {t("register.signIn")}
                </Link>
            </p>
        </form>
    );
}

export default function RegisterPage() {
    const { t, language } = useLanguage();
    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 flex items-center justify-center px-4 py-5 pb-20 sm:py-10">
            <Card className="w-full max-w-2xl shadow-xl border border-[#E2E8F0] border-t-4 border-t-[var(--role-accent)]">
                <CardHeader className="text-center p-4 sm:p-6 pb-2 sm:pb-4">
                    <Link href="/" className="flex items-center justify-center mb-2 sm:mb-4">
                        <MyGenieBrand
                            variant="split"
                            tone="light"
                            size="lg"
                            wordmarkClassName="text-xl sm:text-2xl font-black dark:text-white"
                        />
                    </Link>
                    <CardTitle className="text-2xl sm:text-3xl font-bold">{t("register.title")}</CardTitle>
                    <CardDescription className="text-sm sm:text-base">
                        {t("register.subtitle")}
                    </CardDescription>
                </CardHeader>

                <CardContent className="p-4 sm:p-6 pt-2">
                    <Suspense fallback={<div className="text-center p-8">{t("common.loading")}</div>}>
                        <RegisterForm />
                    </Suspense>
                </CardContent>
            </Card>
        </div>
    );
}
