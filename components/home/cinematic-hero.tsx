"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Store, ArrowRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";

/**
 * 45-second continuous, fluid 5-scene cinematic background montage (9s per scene, auto-looping):
 * 0-9s:   Modern coworking space with people collaborating
 * 9-18s:  Photography and video studio in use
 * 18-27s: Event venue being prepared with warm lighting
 * 27-36s: Meeting room, creative workspace and professional services
 * 36-45s: Welcoming multipurpose space, transitioning smoothly back to 0-9s
 */
const HERO_SCENES = [
    {
        id: "coworking",
        src: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1920&q=85",
        alt: "Modern coworking space with people collaborating",
    },
    {
        id: "studio",
        src: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1920&q=85",
        alt: "Photography and video studio in use",
    },
    {
        id: "event",
        src: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1920&q=85",
        alt: "Event venue prepared with warm lighting",
    },
    {
        id: "meeting",
        src: "https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1920&q=85",
        alt: "Meeting room and creative workspace",
    },
    {
        id: "multipurpose",
        src: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1920&q=85",
        alt: "Welcoming multipurpose space",
    },
];

interface CinematicHeroProps {
    onListSpaceClick: () => void;
}

export function CinematicHero({ onListSpaceClick }: CinematicHeroProps) {
    const { t } = useLanguage();
    const [activeScene, setActiveScene] = useState(0);

    // Original 7-level interactive Genie solidification state (translucent -> darker -> gold)
    const [isGenieHovered, setIsGenieHovered] = useState(false);
    const [solidProgress, setSolidProgress] = useState(0);
    const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const stopGenieTimers = useCallback(() => {
        if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
        }
    }, []);

    const startGenieAnimation = useCallback(() => {
        stopGenieTimers();
        setIsGenieHovered(true);
        const startTime = Date.now();
        const totalDurationMs = 2500;

        progressIntervalRef.current = setInterval(() => {
            const elapsed = Date.now() - startTime;
            const nextProgress = Math.min(1, elapsed / totalDurationMs);
            setSolidProgress(nextProgress);
            if (nextProgress >= 1 && progressIntervalRef.current) {
                clearInterval(progressIntervalRef.current);
                progressIntervalRef.current = null;
            }
        }, 40);
    }, [stopGenieTimers]);

    const handleGenieMouseLeave = useCallback(() => {
        stopGenieTimers();
        setIsGenieHovered(false);
        setSolidProgress(0);
    }, [stopGenieTimers]);

    const handleGenieClick = useCallback(() => {
        if (isGenieHovered && solidProgress > 0.15) {
            handleGenieMouseLeave();
        } else {
            startGenieAnimation();
        }
    }, [isGenieHovered, solidProgress, handleGenieMouseLeave, startGenieAnimation]);

    useEffect(() => {
        return () => stopGenieTimers();
    }, [stopGenieTimers]);

    // Continuous 45-second 5-scene rotation (9s per scene for calm, easy visual perception)
    useEffect(() => {
        const timer = setInterval(() => {
            setActiveScene((prev) => (prev + 1) % HERO_SCENES.length);
        }, 9000);
        return () => clearInterval(timer);
    }, []);

    const genieLevel = isGenieHovered
        ? Math.min(7, Math.max(1, Math.ceil(solidProgress * 7)))
        : 0;
    const levelFraction = genieLevel / 7;
    const isFinalGoldLevel = genieLevel === 7;

    return (
        <section className="relative min-h-screen min-h-[100svh] w-full flex flex-col overflow-hidden bg-[#07131D] pt-24 sm:pt-28 lg:pt-[108px] pb-8 sm:pb-10 lg:pb-10">
            {/* Continuous Fluid 45-Second 5-Scene Background Montage (No Bottom Control Bar) */}
            <div aria-hidden="true" className="absolute inset-0 z-0 overflow-hidden">
                {HERO_SCENES.map((scene, idx) => {
                    const isActive = idx === activeScene;
                    return (
                        <div
                            key={scene.id}
                            className="absolute inset-0 will-change-[opacity]"
                            style={{
                                opacity: isActive ? 1 : 0,
                                transition: "opacity 3200ms cubic-bezier(0.4, 0, 0.2, 1)",
                            }}
                        >
                            <Image
                                src={scene.src}
                                alt={scene.alt}
                                fill
                                priority={idx === 0}
                                sizes="100vw"
                                className="object-cover object-center will-change-transform"
                                style={{
                                    transform: isActive
                                        ? "scale(1.06) translate3d(-0.6%, -0.3%, 0)"
                                        : "scale(1.0) translate3d(0, 0, 0)",
                                    transition: "transform 12000ms cubic-bezier(0.25, 0.1, 0.25, 1)",
                                }}
                            />
                        </div>
                    );
                })}

                {/* Rich Dark Readability Overlay */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#06121C]/82 via-[#091D2B]/62 to-[#06121C]/86" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(15,92,102,0.22)_0%,transparent_72%)]" />
            </div>

            {/* Full-Width Foreground Hero Content (Balanced Equal Vertical Rhythm on Desktop) */}
            <div className="relative z-20 flex-1 w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col items-center justify-evenly gap-6 lg:gap-0">
                {/* 1. Small Heading Pill — Vertically Centered Between Top Bar and Main Headline */}
                <div className="text-center">
                    <div className="inline-flex items-center px-6 py-2 rounded-full bg-slate-950/65 border border-white/45 text-xs sm:text-sm font-extrabold tracking-widest uppercase text-white backdrop-blur-md shadow-lg">
                        {t("hero.v2.badge") || "PLATFORMA CARE VALORIFICĂ SPAȚIILE DISPONIBILE"}
                    </div>
                </div>

                {/* 2. Main Headline & Supporting Text — Centered Halfway Between Small Heading and Genie Head */}
                <div className="text-center max-w-6xl mx-auto">
                    <h1
                        className="text-[28px] sm:text-4xl lg:text-[46px] xl:text-[52px] font-black tracking-tight leading-[1.13] text-white"
                        style={{ textShadow: "0 4px 20px rgba(0, 0, 0, 0.55)" }}
                    >
                        <span className="block">
                            {t("hero.v2.titleLine1") || "Spațiile nu trebuie să stea goale."}
                        </span>
                        <span className="block mt-1">
                            {t("hero.v2.titleLine2Prefix") || "Fiecare oră liberă poate deveni"}{" "}
                            <span className="text-[#38BDF8] sm:whitespace-nowrap">
                                {t("hero.v2.titleLine2Accent") || "o oportunitate."}
                            </span>
                        </span>
                    </h1>

                    <p
                        className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-[17px] text-white max-w-4xl mx-auto leading-relaxed font-medium"
                        style={{ textShadow: "0 2px 14px rgba(0, 0, 0, 0.72)" }}
                    >
                        {t("hero.v2.subtitle") ||
                            "MyGenie conectează proprietarii de spații cu oamenii care au nevoie de ele, atunci când acestea nu sunt folosite. Birouri în weekend, săli seara sau studiouri disponibile câteva ore. Mai multă utilizare pentru proprietari, mai multă flexibilitate pentru clienți."}
                    </p>
                </div>

                {/* Wider Distance Between Cards + Bigger Original Interactive Genie + Exact Gold & Electric-Cyan Light Ribbons */}
                <div className="relative w-full max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_370px_minmax(0,1fr)] gap-6 lg:gap-4 items-center">
                    {/* LEFT CARD: Customer Journey (Option 2 — Dark Obsidian Glass + Crisp White Text) */}
                    <div
                        style={{ backgroundColor: "rgba(9, 20, 32, 0.88)" }}
                        className="relative z-10 rounded-2xl sm:rounded-[32px] border sm:border-2 border-white/30 hover:border-amber-300/80 backdrop-blur-md shadow-xl sm:shadow-2xl overflow-hidden flex items-stretch sm:min-h-[285px] xl:min-h-[310px] transition-colors duration-300 text-white"
                    >
                        {/* Seamlessly Blended Customer Portrait (Desktop & Mobile — Option 3) */}
                        <div className="relative w-[74px] sm:w-[160px] xl:w-[190px] shrink-0 overflow-hidden">
                            <Image
                                src="/hero/customer-portrait.jpg"
                                alt="Client MyGenie"
                                fill
                                sizes="(max-width: 640px) 80px, 200px"
                                className="object-cover object-top [mask-image:linear-gradient(to_right,black_65%,transparent_100%)] sm:[mask-image:linear-gradient(to_right,black_70%,transparent_100%)]"
                            />
                        </div>

                        <div className="flex-1 p-2.5 pl-1 sm:p-7 xl:p-8 sm:pl-3 flex flex-col justify-between gap-2 sm:gap-5 min-w-0">
                            <div className="space-y-1.5 sm:space-y-3">
                                <div className="flex items-center gap-1.5 sm:gap-3.5">
                                    <div className="w-6 h-6 sm:w-12 sm:h-12 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-md shrink-0">
                                        <Search className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                                    </div>
                                    <h2 className="text-xs sm:text-xl xl:text-[22px] font-black tracking-tight text-white leading-tight uppercase">
                                        {t("hero.v2.customerTitle") || "CAUȚI UN SPAȚIU?"}
                                    </h2>
                                </div>
                                <p className="text-[15px] text-slate-100 leading-snug sm:leading-relaxed font-medium">
                                    {t("hero.v2.customerDesc") ||
                                        "Spațiul potrivit, exact când ai nevoie! Explorează, alege și rezervă rapid, în funcție de programul tău."}
                                </p>
                            </div>

                            <div>
                                <Link
                                    href="/explore?type=spaces"
                                    className="inline-flex sm:flex sm:w-full py-1.5 px-4 sm:py-3.5 sm:px-6 rounded-full bg-[#0B5596] hover:bg-[#084276] border border-sky-400/40 text-white text-xs sm:text-[15px] font-extrabold shadow-md sm:shadow-lg transition-all hover:scale-[1.02] items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
                                >
                                    <span>{t("hero.v2.customerCta") || "Explorează spațiile"}</span>
                                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* CENTER: Bigger Original 7-Level Genie + Exact 2-Layer (Back + Front) Gold & Electric-Cyan Light Ribbons */}
                    <div className="relative z-20 flex items-center justify-center py-2 lg:py-0">
                        {/* BACK LIGHT RIBBON LAYER (Warm Gold Upper Halo Sweeping Behind Genie Shoulders & Toward Left Card) */}
                        <svg
                            aria-hidden="true"
                            className="hidden lg:block pointer-events-none absolute inset-x-[-110px] top-1/2 -translate-y-1/2 w-[calc(100%+220px)] h-[380px] z-10"
                            viewBox="0 0 580 380"
                            fill="none"
                        >
                            <defs>
                                <filter id="heroBackGoldBlur" x="-25%" y="-25%" width="150%" height="150%">
                                    <feGaussianBlur stdDeviation="8" result="blur" />
                                    <feMerge>
                                        <feMergeNode in="blur" />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                                <linearGradient id="heroBackGoldGrad" x1="65" y1="210" x2="465" y2="115" gradientUnits="userSpaceOnUse">
                                    <stop offset="0%" stopColor="#FDE68A" stopOpacity="0" />
                                    <stop offset="18%" stopColor="#FBBF24" stopOpacity="0.92" />
                                    <stop offset="48%" stopColor="#FFFBEB" stopOpacity="1" />
                                    <stop offset="78%" stopColor="#F59E0B" stopOpacity="0.88" />
                                    <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            {/* Outer warm-gold luminous bloom */}
                            <path
                                d="M 70 218 C 58 148, 175 104, 315 112 C 425 118, 495 154, 488 202"
                                stroke="#F59E0B"
                                strokeWidth="13"
                                strokeLinecap="round"
                                opacity="0.35"
                                filter="url(#heroBackGoldBlur)"
                            />
                            {/* Primary crisp warm-gold ribbon */}
                            <path
                                d="M 70 218 C 58 148, 175 104, 315 112 C 425 118, 495 154, 488 202"
                                stroke="url(#heroBackGoldGrad)"
                                strokeWidth={isFinalGoldLevel ? "5.5" : "4.2"}
                                strokeLinecap="round"
                                filter="url(#heroBackGoldBlur)"
                            />
                            {/* Inner warm-white highlight core */}
                            <path
                                d="M 88 206 C 80 150, 185 112, 315 118 C 415 123, 476 155, 474 196"
                                stroke="#FFFBEB"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                opacity="0.85"
                            />
                        </svg>

                        {/* Original Interactive Genie (Translucent -> Darker Solid -> Radiant Gold) */}
                        <div
                            onMouseEnter={startGenieAnimation}
                            onMouseLeave={handleGenieMouseLeave}
                            onClick={handleGenieClick}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleGenieClick();
                                }
                            }}
                            aria-label="Awaken the MyGenie Mascot"
                            title="Hover or click to awaken the Genie"
                            className="group/genie relative z-20 cursor-pointer select-none w-56 sm:w-64 lg:w-[320px] xl:w-[360px]"
                        >
                            <div className="relative w-full origin-bottom rotate-[1.5deg] group-hover/genie:scale-[1.03] transition-transform duration-500">
                                {/* Dynamic Ambient Glow across 7 levels (turns warm Gold at Level 7) */}
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-4 inset-y-4 rounded-full blur-3xl transition-all duration-300"
                                    style={{
                                        background: isFinalGoldLevel
                                            ? "radial-gradient(circle, rgba(245,158,11,0.58) 0%, rgba(14,165,233,0.30) 55%, transparent 100%)"
                                            : "radial-gradient(circle, rgba(56,189,248,0.38) 0%, rgba(251,191,36,0.18) 55%, transparent 100%)",
                                        opacity: 0.6 + levelFraction * 0.4,
                                    }}
                                />

                                {/* Base Layer: Original Translucent Ethereal Genie */}
                                <img
                                    src="/genie-translucent.png?v=7lvl"
                                    alt="MyGenie Mascot"
                                    className="relative w-full h-auto object-contain transition-all duration-200"
                                    style={{
                                        opacity: isGenieHovered ? Math.max(0.15, 0.92 - levelFraction * 0.77) : 0.92,
                                        filter: `contrast(1.08) drop-shadow(0 14px 30px rgba(14, 165, 233, ${0.35 + levelFraction * 0.3}))`,
                                    }}
                                />

                                {/* Levels 1..6 Darkening Layer */}
                                <img
                                    src="/genie-solid.png?v=7lvl"
                                    alt="Awakened Genie"
                                    className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-all duration-150"
                                    style={{
                                        opacity: isFinalGoldLevel ? 0 : Math.max(0.35, levelFraction),
                                        filter: `brightness(${1.12 - levelFraction * 0.38}) contrast(${1.05 + levelFraction * 0.25}) drop-shadow(0 14px 30px rgba(17, 24, 39, ${0.26 + levelFraction * 0.55}))`,
                                    }}
                                />

                                {/* Level 7 Radiant Gold Layer */}
                                <img
                                    src="/genie-gold.png?v=7lvl"
                                    alt="Golden Level 7 Genie"
                                    className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-opacity duration-200"
                                    style={{
                                        opacity: isFinalGoldLevel ? 1 : 0,
                                        filter: "contrast(1.12) drop-shadow(0 16px 36px rgba(217, 119, 6, 0.62))",
                                    }}
                                />
                            </div>

                            {/* Restored Original Obsidian & Champagne Gold Genie Whisper Plaque */}
                            <div
                                data-genie-speech="true"
                                className={`pointer-events-none absolute bottom-[88%] left-1/2 -translate-x-1/2 lg:left-[64%] lg:translate-x-0 z-40 w-[220px] sm:w-[260px] lg:w-[290px] xl:w-[315px] origin-bottom lg:origin-bottom-left transition-all duration-300 ${
                                    isGenieHovered
                                        ? "opacity-100 scale-100 translate-y-0"
                                        : "opacity-0 scale-95 translate-y-2"
                                }`}
                            >
                                <div className="relative rounded-2xl bg-gradient-to-br from-[#111827] to-[#1E293B] border-[1.5px] border-[#D97706] px-3.5 py-2.5 sm:px-4 sm:py-3 lg:px-5 lg:py-3.5 shadow-[0_22px_46px_-10px_rgba(17,24,39,0.55),0_0_24px_rgba(245,158,11,0.22)] text-[#F8FAFC]">
                                    <div className="hidden lg:block absolute top-1/2 -translate-y-1/2 -left-[8px] w-3.5 h-3.5 bg-[#151E2E] border-l-[1.5px] border-b-[1.5px] border-[#D97706] rotate-45" />
                                    <div className="relative z-10 flex items-center gap-1.5 mb-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] shadow-[0_0_8px_#F59E0B] shrink-0" />
                                        <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#FBBF24]">
                                            MyGenie{genieLevel > 0 ? ` · Lv. ${genieLevel}` : ""}
                                        </span>
                                    </div>
                                    <p className="relative z-10 text-[11px] sm:text-xs lg:text-[13.5px] font-bold leading-snug tracking-tight text-[#F8FAFC]">
                                        &ldquo;{t("hero.genieQuote")}&rdquo;
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* FRONT LIGHT RIBBON LAYER (Warm Gold Left Sweep + Bright Electric-Cyan Waist & Tail Spiral IN FRONT of Genie) */}
                        <svg
                            aria-hidden="true"
                            className="hidden lg:block pointer-events-none absolute inset-x-[-110px] top-1/2 -translate-y-1/2 w-[calc(100%+220px)] h-[380px] z-30"
                            viewBox="0 0 580 380"
                            fill="none"
                        >
                            <defs>
                                <filter id="heroCyanGlowWide" x="-25%" y="-25%" width="150%" height="150%">
                                    <feGaussianBlur stdDeviation="10" result="blur" />
                                    <feMerge>
                                        <feMergeNode in="blur" />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                                <filter id="heroCyanGlowTight" x="-20%" y="-20%" width="140%" height="140%">
                                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                                    <feMerge>
                                        <feMergeNode in="blur" />
                                        <feMergeNode in="SourceGraphic" />
                                    </feMerge>
                                </filter>
                                <linearGradient id="heroFrontGoldLeft" x1="72" y1="215" x2="255" y2="256" gradientUnits="userSpaceOnUse">
                                    <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.95" />
                                    <stop offset="55%" stopColor="#FEF3C7" stopOpacity="0.95" />
                                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                                </linearGradient>
                                <linearGradient id="heroFrontCyanGrad" x1="505" y1="185" x2="268" y2="355" gradientUnits="userSpaceOnUse">
                                    <stop offset="0%" stopColor="#FEF08A" stopOpacity="0" />
                                    <stop offset="12%" stopColor="#67E8F9" stopOpacity="0.98" />
                                    <stop offset="45%" stopColor="#38BDF8" stopOpacity="1" />
                                    <stop offset="78%" stopColor="#0EA5E9" stopOpacity="0.95" />
                                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                                </linearGradient>
                            </defs>

                            {/* Left warm-gold front curve bridging left card to Genie waist */}
                            <path
                                d="M 70 218 C 86 248, 154 260, 232 252"
                                stroke="url(#heroFrontGoldLeft)"
                                strokeWidth="4.5"
                                strokeLinecap="round"
                                filter="url(#heroCyanGlowTight)"
                            />

                            {/* Wide electric-cyan atmospheric bloom sweeping from right card across waist and coiling into tail */}
                            <path
                                d="M 488 202 C 482 246, 392 268, 304 282 C 254 290, 244 316, 286 334 C 318 348, 298 366, 272 372"
                                stroke="#0EA5E9"
                                strokeWidth="16"
                                strokeLinecap="round"
                                opacity="0.48"
                                filter="url(#heroCyanGlowWide)"
                            />

                            {/* Mid electric-cyan glowing energy ribbon */}
                            <path
                                d="M 488 202 C 482 246, 392 268, 304 282 C 254 290, 244 316, 286 334 C 318 348, 298 366, 272 372"
                                stroke="url(#heroFrontCyanGrad)"
                                strokeWidth="6.5"
                                strokeLinecap="round"
                                filter="url(#heroCyanGlowTight)"
                            />

                            {/* White-hot luminous inner filament core (gives photographic energy feel) */}
                            <path
                                d="M 482 208 C 470 245, 386 266, 304 282 C 258 291, 250 315, 284 332"
                                stroke="#F0F9FF"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                opacity="0.95"
                            />
                        </svg>
                    </div>

                    {/* RIGHT CARD: Owner Journey (Option 2 — Dark Obsidian Glass + Crisp White Text) */}
                    <div
                        style={{ backgroundColor: "rgba(9, 20, 32, 0.88)" }}
                        className="relative z-10 rounded-2xl sm:rounded-[32px] border sm:border-2 border-white/30 hover:border-amber-300/80 backdrop-blur-md shadow-xl sm:shadow-2xl overflow-hidden flex items-stretch sm:min-h-[285px] xl:min-h-[310px] transition-colors duration-300 text-white"
                    >
                        <div className="flex-1 p-2.5 pr-1 sm:p-7 xl:p-8 sm:pr-3 flex flex-col justify-between gap-2 sm:gap-5 min-w-0">
                            <div className="space-y-1.5 sm:space-y-3">
                                <div className="flex items-center gap-1.5 sm:gap-3.5">
                                    <div className="w-6 h-6 sm:w-12 sm:h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md shrink-0">
                                        <Store className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
                                    </div>
                                    <h2 className="text-xs sm:text-xl xl:text-[22px] font-black tracking-tight text-white leading-tight uppercase">
                                        {t("hero.v2.ownerTitle") || "AI UN SPAȚIU NEFOLOSIT TEMPORAR?"}
                                    </h2>
                                </div>
                                <p className="text-[15px] text-slate-100 leading-snug sm:leading-relaxed font-medium">
                                    {t("hero.v2.ownerDesc") ||
                                        "Publică perioadele în care spațiul este liber, atrage clienți și generează venituri suplimentare."}
                                </p>
                            </div>

                            <div>
                                <button
                                    type="button"
                                    onClick={onListSpaceClick}
                                    className="inline-flex sm:flex sm:w-full py-1.5 px-4 sm:py-3.5 sm:px-6 rounded-full bg-[#0D7A43] hover:bg-[#096034] border border-emerald-400/40 text-white text-xs sm:text-[15px] font-extrabold shadow-md sm:shadow-lg transition-all hover:scale-[1.02] items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap cursor-pointer"
                                >
                                    <span>{t("hero.v2.ownerCta") || "Publică spațiul"}</span>
                                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                </button>
                            </div>
                        </div>

                        {/* Seamlessly Blended Owner Portrait (Desktop & Mobile — Option 3) */}
                        <div className="relative w-[72px] sm:w-[154px] xl:w-[184px] shrink-0 overflow-hidden">
                            <Image
                                src="/hero/owner-portrait.jpg"
                                alt="Proprietar MyGenie"
                                fill
                                sizes="(max-width: 640px) 80px, 200px"
                                className="object-cover object-top [mask-image:linear-gradient(to_left,black_65%,transparent_100%)] sm:[mask-image:linear-gradient(to_left,black_70%,transparent_100%)]"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
