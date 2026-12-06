"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { DarkerGenieBadge } from "@/components/referral/darker-genie-badge";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    Copy,
    Check,
    Sparkles,
    Share2,
    MessageCircle,
    Link2,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import {
    DarkerGenieStats,
    buildWhatsAppShareUrl,
    copyTextWithFallback,
} from "@/lib/referral-utils";

interface ReferralData {
    code: string;
    shareUrl?: string;
    registrationUrl: string;
    referrerRole: string;
    createdAt?: string;
    stats: DarkerGenieStats;
}

export function ProfileQrCard({ role }: { role: "OWNER" | "CUSTOMER" | "SERVICE_OWNER" }) {
    const { data: session, status } = useSession();
    const sessionRole = (session?.user as any)?.role;
    const isAdmin = sessionRole === "ADMIN";
    const { t } = useLanguage();
    const [data, setData] = useState<ReferralData | null>(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const fetchCode = async () => {
        try {
            setLoading(true);
            const res = await fetch("/api/referrals/my-code", { cache: "no-store" });
            if (res.ok) {
                const json = await res.json();
                if (json?.code) {
                    setData(json);
                }
            }
        } catch (e) {
            console.error("Failed to load referral link from server", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (status !== "authenticated" || isAdmin) return;
        fetchCode();
    }, [status, session?.user?.email, role, isAdmin]);

    if (isAdmin) {
        return null;
    }

    const shareUrl = data?.shareUrl || data?.registrationUrl || "";
    const displayLink = shareUrl ? shareUrl.replace(/^https?:\/\//i, "").replace(/^www\./i, "") : "";
    const inviteText =
        t("referral.inviteMessage") ||
        "Descoperă MyGenie — închiriază spații unice și servicii cu ora, fără garanție! Înscrie-te prin linkul meu:";
    const isReady = Boolean(data?.code && shareUrl);

    const handleCopy = async () => {
        if (!shareUrl) return;
        const ok = await copyTextWithFallback(shareUrl);
        if (ok) {
            setCopied(true);
            toast.success(t("referral.copiedToast") || "Link de recomandare copiat!");
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleNativeShare = async () => {
        if (!shareUrl) return;
        if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
            try {
                await navigator.share({
                    title: "MyGenie",
                    text: inviteText,
                    url: shareUrl,
                });
                return;
            } catch (err: any) {
                if (err?.name === "AbortError") return;
            }
        }
        const ok = await copyTextWithFallback(`${inviteText} ${shareUrl}`);
        if (ok) {
            setCopied(true);
            toast.success(t("referral.copiedToast") || "Link de recomandare copiat!");
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleWhatsAppShare = () => {
        if (!shareUrl || typeof window === "undefined") return;
        window.open(buildWhatsAppShareUrl(shareUrl, inviteText), "_blank", "noopener,noreferrer");
    };

    const level = data?.stats?.genieLevel || 0;
    const confirmedCount = data?.stats?.confirmedReferrals || 0;
    const pendingCount = data?.stats?.pendingReferrals || 0;
    const progressToNext = data?.stats?.progressToNext || 0;

    return (
        <>
            <div
                data-profile-genie-card="true"
                className="p-3 rounded-2xl bg-white dark:bg-gray-900 border-2 border-[var(--role-accent-border)] dark:border-gray-700 shadow-md role-transition"
            >
                {/* Top Header: Genie Badge + Level + Recommendations Count (Click to open details) */}
                <div
                    onClick={() => isReady && setIsDialogOpen(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                        if (isReady && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault();
                            setIsDialogOpen(true);
                        }
                    }}
                    className={`flex items-center gap-2.5 mb-2.5 pb-2.5 border-b border-[var(--role-accent-border)]/50 dark:border-gray-700 ${
                        isReady ? "cursor-pointer group" : ""
                    }`}
                    title={t("referral.viewLarge") || "View details"}
                >
                    <DarkerGenieBadge level={level} size="md" />
                    <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-gray-900 dark:text-gray-100 leading-tight flex items-center flex-wrap gap-1 group-hover:text-[var(--role-accent)] transition-colors">
                            <span>{t("referral.genieLevel") || "Genie Level"} {level}</span>
                            {level > 0 && <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-gray-600 dark:text-gray-300 font-medium leading-tight mt-0.5">
                            {confirmedCount}{" "}
                            {confirmedCount === 1
                                ? t("referral.confirmedCountSingle") || "referral"
                                : t("referral.confirmedCount") || "referrals"}
                        </div>
                        {pendingCount > 0 && (
                            <div className="text-[9.5px] font-bold text-amber-700 leading-tight mt-0.5">
                                + {pendingCount} {t("referral.pendingCount") || "în așteptare"}
                            </div>
                        )}
                    </div>
                </div>

                {/* Visible Copyable Personal Shareable Link */}
                <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!isReady}
                    title={shareUrl || ""}
                    className="w-full py-2 px-2.5 mb-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[var(--role-accent-tint)]/70 border border-[var(--role-accent-border)] text-left flex items-center justify-between gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                    <span className="flex items-center gap-1.5 min-w-0">
                        <Link2 className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                        <span className="text-[10px] font-semibold text-[#111827] truncate font-mono">
                            {displayLink || (loading ? (t("referral.generating") || "Se generează...") : "")}
                        </span>
                    </span>
                    <span className="shrink-0 text-[var(--role-accent)]">
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </span>
                </button>

                {/* Only the 2 Primary Share Buttons */}
                <div className="grid grid-cols-2 gap-1.5">
                    <Button
                        type="button"
                        size="sm"
                        disabled={!isReady}
                        onClick={handleNativeShare}
                        className="h-8 text-[10.5px] font-bold bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white px-2 role-transition"
                    >
                        <Share2 className="w-3 h-3 mr-1 shrink-0" />
                        <span className="truncate">{t("referral.shareBtn") || "Distribuie"}</span>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        disabled={!isReady}
                        onClick={handleWhatsAppShare}
                        className="h-8 text-[10.5px] font-bold bg-[#1F6E58] hover:bg-[#175544] text-white px-2 transition-colors"
                    >
                        <MessageCircle className="w-3 h-3 mr-1 shrink-0" />
                        <span className="truncate">{t("referral.whatsappBtn") || "WhatsApp"}</span>
                    </Button>
                </div>
            </div>

            {/* Clean Link & Share Modal Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 text-center">
                    <DialogHeader className="text-center space-y-1">
                        <div className="mx-auto mb-2">
                            <DarkerGenieBadge level={level} size="lg" />
                        </div>
                        <DialogTitle className="text-xl font-black text-gray-900 flex items-center justify-center gap-2">
                            <span>{t("referral.genieLevel") || "Genie Level"} {level}</span>
                            {level > 0 && <Sparkles className="w-5 h-5 text-amber-500" />}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500">
                            {t("referral.dialogSubtitle") ||
                                "Trimite acest link oricâtor prieteni vrei! Pentru fiecare 10 utilizatori noi cu o rezervare confirmată, Genie-ul tău devine mai întunecat."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="my-3 flex flex-col items-center space-y-3">
                        {/* Stats Summary: Confirmed & Pending */}
                        <div className="flex items-center justify-center gap-3 text-xs font-bold">
                            <span className="text-emerald-700">
                                {confirmedCount}{" "}
                                {confirmedCount === 1
                                    ? t("referral.confirmedCountSingle") || "recomandare confirmată"
                                    : t("referral.confirmedCount") || "recomandări confirmate"}
                            </span>
                            {pendingCount > 0 && (
                                <span className="text-amber-700">
                                    • {pendingCount} {t("referral.pendingCount") || "în așteptare"}
                                </span>
                            )}
                        </div>

                        {/* Darker Genie Progress Bar */}
                        <div className="w-full space-y-1">
                            <div className="flex justify-between text-xs font-bold text-gray-600">
                                <span>{t("referral.towardsDarker") || "spre Genie mai întunecat"}</span>
                                <span className="text-[var(--role-accent)]">{progressToNext} / 10</span>
                            </div>
                            <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-[var(--role-accent)] transition-all duration-500"
                                    style={{ width: `${Math.min(100, (progressToNext / 10) * 100)}%` }}
                                />
                            </div>
                        </div>

                        {/* Full Personal Link Display */}
                        <div className="w-full text-left">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                                {t("referral.yourLink") || "Linkul tău personal"}
                            </p>
                            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F8FAFC] border border-[var(--role-accent-border)]">
                                <Link2 className="w-4 h-4 text-[var(--role-accent)] shrink-0" />
                                <span className="text-xs font-mono font-semibold text-[#111827] truncate flex-1 select-all">
                                    {shareUrl}
                                </span>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={handleCopy}
                                    className="h-7 px-2 text-xs font-bold text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)] shrink-0"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </Button>
                            </div>
                        </div>

                        <p className="text-xs text-gray-500 max-w-xs">
                            {t("referral.activationRules") ||
                                "Linkul tău este permanent (refolosibil la infinit) și se confirmă automat după prima rezervare finalizată."}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button
                            type="button"
                            onClick={handleNativeShare}
                            disabled={!isReady}
                            className="h-10 bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold text-xs role-transition"
                        >
                            <Share2 className="w-4 h-4 mr-1.5" />
                            {t("referral.shareBtn") || "Distribuie"}
                        </Button>
                        <Button
                            type="button"
                            onClick={handleWhatsAppShare}
                            disabled={!isReady}
                            className="h-10 bg-[#1F6E58] hover:bg-[#175544] text-white font-bold text-xs"
                        >
                            <MessageCircle className="w-4 h-4 mr-1.5" />
                            {t("referral.whatsappBtn") || "WhatsApp"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
