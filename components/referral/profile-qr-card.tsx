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
import { QrCode, Copy, Check, RefreshCw, Download, Sparkles, Maximize2 } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { DarkerGenieStats, calculateGenieLevel } from "@/lib/referral-utils";

interface ReferralData {
    code: string;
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
    const [refreshing, setRefreshing] = useState(false);
    const [copied, setCopied] = useState(false);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Immediate client-side fallback generation to ensure the QR code is NEVER blank
    const generateClientFallback = (forcedRole: "OWNER" | "CUSTOMER" | "SERVICE_OWNER") => {
        try {
            const prefix = forcedRole === "SERVICE_OWNER" ? "MG-SERV" : forcedRole === "OWNER" ? "MG-OWN" : "MG-CUST";
            const randomCode = `${prefix}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
            const origin = typeof window !== "undefined" ? window.location.origin : "https://www.mygenieurope.com";
            const registrationUrl = `${origin}/register?ref=${randomCode}`;
            const qrDataUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(registrationUrl)}`;
            return {
                code: randomCode,
                registrationUrl,
                qrDataUrl,
                referrerRole: forcedRole,
                stats: calculateGenieLevel(0),
            };
        } catch {
            return null;
        }
    };

    const fetchCode = async (refresh: boolean = false) => {
        try {
            if (refresh) setRefreshing(true);
            const res = await fetch(`/api/referrals/my-code${refresh ? "?refresh=true" : ""}`, {
                method: refresh ? "POST" : "GET",
            });
            if (res.ok) {
                const json = await res.json();
                if (json?.code && json?.qrDataUrl) {
                    setData(json);
                    return;
                }
            }
            setData((prev) => prev || generateClientFallback(role));
        } catch (e) {
            console.error("Failed to load referral QR code from server", e);
            setData((prev) => prev || generateClientFallback(role));
        } finally {
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (isAdmin) return;
        const fallback = generateClientFallback(role);
        if (fallback) setData(fallback);
        fetchCode(false);
    }, [role, isAdmin]);

    if (isAdmin) {
        return null;
    }

    const handleCopy = () => {
        if (!data?.registrationUrl) return;
        navigator.clipboard.writeText(data.registrationUrl);
        setCopied(true);
        toast.success(t("referral.copiedToast") || "Link de recomandare copiat!");
        setTimeout(() => setCopied(false), 2000);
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
    const progressToNext = data?.stats?.progressToNext || 0;
    const code = data?.code || (role === "SERVICE_OWNER" ? "MG-SERV-XXXX" : role === "OWNER" ? "MG-OWN-XXXX" : "MG-CUST-XXXX");

    return (
        <>
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-[var(--role-accent-tint)]/75 via-white to-[#F8FAFC] dark:from-gray-800 dark:to-gray-900 border-2 border-[var(--role-accent-border)] dark:border-gray-700 shadow-sm role-transition">
                {/* Header with Darker Genie preview */}
                <div className="flex items-start justify-between gap-2 mb-2 pb-2 border-b border-[var(--role-accent-border)]/50 dark:border-gray-700">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <DarkerGenieBadge level={level} size="md" />
                        <div className="min-w-0">
                            <div className="text-[11px] font-black text-gray-900 dark:text-gray-100 leading-tight flex items-center flex-wrap gap-1">
                                <span>{t("referral.genieLevel") || "Genie Level"} {level}</span>
                                {level > 0 && <Sparkles className="w-2.5 h-2.5 text-amber-500 shrink-0" />}
                            </div>
                            <div className="text-[9.5px] text-gray-500 leading-tight mt-0.5">
                                {confirmedCount} {confirmedCount === 1 ? (t("referral.confirmedCountSingle") || "referral") : (t("referral.confirmedCount") || "referrals")}
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={() => fetchCode(true)}
                        disabled={refreshing}
                        className="p-1 rounded-md text-gray-400 hover:text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)] transition-colors shrink-0"
                        title={t("referral.refreshCode") || "Generate new QR code"}
                    >
                        <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin text-[var(--role-accent)]" : ""}`} />
                    </button>
                </div>

                {/* QR Code and Code inline container */}
                <div className="flex items-center gap-2 mb-1.5">
                    <div
                        onClick={() => setIsDialogOpen(true)}
                        role="button"
                        tabIndex={0}
                        className="group relative bg-white p-1 rounded-lg border border-[var(--role-accent-border)] shadow-sm flex items-center justify-center cursor-pointer hover:border-[var(--role-accent)] transition-all shrink-0"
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
                                <QrCode className="w-6 h-6 text-[var(--role-accent)] animate-spin" />
                            </div>
                        )}
                        <div className="absolute inset-0 bg-[#111827]/15 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <Maximize2 className="w-3.5 h-3.5 text-[#111827] drop-shadow" />
                        </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                        <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#F8FAFC] dark:bg-gray-800 text-[var(--role-accent)] border border-[var(--role-accent-border)] block truncate text-center">
                            {code}
                        </span>
                        <div className="text-[8px] text-gray-400 leading-tight">
                            {t("referral.singleUseNotice") || "Unique per login session (1 use)"}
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

                {/* Actions */}
                <div className="grid grid-cols-2 gap-1">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCopy}
                        className="h-6 text-[9px] font-bold border-[var(--role-accent-border)] hover:bg-[var(--role-accent-tint)] text-[#111827] px-1"
                    >
                        {copied ? <Check className="w-2.5 h-2.5 mr-0.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5 mr-0.5" />}
                        {copied ? (t("referral.copied") || "Copied") : (t("referral.copyLink") || "Link")}
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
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
                            {t("referral.dialogTitle") || "Codul tău QR Unic de Recomandare"}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500">
                            {t("referral.dialogSubtitle") ||
                                "Partajează acest cod la crearea unui cont nou. Pentru fiecare 10 noi utilizatori cu închiriere confirmată, Genie-ul tău devine mai întunecat!"}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="my-4 flex flex-col items-center">
                        <div className="p-4 bg-white rounded-2xl border-2 border-[var(--role-accent-border)] shadow-lg">
                            {data?.qrDataUrl && (
                                <img
                                    src={data.qrDataUrl}
                                    alt="Referral QR Code Large"
                                    className="w-56 h-56 object-contain"
                                />
                            )}
                        </div>
                        <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] rounded-lg text-sm font-mono font-bold">
                            {code}
                        </div>
                        <p className="text-xs text-gray-500 mt-2 max-w-xs">
                            {t("referral.activationRules") ||
                                "Codul se consumă la crearea contului și devine confirmat după prima închiriere confirmată."}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2">
                        <Button
                            variant="outline"
                            onClick={handleCopy}
                            className="font-bold text-xs"
                        >
                            {copied ? <Check className="w-4 h-4 mr-1 text-emerald-600" /> : <Copy className="w-4 h-4 mr-1" />}
                            {copied ? (t("referral.copied") || "Copied") : (t("referral.copyLink") || "Copy Link")}
                        </Button>
                        <Button
                            onClick={handleDownload}
                            className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold text-xs role-transition"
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
