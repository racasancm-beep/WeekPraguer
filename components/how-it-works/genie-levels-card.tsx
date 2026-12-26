"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";

interface GenieTierSpec {
    level: number;
    nameKey: string;
    cardBg: string;
    borderColor: string;
    glowColor: string;
    coinBg: string;
    coinRing: string;
    laurelColor: string;
    titleColor: string;
    iconColor: string;
    icon: "user" | "star" | "mountain" | "diamond" | "layers" | "crown";
}

const GENIE_TIERS: GenieTierSpec[] = [
    {
        level: 0,
        nameKey: "howItWorks.genieLevels.tier0",
        cardBg: "linear-gradient(145deg, #09192D 0%, #06101E 60%, #0A2542 100%)",
        borderColor: "rgba(56, 189, 248, 0.45)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.45), transparent 58%)",
        coinBg: "linear-gradient(145deg, #3B82C4 0%, #163B63 55%, #0D2645 100%)",
        coinRing: "#7DD3FC",
        laurelColor: "#7DD3FC",
        titleColor: "#7DD3FC",
        iconColor: "#E0F2FE",
        icon: "user",
    },
    {
        level: 1,
        nameKey: "howItWorks.genieLevels.tier1",
        cardBg: "linear-gradient(145deg, #2D1709 0%, #180C05 60%, #3E200C 100%)",
        borderColor: "rgba(217, 136, 72, 0.48)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(234, 145, 78, 0.42), transparent 58%)",
        coinBg: "linear-gradient(145deg, #C98249 0%, #7C441B 55%, #4A250C 100%)",
        coinRing: "#F3B67E",
        laurelColor: "#D9935B",
        titleColor: "#F2B680",
        iconColor: "#FDE3C7",
        icon: "star",
    },
    {
        level: 2,
        nameKey: "howItWorks.genieLevels.tier2",
        cardBg: "linear-gradient(145deg, #1E242E 0%, #10141B 60%, #27303D 100%)",
        borderColor: "rgba(148, 163, 184, 0.4)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(203, 213, 225, 0.28), transparent 58%)",
        coinBg: "linear-gradient(145deg, #8B97A8 0%, #434E5E 55%, #242B35 100%)",
        coinRing: "#CBD5E1",
        laurelColor: "#94A3B8",
        titleColor: "#E2E8F0",
        iconColor: "#F1F5F9",
        icon: "mountain",
    },
    {
        level: 3,
        nameKey: "howItWorks.genieLevels.tier3",
        cardBg: "linear-gradient(145deg, #1C222B 0%, #0E1218 60%, #2A3340 100%)",
        borderColor: "rgba(226, 232, 240, 0.45)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(241, 245, 249, 0.36), transparent 58%)",
        coinBg: "linear-gradient(145deg, #C7D0DC 0%, #647182 55%, #374151 100%)",
        coinRing: "#F1F5F9",
        laurelColor: "#CBD5E1",
        titleColor: "#F8FAFC",
        iconColor: "#FFFFFF",
        icon: "star",
    },
    {
        level: 4,
        nameKey: "howItWorks.genieLevels.tier4",
        cardBg: "linear-gradient(145deg, #0D1E2E 0%, #07111B 60%, #16324A 100%)",
        borderColor: "rgba(125, 211, 252, 0.38)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(186, 230, 253, 0.35), transparent 58%)",
        coinBg: "linear-gradient(145deg, #9EC3DC 0%, #41627A 55%, #1E3445 100%)",
        coinRing: "#BAE6FD",
        laurelColor: "#93C5FD",
        titleColor: "#E0F2FE",
        iconColor: "#F0F9FF",
        icon: "diamond",
    },
    {
        level: 5,
        nameKey: "howItWorks.genieLevels.tier5",
        cardBg: "linear-gradient(145deg, #0B2527 0%, #061416 60%, #133B3E 100%)",
        borderColor: "rgba(94, 234, 212, 0.4)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(153, 246, 228, 0.35), transparent 58%)",
        coinBg: "linear-gradient(145deg, #8BB5B8 0%, #375E61 55%, #1A3538 100%)",
        coinRing: "#99F6E4",
        laurelColor: "#7DD3C8",
        titleColor: "#CCFBF1",
        iconColor: "#F0FDFA",
        icon: "layers",
    },
    {
        level: 6,
        nameKey: "howItWorks.genieLevels.tier6",
        cardBg: "linear-gradient(145deg, #121E38 0%, #080E1D 60%, #1E325C 100%)",
        borderColor: "rgba(165, 180, 252, 0.45)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(199, 210, 254, 0.38), transparent 58%)",
        coinBg: "linear-gradient(145deg, #B7C4DF 0%, #4E5E7E 55%, #24304A 100%)",
        coinRing: "#E0E7FF",
        laurelColor: "#C7D2FE",
        titleColor: "#EEF2FF",
        iconColor: "#FFFFFF",
        icon: "crown",
    },
    {
        level: 7,
        nameKey: "howItWorks.genieLevels.tier7",
        cardBg: "linear-gradient(145deg, #3B2604 0%, #1B1102 58%, #543707 100%)",
        borderColor: "rgba(250, 204, 21, 0.72)",
        glowColor: "radial-gradient(circle at 88% 12%, rgba(253, 224, 71, 0.58), transparent 60%)",
        coinBg: "linear-gradient(145deg, #FDE047 0%, #CA8A04 52%, #78350F 100%)",
        coinRing: "#FEF08A",
        laurelColor: "#FACC15",
        titleColor: "#FDE047",
        iconColor: "#FEF9C3",
        icon: "crown",
    },
];

