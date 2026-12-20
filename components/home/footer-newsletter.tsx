"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, CheckCircle2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { TurnstileWidget, isClientTurnstileEnabled } from "@/components/security/turnstile-widget";
import { useEmailDomainCheck } from "@/hooks/use-email-domain-check";
import { EmailDomainFeedback } from "@/components/security/email-domain-feedback";

export function FooterNewsletter() {
    const { t, language } = useLanguage();
    const [email, setEmail] = useState("");
    const [marketingConsent, setMarketingConsent] = useState(false);
    const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState("");
    const [turnstileResetKey, setTurnstileResetKey] = useState(0);
    const [submittedState, setSubmittedState] = useState<"idle" | "pending" | "already_active">("idle");
    const emailCheck = useEmailDomainCheck(email, language);
    const hasVerifiedEmail = emailCheck.isValid;

    useEffect(() => {
        if (!hasVerifiedEmail && turnstileToken) {
            setTurnstileToken("");
        }
    }, [hasVerifiedEmail, turnstileToken]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (submitting) return;

        if (!hasVerifiedEmail) {
            emailCheck.onBlur();
            toast.error(emailCheck.errorMessage || t("auth.invalidEmail"));
            return;
        }
        if (!marketingConsent || !privacyAcknowledged) {
            toast.error(t("newsletter.errorBothBoxes"));
            return;
        }
        if (isClientTurnstileEnabled && !turnstileToken) {
            toast.error("Please complete the security check.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch("/api/newsletter/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: email.trim(),
                    marketingConsent: true,
                    privacyAcknowledged: true,
                    language,
                    turnstileToken,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                toast.error(data?.error || "Could not process subscription.");
                return;
            }

            if (data.status === "already_active") {
                setSubmittedState("already_active");
                toast.info(t("newsletter.alreadyActive"));
            } else {
                setSubmittedState("pending");
                setEmail("");
                setMarketingConsent(false);
                setPrivacyAcknowledged(false);
                toast.success(t("newsletter.pendingTitle"));
            }
        } catch {
            toast.error("Connection error. Please try again.");
        } finally {
            setSubmitting(false);
            setTurnstileResetKey((k) => k + 1);
            setTurnstileToken("");
        }
    };

    return (
        <div className="space-y-3.5">
            <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
                    {t("newsletter.title")}
                </h4>
                <p className="text-sm font-semibold text-white mt-1.5">
                    {t("newsletter.heading")}
                </p>
            </div>

            {submittedState === "pending" ? (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{t("newsletter.pendingTitle")}</span>
                    </div>
                    <p className="text-emerald-100/90 leading-relaxed">
                        {t("newsletter.pendingDesc")}
                    </p>
                </div>
            ) : submittedState === "already_active" ? (
                <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-3.5 text-xs text-sky-200">
                    {t("newsletter.alreadyActive")}
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-3" data-newsletter-form="true">
                    <div>
                        <label htmlFor="footer-newsletter-email" className="sr-only">
                            {t("newsletter.emailLabel")}
                        </label>
                        <div className="relative">
                            <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <Input
                                id="footer-newsletter-email"
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                onBlur={emailCheck.onBlur}
                                aria-invalid={Boolean(emailCheck.errorMessage)}
                                placeholder={t("newsletter.emailPlaceholder")}
                                className={`h-10 pl-9 bg-white/5 text-white placeholder:text-gray-400 rounded-xl text-xs ${
                                    emailCheck.errorMessage
                                        ? "border-rose-400 focus-visible:ring-rose-400"
                                        : "border-slate-700 focus-visible:ring-[#93C5FD]"
                                }`}
                            />
                        </div>
                        <EmailDomainFeedback
                            variant="dark"
                            isChecking={emailCheck.isChecking}
                            errorMessage={emailCheck.errorMessage}
                            suggestedDomain={emailCheck.suggestedDomain}
                            language={language}
                            onApplySuggestion={() => setEmail(emailCheck.applySuggestion(email))}
                        />
                    </div>

                    <label className="flex items-start gap-2.5 text-[11px] leading-snug text-gray-300 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={marketingConsent}
                            onChange={(e) => setMarketingConsent(e.target.checked)}
                            data-newsletter-marketing-consent="true"
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-500 bg-transparent text-[#0F4C5C] accent-[#14B8A6] shrink-0"
                        />
                        <span>{t("newsletter.marketingConsent")}</span>
                    </label>

                    <label className="flex items-start gap-2.5 text-[11px] leading-snug text-gray-300 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={privacyAcknowledged}
                            onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
                            data-newsletter-privacy-ack="true"
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-500 bg-transparent text-[#0F4C5C] accent-[#14B8A6] shrink-0"
                        />
                        <span>
                            {t("newsletter.privacyAckPrefix")}{" "}
                            <Link
                                href="/privacy"
                                className="underline text-[#93C5FD] hover:text-white font-semibold"
                            >
                                {t("newsletter.privacyLink")}
                            </Link>
                            .
                        </span>
                    </label>

                    {hasVerifiedEmail && isClientTurnstileEnabled && (
                        <div className="space-y-1.5">
                            {!turnstileToken && (
                                <p className="text-[11px] font-medium text-[#93C5FD]">
                                    {language === "ro"
                                        ? "* Verificare de securitate obligatorie pentru abonare"
                                        : "* Security verification required to subscribe"}
                                </p>
                            )}
                            <TurnstileWidget
                                action="newsletter"
                                theme="dark"
                                resetKey={turnstileResetKey}
                                onTokenChange={setTurnstileToken}
                            />
                        </div>
                    )}

                    <Button
                        type="submit"
                        disabled={submitting || !hasVerifiedEmail || (isClientTurnstileEnabled && !turnstileToken)}
                        className="w-full h-10 rounded-xl bg-[#0F4C5C] hover:bg-[#136074] text-white font-bold text-xs tracking-wide uppercase transition-all disabled:opacity-35 disabled:bg-[#0F4C5C]/40 disabled:cursor-not-allowed"
                    >
                        {submitting ? (
                            <span className="inline-flex items-center gap-1.5">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                {t("newsletter.subscribing")}
                            </span>
                        ) : (
                            t("newsletter.subscribeBtn")
                        )}
                    </Button>
                </form>
            )}
        </div>
    );
}
