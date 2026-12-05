"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { DarkerGenieBadge } from "@/components/referral/darker-genie-badge";
import {
    DarkerGenieStats,
    buildWhatsAppShareUrl,
    copyTextWithFallback,
} from "@/lib/referral-utils";
import { useLanguage } from "@/lib/i18n/language-context";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    Sparkles,
    Copy,
    Check,
    Download,
    QrCode,
    ChevronUp,
    ChevronDown,
    Share2,
    MessageCircle,
    Link2,
} from "lucide-react";
import { toast } from "sonner";

interface ReferralData {
    code: string;
    shareUrl?: string;
    registrationUrl: string;
    qrDataUrl: string;
    referrerRole: string;
    stats: DarkerGenieStats;
}

export function BottomLeftProfileGenie() {
    const { data: session, status } = useSession();
    const pathname = usePathname();
    const { t } = useLanguage();
    const [data, setData] = useState<ReferralData | null>(null);
    const [copied, setCopied] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);

    useEffect(() => {
        if (typeof window !== "undefined" && window.innerWidth < 768) {
            setIsMinimized(true);
        }
    }, []);

    const userRole = (session?.user as any)?.role || "CUSTOMER";
    const isAdmin = userRole === "ADMIN";

    const fetchCode = async () => {
        try {
            const res = await fetch("/api/referrals/my-code", { cache: "no-store" });
            if (res.ok) {
                const json = await res.json();
                if (json?.code && json?.qrDataUrl) {
                    setData(json);
                }
            }
        } catch (e) {
            console.error("Failed to load floating Genie referral data", e);
        }
    };

    useEffect(() => {
        if (status === "authenticated" && !isAdmin) {
            fetchCode();
        }
    }, [status, userRole, isAdmin]);

    // Don't render for unauthenticated visitors, Admin accounts, or before real DB code loads
    if (status !== "authenticated" || !session?.user || isAdmin || !data?.code) {
        return null;
    }

    // Hide on auth/legal/messages pages AND dashboard routes where ProfileQrCard is already in the sidebar & drawer
    if (
        !pathname ||
        pathname.startsWith("/messages") ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/register") ||
        pathname.startsWith("/cookies") ||
        pathname.startsWith("/privacy") ||
        pathname.startsWith("/terms") ||
        pathname.startsWith("/gdpr") ||
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/owner")
    ) {
        return null;
    }

    const level = data.stats?.genieLevel || 0;
    const confirmedCount = data.stats?.confirmedReferrals || 0;
    const pendingCount = data.stats?.pendingReferrals || 0;
    const progressToNext = data.stats?.progressToNext || 0;
    const code = data.code;
    const shareUrl = data.shareUrl || data.registrationUrl || "";
    const inviteText =
        t("referral.inviteMessage") ||
        "Descoperă MyGenie — închiriază spații unice și servicii cu ora, fără garanție! Înscrie-te prin linkul meu:";
    const roleLabel =
        userRole === "SERVICE_OWNER"
            ? t("owner.serviceOwnerRoleBadge") || "Service Owner"
            : userRole === "OWNER"
            ? t("owner.roleBadge") || "Owner"
            : t("renter.roleBadge") || "Customer";

    const handleCopy = async (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!shareUrl) return;
        const ok = await copyTextWithFallback(shareUrl);
        if (ok) {
            setCopied(true);
            toast.success(t("referral.copiedToast") || "Link de recomandare copiat!");
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleNativeShare = async (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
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

    return (
        <>
            {/* Left Down Corner Floating Badge */}
            <aside
                aria-label="Profil Genie Level"
                className="fixed bottom-2.5 left-[54px] sm:bottom-4 sm:left-[76px] z-40 select-none transition-all duration-300"
            >
                {isMinimized ? (
                    <button
                        type="button"
                        onClick={() => setIsMinimized(false)}
                        className="group relative flex items-center justify-center p-1 rounded-2xl bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-2 border-[var(--role-accent-border)] dark:border-gray-700 shadow-xl hover:scale-105 role-transition"
                        title={`${t("referral.genieLevel") || "Genie Level"} ${level} — ${t("referral.expand") || "Expand"}`}
                    >
                        <DarkerGenieBadge level={level} size="md" className="w-16 h-16 sm:w-20 sm:h-20" />
                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--role-accent)] text-[9px] font-black text-white shadow-sm">
                            <ChevronUp className="w-2.5 h-2.5" />
                        </span>
                    </button>
                ) : (
                    <div className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-2 border-[var(--role-accent-border)] dark:border-gray-700 shadow-xl max-w-[calc(100vw-66px)] sm:max-w-[360px] hover:border-[var(--role-accent)] role-transition">
                        <div
                            onClick={() => setIsDialogOpen(true)}
                            role="button"
                            tabIndex={0}
                            className="relative cursor-pointer hover:scale-105 transition-transform shrink-0"
                            title={t("referral.dialogTitle") || "QR Code"}
                        >
                            <DarkerGenieBadge level={level} size="md" className="w-16 h-16 sm:w-20 sm:h-20" />
                        </div>

                        <div
                            onClick={() => setIsDialogOpen(true)}
                            role="button"
                            tabIndex={0}
                            className="min-w-0 flex-1 cursor-pointer"
                        >
                            <div className="flex items-center gap-1 font-black text-xs text-gray-900 dark:text-gray-100 truncate">
                                <span>{t("referral.genieLevel") || "Genie Level"} {level}</span>
                                <span className="text-[9px] font-bold text-[var(--role-accent)]">
                                    ({roleLabel})
                                </span>
                                {level > 0 && <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />}
                            </div>
                            <div className="text-[10px] text-gray-500 truncate">
                                {confirmedCount}{" "}
                                {confirmedCount === 1
                                    ? t("referral.confirmedCountSingle") || "referral"
                                    : t("referral.confirmedCount") || "referrals"}{" "}
                                ({progressToNext}/10)
                            </div>
                            {pendingCount > 0 && (
                                <div className="text-[9.5px] font-bold text-amber-700 truncate">
                                    + {pendingCount} {t("referral.pendingCount") || "în așteptare"}
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleNativeShare}
                            className="p-1.5 rounded-lg text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)] dark:hover:bg-gray-800 transition-colors shrink-0"
                            title={t("referral.shareBtn") || "Distribuie"}
                        >
                            <Share2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                            type="button"
                            onClick={handleCopy}
                            className="p-1.5 rounded-lg text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)] dark:hover:bg-gray-800 transition-colors shrink-0"
                            title={t("referral.copyLink") || "Copy Link"}
                        >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>

                        <button
                            type="button"
                            onClick={() => setIsMinimized(true)}
                            className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors shrink-0"
                            title={t("referral.minimize") || "Minimize"}
                        >
                            <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </aside>

            {/* Modal Dialog with Full QR Code & Personal Shareable Link */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-6 bg-white dark:bg-gray-900 rounded-3xl border-2 border-[var(--role-accent-border)]">
                    <DialogHeader className="text-center pb-2">
                        <div className="flex justify-center mb-2">
                            <DarkerGenieBadge level={level} size="lg" />
                        </div>
                        <DialogTitle className="text-xl font-black text-gray-900 dark:text-gray-100 flex items-center justify-center gap-2">
                            <span>{t("referral.genieLevel") || "Genie Level"} {level}</span>
                            {level > 0 && <Sparkles className="w-5 h-5 text-amber-500" />}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500">
                            {roleLabel} • {confirmedCount}{" "}
                            {confirmedCount === 1
                                ? t("referral.confirmedCountSingle") || "referral"
                                : t("referral.confirmedCount") || "referrals"}
                            {pendingCount > 0 ? ` • ${pendingCount} ${t("referral.pendingCount") || "în așteptare"}` : ""}
                        </DialogDescription>
                    </DialogHeader>

                    {/* QR Code Presentation */}
                    <div className="bg-gradient-to-b from-[var(--role-accent-tint)]/60 to-white dark:from-gray-800 dark:to-gray-900 p-4 rounded-2xl border border-[var(--role-accent-border)] flex flex-col items-center">
                        {data?.qrDataUrl ? (
                            <img
                                src={data.qrDataUrl}
                                alt="QR Code"
                                className="w-44 h-44 object-contain rounded-xl bg-white p-2 border border-[var(--role-accent-border)] shadow-md"
                            />
                        ) : (
                            <div className="w-44 h-44 flex items-center justify-center bg-gray-100 rounded-xl">
                                <QrCode className="w-10 h-10 text-[var(--role-accent)] animate-spin" />
                            </div>
                        )}

                        <div className="mt-2.5 font-mono text-sm font-black text-[var(--role-accent)] bg-[var(--role-accent-tint)] dark:bg-gray-800 px-3 py-1 rounded-lg border border-[var(--role-accent-border)]">
                            {code}
                        </div>

                        {/* Visible Shareable Link */}
                        <div className="w-full mt-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                                {t("referral.yourLink") || "Linkul tău personal"}
                            </p>
                            <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-gray-900 border border-[var(--role-accent-border)]">
                                <Link2 className="w-4 h-4 text-[var(--role-accent)] shrink-0" />
                                <span className="text-xs font-mono font-semibold text-[#111827] dark:text-gray-100 truncate flex-1 select-all">
                                    {shareUrl}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleCopy()}
                                    className="p-1 rounded-md text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)] shrink-0"
                                >
                                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                        </div>

                        {/* Darker Genie Progress */}
                        <div className="w-full mt-3.5 space-y-1">
                            <div className="flex justify-between text-xs font-bold text-gray-600 dark:text-gray-300">
                                <span>{t("referral.towardsDarker") || "towards darker Genie"}</span>
                                <span className="text-[var(--role-accent)]">{progressToNext} / 10</span>
                            </div>
                            <div className="w-full h-2 bg-[#E2E8F0] dark:bg-gray-700 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-[var(--role-accent)] transition-all duration-500"
                                    style={{ width: `${Math.min(100, (progressToNext / 10) * 100)}%` }}
                                />
                            </div>
                            <p className="text-[10px] text-gray-400 text-center pt-1">
                                {t("referral.darkerRule") || "For every 10 confirmed referrals, your Genie becomes darker."}
                            </p>
                        </div>
                    </div>

                    {/* Actions: Share + WhatsApp + Copy Link + Save QR */}
                    <div className="grid grid-cols-2 gap-2 pt-2">
                        <Button
                            type="button"
                            onClick={() => handleNativeShare()}
                            className="font-bold bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white role-transition"
                        >
                            <Share2 className="w-4 h-4 mr-1.5" />
                            {t("referral.shareBtn") || "Distribuie"}
                        </Button>
                        <Button
                            type="button"
                            onClick={handleWhatsAppShare}
                            className="font-bold bg-[#1F6E58] hover:bg-[#175544] text-white"
                        >
                            <MessageCircle className="w-4 h-4 mr-1.5" />
                            {t("referral.whatsappBtn") || "WhatsApp"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleCopy()}
                            className="font-bold border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)] text-[#111827]"
                        >
                            {copied ? <Check className="w-4 h-4 mr-1.5 text-emerald-600" /> : <Copy className="w-4 h-4 mr-1.5" />}
                            {copied ? t("referral.copied") || "Copied!" : t("referral.copyLink") || "Copy Link"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleDownload}
                            className="font-bold border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)] text-[#111827]"
                        >
                            <Download className="w-4 h-4 mr-1.5" />
                            {t("referral.saveQr") || "Save QR"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
