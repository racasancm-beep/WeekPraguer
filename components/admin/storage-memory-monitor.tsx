"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    AlertTriangle,
    BellRing,
    CheckCircle2,
    Clock,
    Cloud,
    Database,
    HardDrive,
    Image as ImageIcon,
    Loader2,
    Mail,
    RefreshCw,
    Send,
    ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import type { StorageMonitorReport, StoragePoolMetric } from "@/lib/storage-monitor";

function formatBytesClient(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    const value = bytes / Math.pow(1024, i);
    return `${value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[i]}`;
}

export function StorageMemoryMonitor() {
    const { language } = useLanguage();
    const [report, setReport] = useState<StorageMonitorReport | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [sendingTest, setSendingTest] = useState(false);

    const copy =
        language === "en"
            ? {
                  badge: "MEMORY & STORAGE MONITORING",
                  title: "Cloudflare & Database Memory Usage",
                  subtitle:
                      "Real-time monitoring of all storage pools used by MyGenie with automatic email alert at ≥ 90% capacity.",
                  alertActive: "90% Alert Active",
                  alertCritical: "CRITICAL ALERT ≥90%",
                  checkNow: "Check Now",
                  sendTest: "Send Test Email",
                  sendingTest: "Sending...",
                  statusAlertsCard: "ALERT STATUS (90% LIMIT)",
                  activeAlertsLabel: "Active Alerts",
                  statusOk: "Normal",
                  statusWarn: "Warning",
                  statusCrit: "Critical ≥90%",
                  statusUnconf: "Not configured",
                  dataStoredLabel: "Stored data:",
                  estimateLabel: "Est. time to 90% alert:",
                  thresholdMark: "90% alert threshold",
                  reached90: "Threshold reached (≥90%)",
                  stableLong: "Stable (> 24 months)",
                  daysUnit: "days",
                  monthsUnit: "months",
                  aboutPrefix: "~",
                  moreThan24m: "> 24 months",
                  autoEmailRule:
                      "Automatic email notification when ANY storage reaches ≥ 90% →",
                  lastChecked: "Last checked:",
                  lastAlert: "Last 90% alert sent:",
                  noAlertsYet: "No critical alerts triggered",
                  growth30d: "30d growth:",
                  units: { files: "files", rows: "rows", tables: "tables", images: "images" },
                  testSentOk: "Test alert email sent to weekpraguer@gmail.com!",
                  testSentErr: "Could not send test alert email.",
                  loadErr: "Could not load storage metrics.",
              }
            : language === "hu"
            ? {
                  badge: "MEMÓRIA & TÁRHELY MONITOROZÁS",
                  title: "Cloudflare & Adatbázis Memóriahasználat",
                  subtitle:
                      "A MyGenie összes tárhelyének valós idejű figyelése, automatikus e-mail riasztással ≥ 90% kihasználtságnál.",
                  alertActive: "90% Riasztás Aktív",
                  alertCritical: "KRITIKUS RIASZTÁS ≥90%",
                  checkNow: "Ellenőrzés most",
                  sendTest: "Teszt e-mail küldése",
                  sendingTest: "Küldés...",
                  statusAlertsCard: "RIASZTÁSI ÁLLAPOT (90% HATÁR)",
                  activeAlertsLabel: "Aktív riasztás",
                  statusOk: "Normál",
                  statusWarn: "Figyelem",
                  statusCrit: "Kritikus ≥90%",
                  statusUnconf: "Nincs konfigurálva",
                  dataStoredLabel: "Tárolt adatok:",
                  estimateLabel: "Becsült idő a 90%-os riasztásig:",
                  thresholdMark: "90% riasztási határ",
                  reached90: "Határ elérve (≥90%)",
                  stableLong: "Stabil (> 24 hónap)",
                  daysUnit: "nap",
                  monthsUnit: "hónap",
                  aboutPrefix: "~",
                  moreThan24m: "> 24 hónap",
                  autoEmailRule:
                      "Automatikus e-mail riasztás, ha BÁRMELYIK tárhely eléri a ≥ 90%-ot →",
                  lastChecked: "Utolsó ellenőrzés:",
                  lastAlert: "Utolsó 90%-os riasztás:",
                  noAlertsYet: "Nem volt kritikus riasztás",
                  growth30d: "30 napos növekedés:",
                  units: { files: "fájl", rows: "sor", tables: "tábla", images: "kép" },
                  testSentOk: "Teszt riasztó e-mail elküldve: weekpraguer@gmail.com!",
                  testSentErr: "Nem sikerült elküldeni a teszt e-mailt.",
                  loadErr: "Nem sikerült betölteni a tárhely adatokat.",
              }
            : language === "de"
            ? {
                  badge: "SPEICHER- & CLOUDFLARE-MONITORING",
                  title: "Cloudflare & Datenbank-Speichernutzung",
                  subtitle:
                      "Echtzeit-Überwachung aller von MyGenie genutzten Speicher mit automatischem E-Mail-Alarm ab ≥ 90%.",
                  alertActive: "90%-Alarm Aktiv",
                  alertCritical: "KRITISCHER ALARM ≥90%",
                  checkNow: "Jetzt prüfen",
                  sendTest: "Test-E-Mail senden",
                  sendingTest: "Wird gesendet...",
                  statusAlertsCard: "ALARMSTATUS (90%-GRENZE)",
                  activeAlertsLabel: "Aktive Alarme",
                  statusOk: "Normal",
                  statusWarn: "Warnung",
                  statusCrit: "Kritisch ≥90%",
                  statusUnconf: "Nicht konfiguriert",
                  dataStoredLabel: "Gespeicherte Daten:",
                  estimateLabel: "Geschätzte Zeit bis 90%-Alarm:",
                  thresholdMark: "90%-Alarmgrenze",
                  reached90: "Grenze erreicht (≥90%)",
                  stableLong: "Stabil (> 24 Monate)",
                  daysUnit: "Tage",
                  monthsUnit: "Monate",
                  aboutPrefix: "~",
                  moreThan24m: "> 24 Monate",
                  autoEmailRule:
                      "Automatische E-Mail-Benachrichtigung ab ≥ 90% Auslastung →",
                  lastChecked: "Zuletzt geprüft:",
                  lastAlert: "Letzter 90%-Alarm:",
                  noAlertsYet: "Keine kritischen Alarme",
                  growth30d: "30-Tage-Zuwachs:",
                  units: { files: "Dateien", rows: "Zeilen", tables: "Tabellen", images: "Bilder" },
                  testSentOk: "Test-Alarm-E-Mail an weekpraguer@gmail.com gesendet!",
                  testSentErr: "Test-E-Mail konnte nicht gesendet werden.",
                  loadErr: "Speicherdaten konnten nicht geladen werden.",
              }
            : {
                  badge: "MONITORIZARE MEMORIE & STOCARE",
                  title: "Utilizare Memorie Cloudflare & Baze de Date",
                  subtitle:
                      "Monitorizare în timp real a tuturor mediilor de stocare utilizate de platformă, cu alertă automată prin email la ≥ 90%.",
                  alertActive: "Alertă ≥90% Activă",
                  alertCritical: "ALERTĂ CRITICĂ ≥90%",
                  checkNow: "Verifică Acum",
                  sendTest: "Trimite email test",
                  sendingTest: "Se trimite...",
                  statusAlertsCard: "STATUS ALERTE (PRAG 90%)",
                  activeAlertsLabel: "Alerte Active",
                  statusOk: "Normal",
                  statusWarn: "Atenție",
                  statusCrit: "Critic ≥90%",
                  statusUnconf: "Neconfigurat",
                  dataStoredLabel: "Date stocate:",
                  estimateLabel: "Estimare până la pragul de alertă (90%):",
                  thresholdMark: "Prag alertă 90%",
                  reached90: "Prag atins (≥90%)",
                  stableLong: "Stabil (> 24 luni)",
                  daysUnit: "zile",
                  monthsUnit: "luni",
                  aboutPrefix: "~",
                  moreThan24m: "> 24 luni",
                  autoEmailRule:
                      "Notificare email automată când ORICE memorie atinge ≥ 90% →",
                  lastChecked: "Ultima verificare:",
                  lastAlert: "Ultima alertă 90% trimisă:",
                  noAlertsYet: "Nicio alertă critică declanșată",
                  growth30d: "Creștere 30 zile:",
                  units: { files: "fișiere", rows: "rânduri", tables: "tabele", images: "imagini" },
                  testSentOk: "Emailul de test a fost trimis către weekpraguer@gmail.com!",
                  testSentErr: "Nu s-a putut trimite emailul de test.",
                  loadErr: "Nu s-au putut încărca datele de memorie.",
              };

    const fetchReport = useCallback(
        async (isManual = false) => {
            if (isManual) setRefreshing(true);
            else setLoading(true);
            try {
                const res = await fetch("/api/admin/storage-monitor", { cache: "no-store" });
                if (!res.ok) throw new Error("Failed");
                const data: StorageMonitorReport = await res.json();
                setReport(data);
                if (isManual) {
                    toast.success(
                        data.alertTriggeredNow
                            ? `Alertă critică ≥90% trimisă către ${data.alertRecipient}!`
                            : language === "en"
                            ? "Storage usage refreshed."
                            : "Datele de memorie au fost actualizate."
                    );
                }
            } catch {
                if (isManual) toast.error(copy.loadErr);
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [copy.loadErr, language]
    );

    useEffect(() => {
        fetchReport(false);
    }, [fetchReport]);

    const handleSendTestAlert = async () => {
        setSendingTest(true);
        try {
            const res = await fetch("/api/admin/storage-monitor", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "test-alert" }),
            });
            const data = await res.json();
            if (!res.ok || !data?.success) {
                toast.error(data?.message || copy.testSentErr);
            } else {
                if (data.report) setReport(data.report);
                toast.success(copy.testSentOk);
            }
        } catch {
            toast.error(copy.testSentErr);
        } finally {
            setSendingTest(false);
        }
    };

    const formatEstimate = (pool: StoragePoolMetric): string => {
        if (!pool.configured) return copy.statusUnconf;
        if (pool.estimatedDaysTo90 === 0 || pool.percent >= 90) return copy.reached90;
        if (pool.estimatedDaysTo90 === null) return copy.stableLong;
        if (pool.estimatedDaysTo90 > 730) return copy.moreThan24m;
        if (pool.estimatedDaysTo90 >= 60) {
            const months = Math.round(pool.estimatedDaysTo90 / 30);
            return `${copy.aboutPrefix}${months} ${copy.monthsUnit}`;
        }
        return `${copy.aboutPrefix}${pool.estimatedDaysTo90} ${copy.daysUnit}`;
    };

    const getStoredDescription = (pool: StoragePoolMetric): string => {
        if (language === "en") return pool.dataStoredEn;
        if (language === "hu") return pool.dataStoredHu;
        if (language === "de") return pool.dataStoredDe;
        return pool.dataStoredRo;
    };

    const getPoolIcon = (id: StoragePoolMetric["id"]) => {
        switch (id) {
            case "cloudflare_r2":
                return <Cloud className="w-4 h-4 text-[#0F5C66]" />;
            case "cloudflare_d1":
                return <HardDrive className="w-4 h-4 text-[#1E3A8A]" />;
            case "neon_postgres":
                return <Database className="w-4 h-4 text-[#1F6E58]" />;
            case "db_inline_media":
                return <ImageIcon className="w-4 h-4 text-[#9A3412]" />;
        }
    };

    const getBarFillClass = (pool: StoragePoolMetric) => {
        if (!pool.configured) return "bg-slate-300";
        if (pool.percent >= 90) return "bg-gradient-to-r from-red-500 to-rose-600";
        if (pool.percent >= 70) return "bg-gradient-to-r from-amber-400 to-orange-500";
        if (pool.id === "cloudflare_r2") return "bg-gradient-to-r from-[#0F5C66] to-[#14B8A6]";
        if (pool.id === "cloudflare_d1") return "bg-gradient-to-r from-[#1E3A8A] to-[#3B82F6]";
        if (pool.id === "neon_postgres") return "bg-gradient-to-r from-[#1F6E58] to-[#10B981]";
        return "bg-gradient-to-r from-[#7C3AED] to-[#A855F7]";
    };

    const getBadgeStyle = (pool: StoragePoolMetric) => {
        if (!pool.configured) return "bg-slate-100 text-slate-600 border-slate-200";
        if (pool.percent >= 90) return "bg-red-100 text-red-800 border-red-300";
        if (pool.percent >= 70) return "bg-amber-100 text-amber-800 border-amber-300";
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
    };

    const r2 = report?.pools.find((p) => p.id === "cloudflare_r2");
    const d1 = report?.pools.find((p) => p.id === "cloudflare_d1");
    const neon = report?.pools.find((p) => p.id === "neon_postgres");
    const isCritical = report?.overallStatus === "critical";

    return (
        <Card
            id="storage-memory"
            className="scroll-mt-32 border border-[#CBD5E1] shadow-xl p-6 bg-white dark:bg-gray-950"
        >
            {/* Header Row (Matching Trafic Site card) */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider mb-2">
                        <HardDrive className="w-3.5 h-3.5" />
                        <span>{copy.badge}</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-[#111827] tracking-tight">
                        {copy.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{copy.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <span
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${
                            isCritical
                                ? "bg-red-50 text-red-800 border-red-300 animate-pulse"
                                : "bg-emerald-50 text-emerald-800 border-emerald-200"
                        }`}
                    >
                        {isCritical ? (
                            <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                        ) : (
                            <BellRing className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        <span>
                            {isCritical ? copy.alertCritical : copy.alertActive} →{" "}
                            {report?.alertRecipient || "weekpraguer@gmail.com"}
                        </span>
                    </span>

                    <Button
                        type="button"
                        onClick={() => fetchReport(true)}
                        disabled={refreshing || loading}
                        className="bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-bold rounded-full h-9 px-4 gap-1.5"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                        <span>{copy.checkNow}</span>
                    </Button>
                </div>
            </div>

            {loading && !report ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm font-semibold text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin text-[#0F5C66]" />
                    <span>Loading storage metrics...</span>
                </div>
            ) : (
                <>
                    {/* 4 Pastel KPI Summary Cards (Option 1 — Native Traffic Match) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
                        {/* Card 1: Cloudflare R2 */}
                        <div className="rounded-2xl p-4 bg-[#EBF8F6] border border-[#B2E1DB]">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] font-black uppercase tracking-wider text-[#0F5C66]">
                                    CLOUDFLARE R2 (MEDIA)
                                </p>
                                <span
                                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                        r2 ? getBadgeStyle(r2) : "bg-white text-gray-600"
                                    }`}
                                >
                                    {r2?.configured ? `${r2.percent.toFixed(1)}%` : "—"}
                                </span>
                            </div>
                            <p className="text-xl font-black text-[#111827] mt-1.5">
                                {r2 ? `${formatBytesClient(r2.usedBytes)} / ${formatBytesClient(r2.limitBytes)}` : "—"}
                            </p>
                        </div>

                        {/* Card 2: Cloudflare D1 */}
                        <div className="rounded-2xl p-4 bg-[#EEF4FF] border border-[#C7D8FE]">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] font-black uppercase tracking-wider text-[#1E3A8A]">
                                    CLOUDFLARE D1 (NEWSLETTER)
                                </p>
                                <span
                                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                        d1 ? getBadgeStyle(d1) : "bg-white text-gray-600"
                                    }`}
                                >
                                    {d1?.configured ? `${d1.percent.toFixed(1)}%` : "—"}
                                </span>
                            </div>
                            <p className="text-xl font-black text-[#111827] mt-1.5">
                                {d1 ? `${formatBytesClient(d1.usedBytes)} / ${formatBytesClient(d1.limitBytes)}` : "—"}
                            </p>
                        </div>

                        {/* Card 3: Neon PostgreSQL */}
                        <div className="rounded-2xl p-4 bg-[#ECFDF5] border border-[#A7F3D0]">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] font-black uppercase tracking-wider text-[#1F6E58]">
                                    NEON POSTGRESQL (DB)
                                </p>
                                <span
                                    className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                        neon ? getBadgeStyle(neon) : "bg-white text-gray-600"
                                    }`}
                                >
                                    {neon?.configured ? `${neon.percent.toFixed(1)}%` : "—"}
                                </span>
                            </div>
                            <p className="text-xl font-black text-[#111827] mt-1.5">
                                {neon ? `${formatBytesClient(neon.usedBytes)} / ${formatBytesClient(neon.limitBytes)}` : "—"}
                            </p>
                        </div>

                        {/* Card 4: Alert Status */}
                        <div
                            className={`rounded-2xl p-4 border ${
                                isCritical
                                    ? "bg-red-50 border-red-200"
                                    : report?.overallStatus === "warning"
                                    ? "bg-amber-50 border-amber-200"
                                    : "bg-[#F8FAFC] border-[#E2E8F0]"
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-[10px] font-black uppercase tracking-wider text-gray-600">
                                    {copy.statusAlertsCard}
                                </p>
                                <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                        isCritical
                                            ? "bg-red-100 text-red-800 border-red-300"
                                            : report?.overallStatus === "warning"
                                            ? "bg-amber-100 text-amber-800 border-amber-300"
                                            : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                    }`}
                                >
                                    {isCritical ? (
                                        <AlertTriangle className="w-3 h-3" />
                                    ) : (
                                        <CheckCircle2 className="w-3 h-3" />
                                    )}
                                    {isCritical
                                        ? copy.statusCrit
                                        : report?.overallStatus === "warning"
                                        ? copy.statusWarn
                                        : copy.statusOk}
                                </span>
                            </div>
                            <p className="text-xl font-black text-[#111827] mt-1.5">
                                {report?.activeAlertsCount ?? 0} {copy.activeAlertsLabel}
                            </p>
                        </div>
                    </div>

                    {/* 4 Detailed Horizontal Capacity Bars (with Data Type Stored + Time Estimate to 90% Alert) */}
                    <div className="space-y-4 mb-6">
                        {(report?.pools || []).map((pool) => {
                            const barWidth = Math.min(100, Math.max(pool.usedBytes > 0 ? 1.5 : 0, pool.percent));
                            return (
                                <div
                                    key={pool.id}
                                    className={`rounded-2xl border p-4 transition-colors ${
                                        pool.percent >= 90
                                            ? "bg-red-50/60 border-red-300"
                                            : "bg-[#F8FAFC]/80 border-[#E2E8F0]"
                                    }`}
                                >
                                    {/* Top Row: Name + Metrics */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <div className="w-7 h-7 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shadow-2xs shrink-0">
                                                {getPoolIcon(pool.id)}
                                            </div>
                                            <span className="text-sm font-black text-[#111827]">
                                                {pool.name}
                                            </span>
                                            <span className="text-[11px] font-semibold text-gray-500 bg-white px-2 py-0.5 rounded-full border border-gray-200">
                                                {pool.itemCount.toLocaleString()}{" "}
                                                {copy.units[pool.itemUnit]}
                                            </span>
                                            {!pool.configured && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                                                    {copy.statusUnconf}
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2.5 text-xs font-bold">
                                            <span className="text-gray-600">
                                                {formatBytesClient(pool.usedBytes)} /{" "}
                                                {formatBytesClient(pool.limitBytes)}
                                            </span>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full border font-black ${getBadgeStyle(
                                                    pool
                                                )}`}
                                            >
                                                {pool.percent.toFixed(1)}%
                                            </span>
                                        </div>
                                    </div>

                                    {/* Data Stored Description */}
                                    <p className="text-xs text-gray-600 mb-3 leading-relaxed">
                                        <span className="font-bold text-gray-800">
                                            {copy.dataStoredLabel}
                                        </span>{" "}
                                        {getStoredDescription(pool)}
                                    </p>

                                    {/* Horizontal Progress Bar with Crisp 90% Red Dashed Marker */}
                                    <div className="relative pt-1 pb-4">
                                        <div className="relative h-3.5 w-full rounded-full bg-gray-200/90 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${getBarFillClass(
                                                    pool
                                                )}`}
                                                style={{ width: `${barWidth}%` }}
                                            />
                                        </div>
                                        {/* 90% Threshold Vertical Marker */}
                                        <div
                                            className="absolute top-0 bottom-0 flex flex-col items-end pointer-events-none"
                                            style={{ left: "90%" }}
                                        >
                                            <div className="w-[2px] h-5 border-l-2 border-dashed border-red-500 -mt-0.5" />
                                            <span className="text-[10px] font-extrabold text-red-600 whitespace-nowrap -translate-x-1/2 mt-0.5">
                                                {copy.thresholdMark}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Bottom Row: Time Estimate to 90% Alert + 30d Growth */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-gray-200/70 text-[11px]">
                                        <div
                                            className={`inline-flex items-center gap-1.5 font-bold ${
                                                pool.percent >= 90
                                                    ? "text-red-700"
                                                    : pool.estimatedDaysTo90 !== null &&
                                                      pool.estimatedDaysTo90 <= 60
                                                    ? "text-amber-700"
                                                    : "text-[#0F5C66]"
                                            }`}
                                        >
                                            <Clock className="w-3.5 h-3.5 shrink-0" />
                                            <span>{copy.estimateLabel}</span>
                                            <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 font-black">
                                                {formatEstimate(pool)}
                                            </span>
                                        </div>

                                        <span className="text-gray-500 font-semibold">
                                            {copy.growth30d}{" "}
                                            <strong className="text-gray-700">
                                                +{formatBytesClient(pool.bytesLast30d)}
                                            </strong>
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Bottom Email Alert Configuration Strip */}
                    <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-4 py-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <Mail className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                            <div className="text-xs text-amber-950 space-y-0.5">
                                <p className="font-bold">
                                    {copy.autoEmailRule}{" "}
                                    <span className="underline decoration-amber-400 font-black">
                                        {report?.alertRecipient || "weekpraguer@gmail.com"}
                                    </span>
                                </p>
                                <p className="text-[11px] text-amber-800/90 flex flex-wrap gap-x-4 gap-y-0.5">
                                    <span>
                                        {copy.lastChecked}{" "}
                                        <strong>
                                            {report?.checkedAt
                                                ? new Date(report.checkedAt).toLocaleString()
                                                : "—"}
                                        </strong>
                                    </span>
                                    <span>
                                        {copy.lastAlert}{" "}
                                        <strong>
                                            {report?.lastAlertSentAt
                                                ? new Date(report.lastAlertSentAt).toLocaleString()
                                                : copy.noAlertsYet}
                                        </strong>
                                    </span>
                                </p>
                            </div>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleSendTestAlert}
                            disabled={sendingTest}
                            className="bg-white hover:bg-amber-100 border-amber-300 text-amber-900 text-xs font-bold rounded-full h-8 px-4 gap-1.5 shrink-0"
                        >
                            {sendingTest ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Send className="w-3.5 h-3.5" />
                            )}
                            <span>{sendingTest ? copy.sendingTest : copy.sendTest}</span>
                        </Button>
                    </div>
                </>
            )}
        </Card>
    );
}
