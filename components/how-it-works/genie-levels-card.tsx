"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";

interface GenieTierSpec {
    level: number;
    nameKey: string;
    imageSrc: string;
    bottomBg: string;
    borderColor: string;
    titleColor: string;
}

const GENIE_TIERS: GenieTierSpec[] = [
    {
        level: 0,
        nameKey: "howItWorks.genieLevels.tier0",
        imageSrc: "/badges/genie-level-0.png",
        bottomBg: "#081824",
        borderColor: "rgba(56, 189, 248, 0.45)",
        titleColor: "#7DD3FC",
    },
    {
        level: 1,
        nameKey: "howItWorks.genieLevels.tier1",
        imageSrc: "/badges/genie-level-1.png",
        bottomBg: "#1A110D",
        borderColor: "rgba(217, 136, 72, 0.48)",
        titleColor: "#F2B680",
    },
    {
        level: 2,
        nameKey: "howItWorks.genieLevels.tier2",
        imageSrc: "/badges/genie-level-2.png",
        bottomBg: "#0E1318",
        borderColor: "rgba(148, 163, 184, 0.4)",
        titleColor: "#E2E8F0",
    },
    {
        level: 3,
        nameKey: "howItWorks.genieLevels.tier3",
        imageSrc: "/badges/genie-level-3.png",
        bottomBg: "#0E141A",
        borderColor: "rgba(226, 232, 240, 0.45)",
        titleColor: "#F8FAFC",
    },
    {
        level: 4,
        nameKey: "howItWorks.genieLevels.tier4",
        imageSrc: "/badges/genie-level-4.png",
        bottomBg: "#0D232E",
        borderColor: "rgba(125, 211, 252, 0.38)",
        titleColor: "#E0F2FE",
    },
    {
        level: 5,
        nameKey: "howItWorks.genieLevels.tier5",
        imageSrc: "/badges/genie-level-5.png",
        bottomBg: "#0B1C1E",
        borderColor: "rgba(94, 234, 212, 0.4)",
        titleColor: "#CCFBF1",
    },
    {
        level: 6,
        nameKey: "howItWorks.genieLevels.tier6",
        imageSrc: "/badges/genie-level-6.png",
        bottomBg: "#111F30",
        borderColor: "rgba(165, 180, 252, 0.45)",
        titleColor: "#EEF2FF",
    },
    {
        level: 7,
        nameKey: "howItWorks.genieLevels.tier7",
        imageSrc: "/badges/genie-level-7.png",
        bottomBg: "#291C09",
        borderColor: "rgba(250, 204, 21, 0.72)",
        titleColor: "#FDE047",
    },
];