function TierIcon({ type, color }: { type: GenieTierSpec["icon"]; color: string }) {
    switch (type) {
        case "user":
            return (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill={color} aria-hidden="true">
                    <circle cx="12" cy="8" r="3.8" />
                    <path d="M5.5 19.5c0-3.3 2.9-5.8 6.5-5.8s6.5 2.5 6.5 5.8v.5h-13v-.5z" />
                </svg>
            );
        case "star":
            return (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill={color} aria-hidden="true">
                    <path d="M12 2.7l2.85 5.78 6.38.93-4.62 4.5 1.09 6.35L12 17.26l-5.7 3 1.09-6.35-4.62-4.5 6.38-.93L12 2.7z" />
                </svg>
            );
        case "mountain":
            return (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill={color} aria-hidden="true">
                    <path d="M2.5 18.5L9.2 7.2l3.8 6.2 2.2-3.4 6.3 8.5H2.5z" />
                </svg>
            );
        case "diamond":
            return (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke={color} strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="6,4.5 18,4.5 21.5,9.5 12,20 2.5,9.5" fill={color} fillOpacity="0.28" />
                    <path d="M2.5 9.5h19M8.5 4.5L7 9.5 12 20l5-10.5-1.5-5" />
                </svg>
            );
        case "layers":
            return (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="12,3.5 20.5,8 12,12.5 3.5,8" fill={color} fillOpacity="0.35" />
                    <path d="M3.5 12.2L12 16.7l8.5-4.5" />
                    <path d="M3.5 16.3L12 20.8l8.5-4.5" />
                </svg>
            );
        case "crown":
            return (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill={color} aria-hidden="true">
                    <path d="M3.5 17.5L5.2 7.8l4.4 4.2L12 6l2.4 6 4.4-4.2 1.7 9.7H3.5zm1 2h15v1.8h-15v-1.8z" />
                </svg>
            );
    }
}

function LaurelWreath({ color }: { color: string }) {
    return (
        <svg viewBox="0 0 88 52" className="w-[74px] h-[44px] pointer-events-none" fill="none" aria-hidden="true">
            {/* Left sprig */}
            <path d="M22 44C12 37 9 24 14 11" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="11.5" cy="18" rx="3.4" ry="1.8" transform="rotate(-38 11.5 18)" fill={color} opacity="0.9" />
            <ellipse cx="10.2" cy="25" rx="3.6" ry="1.8" transform="rotate(-18 10.2 25)" fill={color} opacity="0.9" />
            <ellipse cx="11.5" cy="32" rx="3.6" ry="1.8" transform="rotate(8 11.5 32)" fill={color} opacity="0.9" />
            <ellipse cx="15.5" cy="38.5" rx="3.4" ry="1.8" transform="rotate(30 15.5 38.5)" fill={color} opacity="0.9" />
            <ellipse cx="16.5" cy="13.5" rx="3" ry="1.6" transform="rotate(-55 16.5 13.5)" fill={color} opacity="0.85" />
            {/* Right sprig */}
            <path d="M66 44C76 37 79 24 74 11" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
            <ellipse cx="76.5" cy="18" rx="3.4" ry="1.8" transform="rotate(38 76.5 18)" fill={color} opacity="0.9" />
            <ellipse cx="77.8" cy="25" rx="3.6" ry="1.8" transform="rotate(18 77.8 25)" fill={color} opacity="0.9" />
            <ellipse cx="76.5" cy="32" rx="3.6" ry="1.8" transform="rotate(-8 76.5 32)" fill={color} opacity="0.9" />
            <ellipse cx="72.5" cy="38.5" rx="3.4" ry="1.8" transform="rotate(-30 72.5 38.5)" fill={color} opacity="0.9" />
            <ellipse cx="71.5" cy="13.5" rx="3" ry="1.6" transform="rotate(55 71.5 13.5)" fill={color} opacity="0.85" />
        </svg>
    );
}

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
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5">
                    <img
                        src="/genie-gold.png?v=7lvl"
                        alt="MyGenie Level"
                        className="w-20 h-20 sm:w-24 sm:h-24 object-contain shrink-0"
                    />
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

                {/* 8 Metallic Genie Level Badges Strip (Nivel 0 -> Nivel 7) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                    {GENIE_TIERS.map((tier) => (
                        <div
                            key={tier.level}
                            className="relative rounded-xl px-2 py-2.5 flex flex-col items-center justify-center text-center overflow-hidden shadow-xs transition-transform duration-200 hover:-translate-y-0.5"
                            style={{
                                background: tier.cardBg,
                                border: `1px solid ${tier.borderColor}`,
                            }}
                        >
                            {/* Top-right luminous metallic corner sheen */}
                            <div
                                className="absolute inset-0 pointer-events-none"
                                style={{ background: tier.glowColor }}
                            />
                            {/* Medallion + Laurel Wreath */}
                            <div className="relative flex items-center justify-center w-full h-11">
                                <LaurelWreath color={tier.laurelColor} />
                                <div
                                    className="absolute w-9 h-9 rounded-full flex items-center justify-center shadow-md"
                                    style={{
                                        background: tier.coinBg,
                                        border: `1.5px solid ${tier.coinRing}`,
                                        boxShadow: `0 0 10px ${tier.borderColor}`,
                                    }}
                                >
                                    <TierIcon type={tier.icon} color={tier.iconColor} />
                                </div>
                            </div>
                            {/* Labels */}
                            <span className="relative mt-1 text-[10px] font-semibold tracking-wide text-white/75 leading-tight">
                                {t("howItWorks.genieLevels.levelPrefix")} {tier.level}
                            </span>
                            <span
                                className="relative text-[11px] font-black leading-tight mt-0.5"
                                style={{ color: tier.titleColor }}
                            >
                                {t(tier.nameKey)}
                            </span>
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
