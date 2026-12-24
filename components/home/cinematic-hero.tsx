"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Store, ArrowRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";

/**
 * 15-second continuous 5-scene cinematic background montage (3s per scene, auto-looping):
 * 0-3s: Modern coworking space with people collaborating
 * 3-6s: Photography and video studio in use
 * 6-9s: Event venue being prepared with warm lighting
 * 9-12s: Meeting room, creative workspace and professional services
 * 12-15s: Welcoming multipurpose space, transitioning smoothly back to 0-3s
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

    useEffect(() => {
        const timer = setInterval(() => {
            setActiveScene((prev) => (prev + 1) % HERO_SCENES.length);
        }, 3000);
        return () => clearInterval(timer);
    }, []);

    return (
        <section className="relative min-h-screen min-h-[100svh] w-full flex items-center justify-center overflow-hidden bg-[#081622] pt-28 sm:pt-32 lg:pt-36 pb-10 sm:pb-14">
            {/* Continuous Auto-Looping 15s Cinematic 5-Scene Background Montage */}
            <div aria-hidden="true" className="absolute inset-0 z-0 overflow-hidden">
                {HERO_SCENES.map((scene, idx) => {
                    const isActive = idx === activeScene;
                    return (
                        <div
                            key={scene.id}
                            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                                isActive ? "opacity-100" : "opacity-0"
                            }`}
                        >
                            <Image
                                src={scene.src}
                                alt={scene.alt}
                                fill
                                priority={idx === 0}
                                sizes="100vw"
                                className={`object-cover object-center transition-transform duration-[4500ms] ease-out ${
                                    isActive ? "scale-105" : "scale-100"
                                }`}
                            />
                        </div>
                    );
                })}

                {/* Balanced Dark Readability Overlay */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#071521]/80 via-[#0A202E]/58 to-[#071521]/82" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(15,92,102,0.22)_0%,transparent_72%)]" />
            </div>

            {/* Foreground Hero Content (Permanently Visible) */}
            <div className="relative z-20 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center">
                {/* Headline Block */}
                <div className="text-center max-w-5xl mx-auto mb-7 sm:mb-10">
                    <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-slate-900/55 border border-white/30 text-[10px] sm:text-xs font-extrabold tracking-widest uppercase text-sky-100 mb-4 backdrop-blur-md shadow-sm">
                        {t("hero.v2.badge") || "PLATFORMA CARE VALORIFICĂ SPAȚIILE DISPONIBILE"}
                    </div>

                    <h1 className="text-[26px] sm:text-4xl lg:text-[42px] xl:text-[46px] font-black tracking-tight leading-[1.15] text-white drop-shadow-md">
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

                    <p className="mt-4 text-xs sm:text-sm lg:text-[15.5px] text-white/90 max-w-3xl mx-auto leading-relaxed font-medium drop-shadow-sm">
                        {t("hero.v2.subtitle") ||
                            "MyGenie conectează proprietarii de spații cu oamenii care au nevoie de ele, atunci când acestea nu sunt folosite. Birouri în weekend, săli seara sau studiouri disponibile câteva ore. Mai multă utilizare pentru proprietari, mai multă flexibilitate pentru clienți."}
                    </p>
                </div>

                {/* Two Separated Customer & Owner Journeys Connected by Existing Ethereal Genie */}
                <div className="relative w-full max-w-[1220px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-0 items-center">
                    {/* LEFT CARD: Customer Journey */}
                    <div className="lg:col-span-5 relative z-10 rounded-[28px] border-2 border-white/85 bg-gradient-to-br from-[#EBF5FF]/95 via-white/92 to-[#F0F7FF]/95 backdrop-blur-md shadow-2xl overflow-hidden flex items-stretch min-h-[220px] sm:min-h-[250px]">
                        {/* Seamlessly Blended Customer Portrait (Desktop & Tablet) */}
                        <div className="hidden sm:block relative w-[142px] xl:w-[162px] shrink-0 overflow-hidden">
                            <Image
                                src="/hero/customer-portrait.jpg"
                                alt="Client MyGenie"
                                fill
                                sizes="170px"
                                className="object-cover object-top [mask-image:linear-gradient(to_right,black_74%,transparent_100%)]"
                            />
                        </div>

                        <div className="flex-1 p-5 sm:p-6 sm:pl-3 flex flex-col justify-between gap-4 min-w-0">
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-[#0B5596] text-white flex items-center justify-center shadow-md shrink-0">
                                        <Search className="w-5 h-5" />
                                    </div>
                                    <h2 className="text-base sm:text-lg font-black tracking-tight text-[#0F172A] leading-tight uppercase">
                                        {t("hero.v2.customerTitle") || "CAUȚI UN SPAȚIU?"}
                                    </h2>
                                </div>
                                <p className="text-xs sm:text-[13.5px] text-[#334155] leading-relaxed font-medium">
                                    {t("hero.v2.customerDesc") ||
                                        "Descoperă și rezervă spații disponibile la ora sau în ziua potrivită pentru tine."}
                                </p>
                            </div>

                            <Link
                                href="/explore?type=spaces"
                                className="w-full py-2.5 sm:py-3 px-5 rounded-full bg-[#0B5596] hover:bg-[#084276] text-white text-xs sm:text-sm font-extrabold shadow-lg transition-all hover:scale-[1.02] flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                                <span>{t("hero.v2.customerCta") || "Explorează spațiile"}</span>
                                <ArrowRight className="w-4 h-4 shrink-0" />
                            </Link>
                        </div>
                    </div>

                    {/* CENTER: Existing Ethereal MyGenie Character Bridging Both Journeys */}
                    <div className="lg:col-span-2 relative z-20 flex items-center justify-center py-1 lg:py-0 lg:-mx-6 pointer-events-none select-none">
                        {/* Luminous Cyan & Gold Connecting Energy Ribbons */}
                        <svg
                            aria-hidden="true"
                            className="hidden lg:block absolute inset-x-[-70px] top-1/2 -translate-y-1/2 w-[calc(100%+140px)] h-52 opacity-90"
                            viewBox="0 0 360 180"
                            fill="none"
                        >
                            <path
                                d="M8 108 C 95 24, 265 24, 352 94"
                                stroke="url(#heroGoldRibbon)"
                                strokeWidth="3.2"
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
                                    <stop offset="0.5" stopColor="#FCD34D" stopOpacity="0.95" />
                                    <stop offset="1" stopColor="#10B981" stopOpacity="0" />
                                </linearGradient>
                                <linearGradient id="heroCyanRibbon" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
                                    <stop stopColor="#0EA5E9" stopOpacity="0" />
                                    <stop offset="0.5" stopColor="#38BDF8" stopOpacity="0.95" />
                                    <stop offset="1" stopColor="#34D399" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                        </svg>

                        <div className="w-36 h-36 sm:w-48 sm:h-48 rounded-full bg-sky-400/25 blur-3xl absolute" />
                        <Image
                            src="/genie-translucent.png"
                            alt="MyGenie"
                            width={240}
                            height={290}
                            priority
                            className="relative w-32 sm:w-44 lg:w-56 xl:w-60 h-auto object-contain drop-shadow-[0_14px_28px_rgba(14,165,233,0.4)]"
                        />
                    </div>

                    {/* RIGHT CARD: Owner Journey */}
                    <div className="lg:col-span-5 relative z-10 rounded-[28px] border-2 border-white/85 bg-gradient-to-br from-[#ECFDF5]/95 via-white/92 to-[#E8F8F0]/95 backdrop-blur-md shadow-2xl overflow-hidden flex items-stretch min-h-[220px] sm:min-h-[250px]">
                        <div className="flex-1 p-5 sm:p-6 sm:pr-3 flex flex-col justify-between gap-4 min-w-0">
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-[#0D7A43] text-white flex items-center justify-center shadow-md shrink-0">
                                        <Store className="w-5 h-5" />
                                    </div>
                                    <h2 className="text-base sm:text-lg font-black tracking-tight text-[#0F172A] leading-tight uppercase">
                                        {t("hero.v2.ownerTitle") || "AI UN SPAȚIU NEFOLOSIT TEMPORAR?"}
                                    </h2>
                                </div>
                                <p className="text-xs sm:text-[13.5px] text-[#334155] leading-relaxed font-medium">
                                    {t("hero.v2.ownerDesc") ||
                                        "Publică perioadele în care spațiul este liber, atrage clienți și generează venituri suplimentare."}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={onListSpaceClick}
                                className="w-full py-2.5 sm:py-3 px-5 rounded-full bg-[#0D7A43] hover:bg-[#096034] text-white text-xs sm:text-sm font-extrabold shadow-lg transition-all hover:scale-[1.02] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                            >
                                <span>{t("hero.v2.ownerCta") || "Publică spațiul"}</span>
                                <ArrowRight className="w-4 h-4 shrink-0" />
                            </button>
                        </div>

                        {/* Seamlessly Blended Owner Portrait (Desktop & Tablet) */}
                        <div className="hidden sm:block relative w-[136px] xl:w-[152px] shrink-0 overflow-hidden">
                            <Image
                                src="/hero/owner-portrait.jpg"
                                alt="Proprietar MyGenie"
                                fill
                                sizes="160px"
                                className="object-cover object-top [mask-image:linear-gradient(to_left,black_74%,transparent_100%)]"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