export function GenieLevelsCard() {
    const { t } = useLanguage();
    const [expanded, setExpanded] = useState(false);

    const advanceSteps = [
        t("howItWorks.genieLevels.step1"),
        t("howItWorks.genieLevels.step2"),
        t("howItWorks.genieLevels.step3"),
        t("howItWorks.genieLevels.step4"),
        t("howItWorks.genieLevels.step5"),
    ];

    return (
        <div className="max-w-5xl mx-auto mt-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-sm text-left overflow-hidden">
            {/* Compact Top Section (Always Visible) */}
            <div className="p-5 sm:p-6 space-y-5">
                {/* Header Row: Existing Genie Mascot + Intro Text */}
                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                    <div className="flex items-center justify-center shrink-0 sm:self-stretch">
                        <img
                            src="/genie-gold.png?v=7lvl"
                            alt="MyGenie Level"
                            className="w-36 h-36 sm:w-44 sm:h-44 md:w-52 md:h-52 object-contain"
                        />
                    </div>
                    <div className="space-y-2 text-center sm:text-left">
                        <div>
                            <h2 className="text-lg sm:text-2xl font-black tracking-tight text-[#111827]">
                                {t("howItWorks.genieLevels.title")}
                            </h2>
                            <p className="text-xs sm:text-sm font-bold text-[var(--role-accent)]">
                                {t("howItWorks.genieLevels.subtitle")}
                            </p>
                        </div>
                        <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                            {t("howItWorks.genieLevels.intro1")}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                            {t("howItWorks.genieLevels.intro2")}
                        </p>
                        <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                            {t("howItWorks.genieLevels.intro3")}
                        </p>
                    </div>
                </div>

                {/* 8 Exact Metallic Genie Level Badges Strip (Nivel 0 -> Nivel 7) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    {GENIE_TIERS.map((tier) => (
                        <div
                            key={tier.level}
                            className="relative rounded-xl flex flex-col items-center text-center overflow-hidden shadow-xs transition-transform duration-200 hover:-translate-y-0.5"
                            style={{
                                backgroundColor: tier.bottomBg,
                                border: `1px solid ${tier.borderColor}`,
                            }}
                        >
                            {/* Exact badge artwork (medallion + laurel wreath + metallic corner sheen) */}
                            <div className="relative w-full overflow-hidden">
                                <img
                                    src={tier.imageSrc}
                                    alt={`${t("howItWorks.genieLevels.levelPrefix")} ${tier.level} - ${t(tier.nameKey)}`}
                                    className="w-full h-auto block object-cover"
                                    loading="lazy"
                                />
                                {/* Seamless bottom blend into card text area */}
                                <div
                                    className="absolute inset-x-0 bottom-0 h-3 pointer-events-none"
                                    style={{
                                        background: `linear-gradient(to bottom, transparent, ${tier.bottomBg})`,
                                    }}
                                />
                            </div>

                            {/* Localized Level Labels */}
                            <div className="px-1.5 pt-1 pb-2.5 flex flex-col items-center justify-center w-full">
                                <span className="text-[10px] font-semibold tracking-wide text-white/80 leading-tight">
                                    {t("howItWorks.genieLevels.levelPrefix")} {tier.level}
                                </span>
                                <span
                                    className="text-[11px] font-black leading-tight mt-0.5"
                                    style={{ color: tier.titleColor }}
                                >
                                    {t(tier.nameKey)}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Toggle Button */}
                <div className="flex justify-center pt-1">
                    <button
                        type="button"
                        onClick={() => setExpanded((prev) => !prev)}
                        aria-expanded={expanded}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold border border-[var(--role-accent)] text-[var(--role-accent)] bg-white hover:bg-[var(--role-accent)] hover:text-white transition-colors shadow-xs cursor-pointer"
                    >
                        <span>
                            {expanded
                                ? t("howItWorks.genieLevels.toggleCollapse")
                                : t("howItWorks.genieLevels.toggleExpand")}
                        </span>
                        {expanded ? (
                            <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                            <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                    </button>
                </div>
            </div>

            {/* Expandable Full Guide Panel */}
            {expanded && (
                <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]/80 p-5 sm:p-6 space-y-5">
                    <div className="grid lg:grid-cols-2 gap-5">
                        {/* Left Column: ✨ Cum avansezi? */}
                        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3.5 shadow-xs">
                            <h3 className="text-base sm:text-lg font-black text-[#111827] flex items-center gap-2">
                                <span aria-hidden="true">✨</span>
                                <span>{t("howItWorks.genieLevels.advanceTitle")}</span>
                            </h3>
                            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                                {t("howItWorks.genieLevels.advanceIntro")}
                            </p>
                            <p className="text-xs sm:text-sm font-bold text-[#111827]">
                                {t("howItWorks.genieLevels.advanceListTitle")}
                            </p>
                            <ol className="space-y-2.5">
                                {advanceSteps.map((stepText, idx) => (
                                    <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                                        <span className="w-5 h-5 rounded-full bg-[var(--role-accent)] text-white text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                            {idx + 1}
                                        </span>
                                        <span>{stepText}</span>
                                    </li>
                                ))}
                            </ol>
                        </div>

                        {/* Right Column: 🏆 Cum ajungi la Nivelul 7, Genie de Aur? */}
                        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 space-y-3.5 shadow-xs flex flex-col">
                            <h3 className="text-base sm:text-lg font-black text-[#111827] flex items-center gap-2">
                                <span aria-hidden="true">🏆</span>
                                <span>{t("howItWorks.genieLevels.level7Title")}</span>
                            </h3>
                            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                                {t("howItWorks.genieLevels.level7Intro")}
                            </p>

                            {/* 🏢 Pentru proprietarii de spații */}
                            <div className="rounded-xl bg-[#F0FDFA] border border-[#CCFBF1] p-4 space-y-2">
                                <h4 className="text-xs sm:text-sm font-black text-[#0F5C64] flex items-center gap-1.5">
                                    <span aria-hidden="true">🏢</span>
                                    <span>{t("howItWorks.genieLevels.ownersTitle")}</span>
                                </h4>
                                <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                                    {t("howItWorks.genieLevels.ownersP1")}
                                </p>
                                <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                                    {t("howItWorks.genieLevels.ownersP2")}
                                </p>
                                <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                                    {t("howItWorks.genieLevels.ownersP3")}
                                </p>
                            </div>

                            {/* 👤 Pentru clienți */}
                            <div className="rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] p-4 space-y-2">
                                <h4 className="text-xs sm:text-sm font-black text-[#1D4ED8] flex items-center gap-1.5">
                                    <span aria-hidden="true">👤</span>
                                    <span>{t("howItWorks.genieLevels.clientsTitle")}</span>
                                </h4>
                                <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                                    {t("howItWorks.genieLevels.clientsP1")}
                                </p>
                                <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                                    {t("howItWorks.genieLevels.clientsP2")}
                                </p>
                                <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
                                    {t("howItWorks.genieLevels.clientsP3")}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Gold Closing Strip */}
                    <div className="rounded-2xl bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7]/85 to-[#FFFBEB] border border-[#FDE68A] px-5 py-4 text-center space-y-1.5">
                        <p className="text-sm sm:text-base font-black text-[#92400E] flex items-center justify-center gap-1.5 flex-wrap">
                            <span aria-hidden="true">🌟</span>
                            <span>{t("howItWorks.genieLevels.closingTitle")}</span>
                        </p>
                        <p className="text-xs sm:text-sm text-[#78350F] leading-relaxed max-w-2xl mx-auto">
                            {t("howItWorks.genieLevels.closingBody")}
                        </p>
                        <p className="text-xs sm:text-sm font-black text-[#B45309] pt-0.5 tracking-wide">
                            {t("howItWorks.genieLevels.closingMotto")}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
