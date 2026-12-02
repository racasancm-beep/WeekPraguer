"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    Sparkles,
    ArrowRight,
    CheckCircle2,
    MapPin,
    Clock,
    Utensils,
    Laptop,
    Camera,
    Music,
    Building2,
    Dumbbell,
    Sun,
    PartyPopper,
    Heart,
    Mic,
    Projector,
    Shield,
    Palette,
    Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { useSession } from "next-auth/react";
import { ListSpaceModal } from "@/components/owner/list-space-modal";
import { PublicChatWidget } from "@/components/support/public-chat-widget";

const DEFAULT_TOP_CITIES: { name: string; count: number }[] = [
    { name: "București", count: 0 },
    { name: "Cluj-Napoca", count: 0 },
    { name: "Timișoara", count: 0 },
    { name: "Iași", count: 0 },
    { name: "Brașov", count: 0 },
];

export default function HomePage() {
    const router = useRouter();
    const { t, translateCategory } = useLanguage();
    const { data: session } = useSession();
    const [listSpaceModalOpen, setListSpaceModalOpen] = useState(false);
    const [topCities, setTopCities] = useState<{ name: string; count: number }[]>(DEFAULT_TOP_CITIES);
    const [topSpaceCategories, setTopSpaceCategories] = useState<{ id: string; rawCategory: string; count: number }[]>([]);
    const [topServiceCategories, setTopServiceCategories] = useState<{ id: string; rawCategory: string; count: number }[]>([]);
    const [categoriesLoading, setCategoriesLoading] = useState(true);

    const userRole = (session?.user as any)?.role;
    const isOwnerOrAdmin = userRole === "OWNER" || userRole === "SERVICE_OWNER" || userRole === "ADMIN";
    const handleListSpaceClick = () => {
        if (isOwnerOrAdmin) {
            router.push("/owner/dashboard/listings/create");
        } else {
            setListSpaceModalOpen(true);
        }
    };

    const handleSearch = (city: string) => {
        const cityToSearch = city.trim();
        if (cityToSearch) {
            router.push(`/explore?type=spaces&city=${encodeURIComponent(cityToSearch)}`);
        } else {
            router.push("/explore?type=spaces");
        }
    };

    // Genie interactive hover & solidification state (silent - no sound)
    const [isGenieHovered, setIsGenieHovered] = useState(false);
    const [solidProgress, setSolidProgress] = useState(0); // 0 (translucent) -> 1 (fully solid / non-translucent)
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

    const handleGenieMouseEnter = useCallback(() => {
        startGenieAnimation();
    }, [startGenieAnimation]);

    const handleGenieMouseLeave = useCallback(() => {
        stopGenieTimers();
        setIsGenieHovered(false);
        setSolidProgress(0);
    }, [stopGenieTimers]);

    useEffect(() => {
        return () => stopGenieTimers();
    }, [stopGenieTimers]);

    useEffect(() => {
        let active = true;
        fetch("/api/categories/top", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (!active || !data) return;
                if (Array.isArray(data.spaceCategories)) setTopSpaceCategories(data.spaceCategories);
                if (Array.isArray(data.serviceCategories)) setTopServiceCategories(data.serviceCategories);
                if (Array.isArray(data.topCities) && data.topCities.length > 0) {
                    setTopCities(data.topCities.slice(0, 5));
                }
            })
            .catch(() => {})
            .finally(() => {
                if (active) setCategoriesLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    const SPACE_CAT_META: Record<string, { labelKey: string; descKey: string; icon: any }> = {
        cocina: { labelKey: "cat.kitchens", descKey: "cat.kitchens.desc", icon: Utensils },
        coworking: { labelKey: "cat.coworking", descKey: "cat.coworking.desc", icon: Laptop },
        estudio: { labelKey: "cat.studios", descKey: "cat.studios.desc", icon: Camera },
        sala: { labelKey: "catOpt.sala", descKey: "cat.defaultDesc", icon: PartyPopper },
        gimnasio: { labelKey: "catOpt.gimnasio", descKey: "cat.defaultDesc", icon: Dumbbell },
        terraza: { labelKey: "catOpt.terraza", descKey: "cat.defaultDesc", icon: Sun },
        eventos: { labelKey: "catOpt.eventos", descKey: "cat.defaultDesc", icon: Music },
        yoga: { labelKey: "catOpt.yoga", descKey: "cat.defaultDesc", icon: Heart },
        fotografia: { labelKey: "catOpt.fotografia", descKey: "cat.defaultDesc", icon: Camera },
        taller: { labelKey: "catOpt.taller", descKey: "cat.defaultDesc", icon: Palette },
    };

    const SERVICE_CAT_META: Record<string, { labelKey: string; descKey: string; icon: any }> = {
        curatenie: { labelKey: "services.cleaning", descKey: "services.cleaning.desc", icon: Sparkles },
        catering: { labelKey: "services.catering", descKey: "services.catering.desc", icon: Utensils },
        echipamente: { labelKey: "services.tech", descKey: "services.tech.desc", icon: Laptop },
        fotografie: { labelKey: "srvOpt.fotografie", descKey: "services.defaultDesc", icon: Camera },
        sonorizare: { labelKey: "srvOpt.sonorizare", descKey: "services.defaultDesc", icon: Mic },
        proiectoare: { labelKey: "srvOpt.proiectoare", descKey: "services.defaultDesc", icon: Projector },
        asistenta: { labelKey: "services.tech", descKey: "services.tech.desc", icon: Laptop },
        securitate: { labelKey: "srvOpt.securitate", descKey: "services.defaultDesc", icon: Shield },
        bar: { labelKey: "srvOpt.bar", descKey: "services.defaultDesc", icon: Utensils },
        decor: { labelKey: "srvOpt.decor", descKey: "services.defaultDesc", icon: Palette },
        hostess: { labelKey: "srvOpt.hostess", descKey: "services.defaultDesc", icon: Users },
    };

    const stripNumberPrefix = (str: string) => str.replace(/^\d+\.\s*/, "");

    const POPULAR_CATEGORIES = topSpaceCategories.map((item) => {
        const meta = SPACE_CAT_META[item.id];
        const label = meta ? t(meta.labelKey) : (translateCategory(item.rawCategory) || item.rawCategory);
        const desc = meta ? t(meta.descKey) : t("cat.defaultDesc");
        return {
            id: item.id,
            label,
            desc,
            icon: meta?.icon || Building2,
            count: `${item.count} ${item.count === 1 ? t("space.unitSingular") : t("spaces.count")}`,
        };
    });

    const POPULAR_SERVICES = topServiceCategories.map((item) => {
        const meta = SERVICE_CAT_META[item.id];
        const rawLabel = meta ? t(meta.labelKey) : (translateCategory(item.rawCategory) || item.rawCategory);
        const label = stripNumberPrefix(rawLabel);
        const desc = meta ? t(meta.descKey) : t("services.defaultDesc");
        return {
            id: item.id,
            label,
            desc,
            icon: meta?.icon || Sparkles,
            count: `${item.count} ${item.count === 1 ? t("service.unitSingular") : t("services.count")}`,
        };
    });

    return (
        <div className="min-h-screen bg-[#F3F8F8] text-[#1A2020] selection:bg-[#E6F4F4]">
            {/* Hero Section */}
            <main>
                <section className="relative py-5 sm:py-14 lg:py-24 overflow-x-clip bg-gradient-to-b from-[#E6F4F4]/60 via-[#F3F8F8] to-transparent">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-8 lg:gap-16 items-center">
                        <div className="space-y-4 sm:space-y-8 relative z-20 animate-in fade-in slide-in-from-left duration-700">
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#E6F4F4] text-[#006F6F] text-[10px] sm:text-xs font-black uppercase tracking-widest border border-[#CCE4E4]">
                                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#008080]" />
                                {t("hero.badge")}
                            </div>

                            <h1 className="text-[28px] sm:text-5xl lg:text-7xl font-black tracking-tight leading-[1.12] sm:leading-[1.05] text-[#1A2020] relative z-20">
                                {t("hero.title1")} <br />
                                <span className="text-[#008080]">{t("hero.title2")}</span>
                            </h1>

                            <p className="text-[13px] sm:text-lg text-gray-600 max-w-xl leading-relaxed font-normal relative z-20">
                                {t("hero.subtitle")}
                            </p>

                            {/* Hero Top 5 Cities + CTA Box (Genie tail emerges from green button) */}
                            <div className="relative z-30 bg-white/95 backdrop-blur-md p-3.5 sm:p-5 rounded-3xl shadow-xl shadow-[#008080]/10 border border-[#D4E8E8]">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                                    <div className="flex-1 min-w-0 space-y-2 sm:space-y-2.5 sm:pr-4 sm:border-r sm:border-[#E2ECEC]">
                                        <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#006F6F]">
                                            <MapPin className="w-3.5 h-3.5 text-[#008080] shrink-0" />
                                            <span>{t("hero.topCitiesTitle")}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                            {topCities.map((city) => (
                                                <button
                                                    key={city.name}
                                                    type="button"
                                                    onClick={() => handleSearch(city.name)}
                                                    className="group inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[#F3FAFA] hover:bg-[#008080] text-[#1A2020] hover:text-white border border-[#CCE4E4] hover:border-[#008080] text-xs sm:text-[13px] font-bold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#008080]/20 cursor-pointer"
                                                >
                                                    <MapPin className="w-3 h-3 text-[#008080] group-hover:text-white transition-colors shrink-0" />
                                                    <span>{city.name}</span>
                                                    {city.count > 0 && (
                                                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white/90 text-[#006F6F] group-hover:bg-white/20 group-hover:text-white transition-colors">
                                                            {city.count}
                                                        </span>
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="relative flex flex-col items-center sm:flex-row sm:items-center shrink-0 w-full sm:w-auto">
                                        {/* Crisp Interactive Mobile Genie with tail rising seamlessly out of the green button */}
                                        <div
                                            onClick={startGenieAnimation}
                                            title="Hover or click to awaken the Genie"
                                            className="sm:hidden relative w-32 -mb-5 z-30 cursor-pointer select-none flex justify-center"
                                        >
                                            {(() => {
                                                const genieLevel = isGenieHovered
                                                    ? Math.min(7, Math.max(1, Math.ceil(solidProgress * 7)))
                                                    : 0;
                                                const levelFraction = genieLevel / 7;
                                                const isFinalGoldLevel = genieLevel === 7;
                                                return (
                                                    <>
                                                        <div
                                                            className="pointer-events-none absolute inset-2 rounded-full blur-xl transition-opacity duration-300"
                                                            style={{
                                                                background: isFinalGoldLevel
                                                                    ? "radial-gradient(circle, rgba(218,165,32,0.40) 0%, rgba(0,128,128,0.18) 58%, transparent 74%)"
                                                                    : "radial-gradient(circle, rgba(0,128,128,0.28) 0%, rgba(0,111,111,0.10) 58%, transparent 74%)",
                                                                opacity: 0.75 + levelFraction * 0.25,
                                                            }}
                                                        />
                                                        <div
                                                            className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-12 h-5 rounded-full bg-teal-100/90 blur-sm transition-opacity duration-300"
                                                            style={{ opacity: 0.8 + levelFraction * 0.2 }}
                                                        />
                                                        <img
                                                            src="/genie-solid.png?v=7lvl"
                                                            alt="MyGenie Mascot"
                                                            className="relative w-full h-auto object-contain transition-all duration-200"
                                                            style={{
                                                                opacity: isFinalGoldLevel ? 0 : 0.90,
                                                                filter: "brightness(1.06) contrast(1.12) drop-shadow(0 8px 18px rgba(0, 111, 111, 0.38))",
                                                            }}
                                                        />
                                                        <img
                                                            src="/genie-gold.png?v=7lvl"
                                                            alt="Level 7 Genie with Golden Hat and Arm Jewelry"
                                                            className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-opacity duration-200"
                                                            style={{
                                                                opacity: isFinalGoldLevel ? 1 : 0,
                                                                filter: "contrast(1.12) drop-shadow(0 10px 22px rgba(184, 134, 11, 0.50))",
                                                            }}
                                                        />
                                                    </>
                                                );
                                            })()}
                                        </div>

                                        {/* Interactive White Genie for Tablets & Desktop */}
                                        <div
                                            onMouseEnter={handleGenieMouseEnter}
                                            onMouseLeave={handleGenieMouseLeave}
                                            onClick={startGenieAnimation}
                                            title="Hover or click to awaken the Genie"
                                            className="hidden sm:block group/genie cursor-pointer select-none absolute bottom-[72%] left-1/2 -translate-x-[42%] lg:-translate-x-[32%] w-[280px] sm:w-[350px] lg:w-[420px] z-30 origin-bottom rotate-[6deg] hover:scale-105 transition-transform duration-700"
                                        >
                                            {/* Dynamic 7-level darkening and Level 7 Golden Hat & Arm Jewelry */}
                                            {(() => {
                                                const genieLevel = isGenieHovered
                                                    ? Math.min(7, Math.max(1, Math.ceil(solidProgress * 7)))
                                                    : 0;
                                                const levelFraction = genieLevel / 7;
                                                const isFinalGoldLevel = genieLevel === 7;

                                                return (
                                                    <>
                                                        {/* Dynamic ambient glow that intensifies across 7 levels (warm gold on Level 7) */}
                                                        <div
                                                            className="pointer-events-none absolute inset-x-6 inset-y-8 rounded-full blur-2xl transition-all duration-200"
                                                            style={{
                                                                background: isFinalGoldLevel
                                                                    ? "radial-gradient(circle, rgba(218,165,32,0.55) 0%, rgba(0,128,128,0.40) 55%, transparent 100%)"
                                                                    : "radial-gradient(circle, rgba(0,128,128,0.48) 0%, rgba(26,32,32,0.38) 60%, transparent 100%)",
                                                                opacity: 0.25 + levelFraction * 0.75,
                                                            }}
                                                        />

                                                        {/* Glowing smoke wisp anchor right at the green button */}
                                                        <div
                                                            className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-white blur-md transition-opacity duration-300"
                                                            style={{ opacity: 0.65 + levelFraction * 0.35 }}
                                                        />

                                                        {/* Level 0 Base Layer: White & Translucent Genie */}
                                                        <img
                                                            src="/genie-translucent.png?v=7lvl"
                                                            alt="White Translucent Genie"
                                                            className="relative w-full h-auto object-contain transition-all duration-200"
                                                            style={{
                                                                opacity: isGenieHovered ? Math.max(0.15, 1 - levelFraction * 0.85) : 0.72,
                                                                filter: `drop-shadow(0 8px 24px rgba(0, 111, 111, ${0.28 + levelFraction * 0.42}))`,
                                                            }}
                                                        />

                                                        {/* Levels 1..6 Overlay Layer: Steps through 6 progressively darker charcoal levels */}
                                                        <img
                                                            src="/genie-solid.png?v=7lvl"
                                                            alt="Darkening Awakened Genie (Levels 1-6)"
                                                            className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-all duration-150"
                                                            style={{
                                                                opacity: isFinalGoldLevel ? 0 : levelFraction,
                                                                filter: `brightness(${1.18 - levelFraction * 0.42}) contrast(${1 + levelFraction * 0.28}) drop-shadow(0 12px 32px rgba(15, 30, 30, ${levelFraction * 0.7}))`,
                                                            }}
                                                        />

                                                        {/* Level 7 Final Overlay Layer: Darkest level WITH Golden Hat & Golden Arm Jewelry */}
                                                        <img
                                                            src="/genie-gold.png?v=7lvl"
                                                            alt="Level 7 Genie with Golden Hat and Arm Jewelry"
                                                            className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-opacity duration-200"
                                                            style={{
                                                                opacity: isFinalGoldLevel ? 1 : 0,
                                                                filter: "contrast(1.12) drop-shadow(0 12px 32px rgba(184, 134, 11, 0.55))",
                                                            }}
                                                        />
                                                    </>
                                                );
                                            })()}

                                            {/* Speech text emerging directly from the genie's mouth (only the text) */}
                                            <div
                                                className={`pointer-events-none absolute top-[21%] left-[54%] z-40 w-[230px] sm:w-[270px] origin-left -rotate-[6deg] transition-all duration-300 ${
                                                    isGenieHovered
                                                        ? "opacity-100 scale-100 translate-x-0"
                                                        : "opacity-0 scale-75 -translate-x-4"
                                                }`}
                                            >
                                                <div
                                                    className="relative bg-white/95 backdrop-blur-md text-[#111A1A] px-4 py-3 rounded-2xl shadow-2xl border-2 border-[#008080] text-xs sm:text-sm font-black leading-snug tracking-tight"
                                                    style={{
                                                        boxShadow: `0 10px 30px rgba(0, 128, 128, ${0.25 + solidProgress * 0.45})`,
                                                    }}
                                                >
                                                    {/* Speech bubble tail pointing right into the genie's mouth */}
                                                    <div className="absolute top-4 -left-2.5 w-4 h-4 bg-white border-l-2 border-b-2 border-[#008080] rotate-45" />
                                                    <p className="relative z-10 text-[#006F6F]">
                                                        &ldquo;{t("hero.genieQuote")}&rdquo;
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <Button
                                            type="button"
                                            size="lg"
                                            onClick={handleListSpaceClick}
                                            className="relative z-40 w-full sm:w-auto h-12 sm:h-14 px-5 sm:px-6 rounded-2xl bg-gradient-to-r from-[#008080] to-[#006F6F] hover:from-[#006F6F] hover:to-[#005959] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#008080]/25 transition-all hover:scale-105 flex items-center justify-center gap-2 whitespace-nowrap"
                                        >
                                            <Sparkles className="w-4 h-4 shrink-0" />
                                            <span>{t("nav.listSpaceOrService") || "List a Space / Service Owner"}</span>
                                        </Button>
                                    </div>
                                </div>
                            </div>

                        <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-1 text-xs font-bold text-gray-500 uppercase tracking-wider relative z-20">
                            <span className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-[#008080]" />
                                {t("hero.verified")}
                            </span>
                            <span className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-[#008080]" />
                                {t("hero.noDeposit")}
                            </span>
                        </div>
                    </div>

                    {/* Hero Image Showcase */}
                    <div className="relative z-10 animate-in fade-in slide-in-from-right duration-700">
                        <div className="relative rounded-2xl sm:rounded-[2.5rem] overflow-hidden shadow-2xl shadow-[#008080]/10 border-4 sm:border-[8px] border-white">
                            <img
                                src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80"
                                alt="MyGenie Exclusive Space"
                                className="w-full aspect-[16/10] sm:aspect-[4/3] object-cover hover:scale-105 transition-transform duration-700"
                            />
                            <div className="absolute top-3 left-3 sm:top-4 sm:left-4 bg-white/95 backdrop-blur-md px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold text-gray-900 shadow-md border border-[#E2ECEC] flex items-center gap-1">
                                <span>⭐ 4.9/5</span>
                                <span className="text-gray-400">•</span>
                                <span>București & Cluj-Napoca</span>
                            </div>
                        </div>
                    </div>
                    </div>
                </section>

                {/* Categorii de spații (3 Categories as requested) */}
                <section className="py-20 bg-white border-y border-[#E2ECEC]">
                    <div className="max-w-7xl mx-auto px-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-4">
                            <div>
                                <h2 className="text-3xl lg:text-4xl font-black tracking-tight text-[#1A2020]">
                                    {t("cat.title")}
                                </h2>
                                <p className="text-gray-500 mt-2">
                                    {t("cat.subtitle")}
                                </p>
                            </div>
                            <Link href="/explore" className="text-sm font-bold text-[#008080] hover:text-[#006F6F] flex items-center gap-1">
                                {t("cat.viewAll")} <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>

                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {categoriesLoading ? (
                                [0, 1, 2].map((idx) => (
                                    <div key={idx} className="p-6 rounded-3xl border border-[#E2ECEC] bg-white animate-pulse space-y-4">
                                        <div className="w-14 h-14 rounded-2xl bg-[#E6F4F4]" />
                                        <div className="h-5 bg-gray-100 rounded w-2/3" />
                                        <div className="h-4 bg-gray-100 rounded w-full" />
                                    </div>
                                ))
                            ) : (
                                POPULAR_CATEGORIES.map((cat) => (
                                    <Link
                                        key={cat.id}
                                        href={`/explore?type=spaces&category=${encodeURIComponent(cat.id)}`}
                                        className="group p-6 rounded-3xl border border-[#E2ECEC] hover:border-[#008080] hover:shadow-xl hover:shadow-[#008080]/5 transition-all duration-300 bg-white"
                                    >
                                        <div className="w-14 h-14 rounded-2xl bg-[#E6F4F4] flex items-center justify-center text-[#008080] group-hover:bg-[#008080] group-hover:text-white transition-colors duration-300 mb-5">
                                            <cat.icon className="w-7 h-7" />
                                        </div>
                                        <div className="flex items-center justify-between mb-2 gap-2">
                                            <h3 className="text-xl font-bold text-gray-900 group-hover:text-[#008080] transition-colors truncate">
                                                {cat.label}
                                            </h3>
                                            <span className="text-xs font-semibold text-[#008080] bg-[#E6F4F4] px-2.5 py-0.5 rounded-full shrink-0">{cat.count}</span>
                                        </div>
                                        <p className="text-sm text-gray-500 font-normal">
                                            {cat.desc}
                                        </p>
                                    </Link>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                {/* Servicii (3 Options + Vezi toate serviciile opens /explore?type=servicii) */}
                <section className="py-20 bg-[#F3F8F8] border-b border-[#E2ECEC]">
                    <div className="max-w-7xl mx-auto px-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-4">
                            <div>
                                <h2 className="text-3xl lg:text-4xl font-black tracking-tight text-[#1A2020]">
                                    {t("services.title")}
                                </h2>
                                <p className="text-gray-500 mt-2">
                                    {t("services.subtitle")}
                                </p>
                            </div>
                            <Link href="/explore?type=servicii" className="text-sm font-bold text-[#008080] hover:text-[#006F6F] flex items-center gap-1">
                                {t("services.viewAll")} <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>

                        {/* Top Service Categories dynamically ranked by listing count */}
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {categoriesLoading ? (
                                [0, 1, 2].map((idx) => (
                                    <div key={idx} className="p-6 rounded-3xl border border-[#E2ECEC] bg-white animate-pulse space-y-4">
                                        <div className="w-14 h-14 rounded-2xl bg-[#E6F4F4]" />
                                        <div className="h-5 bg-gray-100 rounded w-2/3" />
                                        <div className="h-4 bg-gray-100 rounded w-full" />
                                    </div>
                                ))
                            ) : (
                                POPULAR_SERVICES.map((serv) => (
                                    <Link
                                        key={serv.id}
                                        href={`/explore?type=servicii&category=${encodeURIComponent(serv.id)}`}
                                        className="group p-6 rounded-3xl border border-[#E2ECEC] hover:border-[#008080] hover:shadow-xl hover:shadow-[#008080]/5 transition-all duration-300 bg-white"
                                    >
                                        <div className="w-14 h-14 rounded-2xl bg-[#E6F4F4] flex items-center justify-center text-[#008080] group-hover:bg-[#008080] group-hover:text-white transition-colors duration-300 mb-5">
                                            <serv.icon className="w-7 h-7" />
                                        </div>
                                        <div className="flex items-center justify-between mb-2 gap-2">
                                            <h3 className="text-xl font-bold text-gray-900 group-hover:text-[#008080] transition-colors truncate">
                                                {serv.label}
                                            </h3>
                                            <span className="text-xs font-semibold text-[#008080] bg-[#E6F4F4] px-2.5 py-0.5 rounded-full shrink-0">{serv.count}</span>
                                        </div>
                                        <p className="text-sm text-gray-500 font-normal">
                                            {serv.desc}
                                        </p>
                                    </Link>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                {/* Host CTA */}
                <section className="py-14 sm:py-24 bg-gradient-to-r from-[#004D4D] via-[#006F6F] to-[#008080] text-white relative overflow-hidden">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
                        <div className="space-y-5 sm:space-y-6">
                            <span className="text-xs font-black uppercase tracking-widest text-teal-200">
                                {t("host.badge")}
                            </span>
                            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
                                {t("host.title")}
                            </h2>
                            <p className="text-teal-100 text-sm sm:text-base leading-relaxed">
                                {t("host.subtitle")}
                            </p>
                            <div className="flex gap-4 pt-2">
                                <Button
                                    size="lg"
                                    onClick={() => setListSpaceModalOpen(true)}
                                    className="bg-white text-[#006F6F] hover:bg-teal-50 font-bold rounded-2xl px-6 sm:px-8 h-12 sm:h-14 shadow-lg shadow-black/10"
                                >
                                    {t("host.button")}
                                    <ArrowRight className="ml-2 w-4 h-4" />
                                </Button>
                            </div>

                            <ListSpaceModal
                                open={listSpaceModalOpen}
                                onOpenChange={setListSpaceModalOpen}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:gap-6">
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-teal-200 mb-1 sm:mb-2">{t("host.stat1.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat1.label")}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-teal-200 mb-1 sm:mb-2">{t("host.stat2.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat2.label")}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-teal-200 mb-1 sm:mb-2">{t("host.stat3.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat3.label")}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-teal-200 mb-1 sm:mb-2">{t("host.stat4.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat4.label")}</div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="bg-[#111A1A] py-12 pb-20 sm:py-16 text-white border-t border-teal-950">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-10">
                    <div className="space-y-4">
                        <Link href="/" className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-[#008080] rounded-xl flex items-center justify-center">
                                <Clock className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-black tracking-tight">My<span className="text-[#008080]">Genie</span></span>
                        </Link>
                        <p className="text-xs text-gray-400 leading-relaxed">
                            {t("footer.desc")}
                        </p>
                    </div>

                    <div className="md:justify-self-center">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-400 mb-4">{t("footer.legal")}</h4>
                        <ul className="space-y-2 text-xs text-gray-400">
                            <li><Link href="/privacy" className="hover:text-white">{t("footer.privacy")}</Link></li>
                            <li><Link href="/terms" className="hover:text-white">{t("footer.terms")}</Link></li>
                            <li><Link href="/gdpr" className="hover:text-white">{t("footer.gdpr")}</Link></li>
                        </ul>
                    </div>

                    <div className="flex flex-col items-start md:items-end">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-teal-400 mb-4">{t("footer.authorities")}</h4>
                        <div className="flex items-center gap-5 flex-wrap md:justify-end">
                            <a
                                href="https://anpc.ro/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="ANPC - Autoritatea Națională pentru Protecția Consumatorilor"
                                title="ANPC - Autoritatea Națională pentru Protecția Consumatorilor"
                                className="inline-flex items-center justify-center bg-transparent opacity-95 hover:opacity-100 transition-transform hover:scale-105"
                            >
                                <img
                                    src="/anpc-logo.png?v=dark"
                                    alt="ANPC - Te respectă"
                                    className="h-11 sm:h-12 w-auto object-contain"
                                />
                            </a>
                            <a
                                href="https://consumer-redress.ec.europa.eu/index_en"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="European Commission - Consumer Redress in the EU"
                                title="European Commission - Consumer Redress in the EU"
                                className="inline-flex items-center justify-center bg-transparent opacity-95 hover:opacity-100 transition-transform hover:scale-105"
                            >
                                <img
                                    src="/ec-logo.png?v=dark"
                                    alt="European Commission - Consumer Redress"
                                    className="h-11 sm:h-12 w-auto object-contain"
                                />
                            </a>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 mt-10 border-t border-teal-950/60 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-400">
                    <p>&copy; {new Date().getFullYear()} MyGenie. {t("footer.rights")}</p>
                    <p>{t("footer.tagline")}</p>
                </div>
            </footer>

            {/* Public Support & Fraud Report Chat for Users/Visitors */}
            <PublicChatWidget />
        </div>
    );
}
