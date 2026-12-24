"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Store, ArrowRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";

/**
 * 30-second continuous, fluid 5-scene cinematic background montage (6s per scene, auto-looping):
 * 0-6s:   Modern coworking space with people collaborating
 * 6-12s:  Photography and video studio in use
 * 12-18s: Event venue being prepared with warm lighting
 * 18-24s: Meeting room, creative workspace and professional services
 * 24-30s: Welcoming multipurpose space, transitioning smoothly back to 0-6s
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

    // Continuous 30-second 5-scene rotation (6s per scene)
    useEffect(() => {
        const timer = setInterval(() => {
            setActiveScene((prev) => (prev + 1) % HERO_SCENES.length);
        }, 6000);
        return () => clearInterval(timer);
    }, []);

    const genieLevel = isGenieHovered
        ? Math.min(7, Math.max(1, Math.ceil(solidProgress * 7)))
        : 0;
    const levelFraction = genieLevel / 7;
    const isFinalGoldLevel = genieLevel === 7;

    return (
        <section className="relative min-h-screen min-h-[100svh] w-full flex items-center justify-center overflow-hidden bg-[#07131D] pt-28 sm:pt-32 lg:pt-36 pb-10 sm:pb-14">
            {/* Continuous Fluid 30-Second 5-Scene Background Montage (No Bottom Control Bar) */}
            <div aria-hidden="true" className="absolute inset-0 z-0 overflow-hidden">
                {HERO_SCENES.map((scene, idx) => {
                    const isActive = idx === activeScene;
                    return (
                        <div
                            key={scene.id}
                            className="absolute inset-0 will-change-[opacity]"
                            style={{
                                opacity: isActive ? 1 : 0,
                                transition: "opacity 2400ms cubic-bezier(0.4, 0, 0.2, 1)",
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
                                        ? "scale(1.07) translate3d(-0.8%, -0.4%, 0)"
                                        : "scale(1.0) translate3d(0, 0, 0)",
                                    transition: "transform 8000ms cubic-bezier(0.25, 0.1, 0.25, 1)",
                                }}
                            />
                        </div>
                    );
                })}

                {/* Rich Dark Readability Overlay */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#06121C]/82 via-[#091D2B]/58 to-[#06121C]/86" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(15,92,102,0.22)_0%,transparent_72%)]" />
            </div>

            {/* Full-Width Foreground Hero Content */}
            <div className="relative z-20 w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col items-center">
                {/* Headline Block */}
                <div className="text-center max-w-5xl mx-auto mb-8 sm:mb-11">
                    <div className="inline-flex items-center px-5 py-2 rounded-full bg-slate-900/60 border border-white/30 text-[11px] sm:text-xs font-extrabold tracking-widest uppercase text-sky-100 mb-5 backdrop-blur-md shadow-sm">
                        {t("hero.v2.badge") || "PLATFORMA CARE VALORIFICĂ SPAȚIILE DISPONIBILE"}
                    </div>

                    <h1 className="text-[28px] sm:text-5xl lg:text-[50px] xl:text-[56px] font-black tracking-tight leading-[1.12] text-white drop-shadow-md">
                        <span className="block">
                            {t("hero.v2.titleLine1") || "Spațiile nu trebuie să stea goale."}
                        </span>
                        <span className="block mt-1.5">
                            {t("hero.v2.titleLine2Prefix") || "Fiecare oră liberă poate deveni"}{" "}
                            <span className="text-[#38BDF8] sm:whitespace-nowrap">
                                {t("hero.v2.titleLine2Accent") || "o oportunitate."}
                            </span>
                        </span>
                    </h1>

                    <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-[17px] text-white/92 max-w-4xl mx-auto leading-relaxed font-medium drop-shadow-sm">
                        {t("hero.v2.subtitle") ||
                            "MyGenie conectează proprietarii de spații cu oamenii care au nevoie de ele, atunci când acestea nu sunt folosite. Birouri în weekend, săli seara sau studiouri disponibile câteva ore. Mai multă utilizare pentru proprietari, mai multă flexibilitate pentru clienți."}
                    </p>
                </div>

                {/* Two Bigger Separated Customer & Owner Journeys Connected by Original Interactive Genie */}
                <div className="relative w-full max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-0 items-center">
                    {/* LEFT CARD: Customer Journey */}
                    <div className="lg:col-span-5 relative z-10 rounded-[32px] border-2 border-white/85 hover:border-amber-300/80 bg-gradient-to-br from-[#EBF5FF]/95 via-white/92 to-[#F0F7FF]/95 backdrop-blur-md shadow-2xl overflow-hidden flex items-stretch min-h-[250px] sm:min-h-[290px] xl:min-h-[320px] transition-colors duration-300">
                        {/* Seamlessly Blended Customer Portrait */}
                        <div className="hidden sm:block relative w-[165px] xl:w-[200px] shrink-0 overflow-hidden">
                            <Image
                                src="/hero/customer-portrait.jpg"
                                alt="Client MyGenie"
                                fill
                                sizes="210px"
                                className="object-cover object-top [mask-image:linear-gradient(to_right,black_75%,transparent_100%)]"
                            />
                        </div>

                        <div className="flex-1 p-6 sm:p-7 xl:p-8 sm:pl-3 flex flex-col justify-between gap-5 min-w-0">
                            <div className="space-y-3">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-full bg-[#0B5596] text-white flex items-center justify-center shadow-md shrink-0">
                                        <Search className="w-5 h-5" />
                                    </div>
                                    <h2 className="text-lg sm:text-xl xl:text-[22px] font-black tracking-tight text-[#0F172A] leading-tight uppercase">
                                        {t("hero.v2.customerTitle") || "CAUȚI UN SPAȚIU?"}
                                    </h2>
                                </div>
                                <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed font-medium">
                                    {t("hero.v2.customerDesc") ||
                                        "Descoperă și rezervă spații disponibile la ora sau în ziua potrivită pentru tine."}
                                </p>
                            </div>

                            <Link
                                href="/explore?type=spaces"
                                className="w-full py-3.5 px-6 rounded-full bg-[#0B5596] hover:bg-[#084276] text-white text-sm sm:text-[15px] font-extrabold shadow-lg transition-all hover:scale-[1.02] flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                                <span>{t("hero.v2.customerCta") || "Explorează spațiile"}</span>
                                <ArrowRight className="w-4 h-4 shrink-0" />
                            </Link>
                        </div>
                    </div>

                    {/* CENTER: Original 7-Level Interactive Genie (Translucent -> Darker -> Gold) */}
                    <div className="lg:col-span-2 relative z-20 flex items-center justify-center py-2 lg:py-0 lg:-mx-10">
                        {/* Luminous Cyan & Gold Connecting Energy Ribbons */}
                        <svg
                            aria-hidden="true"
                            className="hidden lg:block pointer-events-none absolute inset-x-[-75px] top-1/2 -translate-y-1/2 w-[calc(100%+150px)] h-60 opacity-90"
                            viewBox="0 0 360 180"
                            fill="none"
                        >
                            <path
                                d="M8 108 C 95 24, 265 24, 352 94"
                                stroke="url(#heroGoldRibbon)"
                                strokeWidth={isFinalGoldLevel ? "4.2" : "3.2"}
                                strokeLinecap="round"
                            />
                            <path
                                d="M8 82 C 100 162, 260 162, 352 84"
                                stroke="url(#heroCyanRibbon)"
                                strokeWidth="3.8"
                                strokeLinecap="round"
                            />
                            <defs>
                                <linearGradient id="heroGoldRibbon" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#38BDF8" stopOpacity="0" />
                                    <stop offset="0.5" stopColor="#FCD34D" stopOpacity="0.98" />
                                    <stop offset="1" stopColor="#10B981" stopOpacity="0" />
                                </linearGradient>
                                <linearGradient id="heroCyanRibbon" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#0EA5E9" stopOpacity="0" />
                                    <stop offset="0.5" stopColor="#38BDF8" stopOpacity="0.95" />
                                    <stop offset="1" stopColor="#34D399" stopOpacity="0" />
                                </linearGradient>
                            </defs>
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
                            className="group/genie relative cursor-pointer select-none w-44 sm:w-56 lg:w-72 xl:w-80"
                        >
                            <div className="relative w-full origin-bottom rotate-[2deg] group-hover/genie:scale-[1.04] transition-transform duration-500">
                                {/* Dynamic Ambient Glow across 7 levels (turns warm Gold at Level 7) */}
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-4 inset-y-4 rounded-full blur-3xl transition-all duration-300"
                                    style={{
                                        background: isFinalGoldLevel
                                            ? "radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(15,92,102,0.32) 55%, transparent 100%)"
                                            : "radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(15,92,102,0.22) 60%, transparent 100%)",
                                        opacity: 0.55 + levelFraction * 0.45,
                                    }}
                                />

                                {/* Base Layer: Original Translucent Ethereal Genie */}
                                <img
                                    src="/genie-translucent.png?v=7lvl"
                                    alt="MyGenie Mascot"
                                    className="relative w-full h-auto object-contain transition-all duration-200"
                                    style={{
                                        opacity: isGenieHovered ? Math.max(0.15, 0.9 - levelFraction * 0.75) : 0.9,
                                        filter: `contrast(1.08) drop-shadow(0 12px 26px rgba(14, 165, 233, ${0.32 + levelFraction * 0.3}))`,
                                    }}
                                />

                                {/* Levels 1..6 Darkening Layer */}
                                <img
                                    src="/genie-solid.png?v=7lvl"
                                    alt="Awakened Genie"
                                    className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-all duration-150"
                                    style={{
                                        opacity: isFinalGoldLevel ? 0 : Math.max(0.35, levelFraction),
                                        filter: `brightness(${1.12 - levelFraction * 0.38}) contrast(${1.05 + levelFraction * 0.25}) drop-shadow(0 12px 26px rgba(17, 24, 39, ${0.24 + levelFraction * 0.55}))`,
                                    }}
                                />

                                {/* Level 7 Radiant Gold Layer */}
                                <img
                                    src="/genie-gold.png?v=7lvl"
                                    alt="Golden Level 7 Genie"
                                    className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-opacity duration-200"
                                    style={{
                                        opacity: isFinalGoldLevel ? 1 : 0,
                                        filter: "contrast(1.12) drop-shadow(0 14px 32px rgba(217, 119, 6, 0.58))",
                                    }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* RIGHT CARD: Owner Journey */}
                    <div className="lg:col-span-5 relative z-10 rounded-[32px] border-2 border-white/85 hover:border-amber-300/80 bg-gradient-to-br from-[#ECFDF5]/95 via-white/92 to-[#E8F8F0]/95 backdrop-blur-md shadow-2xl overflow-hidden flex items-stretch min-h-[250px] sm:min-h-[290px] xl:min-h-[320px] transition-colors duration-300">
                        <div className="flex-1 p-6 sm:p-7 xl:p-8 sm:pr-3 flex flex-col justify-between gap-5 min-w-0">
                            <div className="space-y-3">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-full bg-[#0D7A43] text-white flex items-center justify-center shadow-md shrink-0">
                                        <Store className="w-5 h-5" />
                                    </div>
                                    <h2 className="text-lg sm:text-xl xl:text-[22px] font-black tracking-tight text-[#0F172A] leading-tight uppercase">
                                        {t("hero.v2.ownerTitle") || "AI UN SPAȚIU NEFOLOSIT TEMPORAR?"}
                                    </h2>
                                </div>
                                <p className="text-sm sm:text-[15px] text-[#334155] leading-relaxed font-medium">
                                    {t("hero.v2.ownerDesc") ||
                                        "Publică perioadele în care spațiul este liber, atrage clienți și generează venituri suplimentare."}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={onListSpaceClick}
                                className="w-full py-3.5 px-6 rounded-full bg-[#0D7A43] hover:bg-[#096034] text-white text-sm sm:text-[15px] font-extrabold shadow-lg transition-all hover:scale-[1.02] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                            >
                                <span>{t("hero.v2.ownerCta") || "Publică spațiul"}</span>
                                <ArrowRight className="w-4 h-4 shrink-0" />
                            </button>
                        </div>

                        {/* Seamlessly Blended Owner Portrait */}
                        <div className="hidden sm:block relative w-[158px] xl:w-[190px] shrink-0 overflow-hidden">
                            <Image
                                src="/hero/owner-portrait.jpg"
                                alt="Proprietar MyGenie"
                                fill
                                sizes="200px"
                                className="object-cover object-top [mask-image:linear-gradient(to_left,black_75%,transparent_100%)]"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
