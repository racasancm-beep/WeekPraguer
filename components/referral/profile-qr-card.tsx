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
    QrCode,
    Copy,
    Check,
    Download,
    Sparkles,
    Maximize2,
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
    qrDataUrl: string;
    referrerRole: string;
    createdAt?: string;
    stats: DarkerGenieStats;
}

export function ProfileQrCard({ role }: { role: "OWNER" | "CUSTOMER" | "SERVICE_OWNER" }) {
    const { data: session } = useSession();
    const isAdmin = (session?.user as any)?.role === "ADMIN";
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
                if (json?.code && json?.qrDataUrl) {
                    setData(json);
                }
            }
        } catch (e) {
            console.error("Failed to load referral QR code from server", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isAdmin) return;
        fetchCode();
    }, [role, isAdmin]);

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

    const handleDownload = () => {
        if (!data?.qrDataUrl) return;
        const link = document.createElement("a");
        link.href = data.qrDataUrl;
        link.download = `MyGenie-QR-${data.code}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(t("referral.downloadToast") || "Cod QR descărcat!");
    };

    const level = data?.stats?.genieLevel || 0;
    const confirmedCount = data?.stats?.confirmedReferrals || 0;
    const pendingCount = data?.stats?.pendingReferrals || 0;
    const progressToNext = data?.stats?.progressToNext || 0;
    const code =
        data?.code ||
        (role === "SERVICE_OWNER" ? "MG-SERV-..." : role === "OWNER" ? "MG-OWN-..." : "MG-CUST-...");

    return (
        <>
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-[var(--role-accent-tint)]/75 via-white to-[#F8FAFC] dark:from-gray-800 dark:to-gray-900 border-2 border-[var(--role-accent-border)] dark:border-gray-700 shadow-sm role-transition">
                {/* Header with Darker Genie preview */}
                <div className="flex items-center gap-2.5 mb-2 pb-2 border-b border-[var(--role-accent-border)]/50 dark:border-gray-700">
                    <DarkerGenieBadge level={level} size="md" />
                    <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-black text-gray-900 dark:text-gray-100 leading-tight flex items-center flex-wrap gap-1">
                            <span>{t("referral.genieLevel") || "Genie Level"} {level}</span>
                            {level > 0 && <Sparkles className="w-2.5 h-2.5 text-amber-500 shrink-0" />}
                        </div>
                        <div className="text-[9.5px] text-gray-500 leading-tight mt-0.5">
                            {confirmedCount}{" "}
                            {confirmedCount === 1
                                ? t("referral.confirmedCountSingle") || "referral"
                                : t("referral.confirmedCount") || "referrals"}
                        </div>
                        {pendingCount > 0 && (
                            <div className="text-[9px] font-bold text-amber-700 leading-tight mt-0.5">
                                + {pendingCount} {t("referral.pendingCount") || "în așteptare"}
                            </div>
                        )}
                    </div>
                </div>

                {/* QR Code and Progress inline container */}
                <div className="flex items-center gap-2 mb-1.5">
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
                        className={`group relative bg-white p-1 rounded-lg border border-[var(--role-accent-border)] shadow-sm flex items-center justify-center transition-all shrink-0 ${
                            isReady ? "cursor-pointer hover:border-[var(--role-accent)]" : "opacity-75"
                        }`}
                        title={t("referral.viewLarge") || "Enlarge QR code"}
                    >
                        {data?.qrDataUrl ? (
                            <img
                                src={data.qrDataUrl}
                                alt="Referral QR Code"
                                className="w-14 h-14 object-contain group-hover:scale-105 transition-transform"
                            />
                        ) : (
                            <div className="w-14 h-14 flex items-center justify-center bg-gray-50 rounded">
                                <QrCode className={`w-6 h-6 text-[var(--role-accent)] ${loading ? "animate-pulse" : ""}`} />
                            </div>
                        )}
                        {isReady && (
                            <div className="absolute inset-0 bg-[#111827]/15 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Maximize2 className="w-3.5 h-3.5 text-[#111827] drop-shadow" />
                            </div>
                        )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                        <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#F8FAFC] dark:bg-gray-800 text-[var(--role-accent)] border border-[var(--role-accent-border)] block truncate text-center">
                            {code}
                        </span>
                        <div className="text-[8px] text-gray-500 leading-tight font-medium">
                            {t("referral.reusableNotice") || "Link personal permanent · nelimitat"}
                        </div>
                        <div className="w-full h-1 bg-[#E2E8F0] dark:bg-gray-700 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-[var(--role-accent)] transition-all duration-500"
                                style={{ width: `${Math.min(100, (progressToNext / 10) * 100)}%` }}
                            />
                        </div>
                        <div className="text-[7.5px] text-[var(--role-accent)] font-bold">
                            {progressToNext}/10 {t("referral.towardsDarker") || "towards darker Genie"}
                        </div>
                    </div>
                </div>

                {/* Visible Copyable Personal Shareable Link */}
                <button
                    type="button"
                    onClick={handleCopy}
                    disabled={!isReady}
                    title={shareUrl || ""}
                    className="w-full mb-1.5 px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[var(--role-accent-tint)]/60 border border-[var(--role-accent-border)] text-left flex items-center justify-between gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                    <span className="flex items-center gap-1 min-w-0">
                        <Link2 className="w-3 h-3 text-[var(--role-accent)] shrink-0" />
                        <span className="text-[9px] font-semibold text-[#111827] truncate font-mono">
                            {displayLink || (t("referral.generating") || "Se generează...")}
                        </span>
                    </span>
                    <span className="text-[8px] font-black uppercase text-[var(--role-accent)] shrink-0">
                        {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </span>
                </button>

                {/* Primary 1-Tap Share Actions (Native Share & WhatsApp) */}
                <div className="grid grid-cols-2 gap-1 mb-1">
                    <Button
                        type="button"
                        size="sm"
                        disabled={!isReady}
                        onClick={handleNativeShare}
                        className="h-7 text-[9.5px] font-bold bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white px-1.5 role-transition"
                    >
                        <Share2 className="w-2.5 h-2.5 mr-1 shrink-0" />
                        <span className="truncate">{t("referral.shareBtn") || "Distribuie"}</span>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        disabled={!isReady}
                        onClick={handleWhatsAppShare}
                        className="h-7 text-[9.5px] font-bold bg-[#1F6E58] hover:bg-[#175544] text-white px-1.5 transition-colors"
                    >
                        <MessageCircle className="w-2.5 h-2.5 mr-1 shrink-0" />
                        <span className="truncate">{t("referral.whatsappBtn") || "WhatsApp"}</span>
                    </Button>
                </div>

                {/* Secondary Actions: Copy Link & Save QR */}
                <div className="grid grid-cols-2 gap-1">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!isReady}
                        onClick={handleCopy}
                        className="h-6 text-[9px] font-bold border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)] text-[#111827] px-1"
                    >
                        {copied ? <Check className="w-2.5 h-2.5 mr-0.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5 mr-0.5" />}
                        {copied ? t("referral.copied") || "Copied" : t("referral.copyLink") || "Copy Link"}
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!isReady}
                        onClick={handleDownload}
                        className="h-6 text-[9px] font-bold border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)] text-[#111827] px-1"
                    >
                        <Download className="w-2.5 h-2.5 mr-0.5" />
                        {t("referral.saveImage") || "Image"}
                    </Button>
                </div>
            </div>

            {/* Large Modal Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 text-center">
                    <DialogHeader className="text-center space-y-1">
                        <div className="mx-auto mb-2">
                            <DarkerGenieBadge level={level} size="lg" />
                        </div>
                        <DialogTitle className="text-xl font-black text-gray-900">
                            {t("referral.dialogTitle") || "Linkul și Codul tău QR Personal"}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500">
                            {t("referral.dialogSubtitle") ||
                                "Trimite acest link sau cod QR oricâtor prieteni vrei! Pentru fiecare 10 utilizatori noi cu o rezervare confirmată, Genie-ul tău devine mai întunecat."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="my-3 flex flex-col items-center">
                        <div className="p-3 bg-white rounded-2xl border-2 border-[var(--role-accent-border)] shadow-lg">
                            {data?.qrDataUrl && (
                                <img
                                    src={data.qrDataUrl}
                                    alt="Referral QR Code Large"
                                    className="w-48 h-48 object-contain"
                                />
                            )}
                        </div>
                        <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] rounded-lg text-sm font-mono font-bold">
                            {code}
                        </div>

                        {/* Stats Summary: Confirmed & Pending */}
                        <div className="mt-2.5 flex items-center justify-center gap-3 text-xs font-bold">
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

                        {/* Full Personal Link Display */}
                        <div className="w-full mt-3 text-left">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                                {t("referral.yourLink") || "Linkul tău personal"}
                            </p>
                            <div className="flex items-center gap-2 p-2 rounded-xl bg-[#F8FAFC] border border-[var(--role-accent-border)]">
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

                        <p className="text-xs text-gray-500 mt-2.5 max-w-xs">
                            {t("referral.activationRules") ||
                                "Linkul și codul QR sunt permanente (refolosibile la infinit) și se confirmă automat după prima rezervare finalizată."}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button
                            type="button"
                            onClick={handleNativeShare}
                            disabled={!isReady}
                            className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold text-xs role-transition"
                        >
                            <Share2 className="w-4 h-4 mr-1.5" />
                            {t("referral.shareBtn") || "Distribuie"}
                        </Button>
                        <Button
                            type="button"
                            onClick={handleWhatsAppShare}
                            disabled={!isReady}
                            className="bg-[#1F6E58] hover:bg-[#175544] text-white font-bold text-xs"
                        >
                            <MessageCircle className="w-4 h-4 mr-1.5" />
                            {t("referral.whatsappBtn") || "WhatsApp"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleCopy}
                            disabled={!isReady}
                            className="font-bold text-xs"
                        >
                            {copied ? <Check className="w-4 h-4 mr-1 text-emerald-600" /> : <Copy className="w-4 h-4 mr-1" />}
                            {copied ? t("referral.copied") || "Copied" : t("referral.copyLink") || "Copy Link"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleDownload}
                            disabled={!isReady}
                            className="font-bold text-xs"
                        >
                            <Download className="w-4 h-4 mr-1" />
                            {t("referral.downloadBtn") || "Descarcă QR"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
