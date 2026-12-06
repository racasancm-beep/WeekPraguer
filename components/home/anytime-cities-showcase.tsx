"use client";

import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { Building2, Star, Sparkles, ArrowDown } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import type { TopCityItem } from "@/app/api/categories/top/route";

interface AnytimeCitiesShowcaseProps {
    cities: TopCityItem[];
    loading: boolean;
    onSearchCity: (city: string) => void;
}

export function AnytimeCitiesShowcase({
    cities,
    loading,
    onSearchCity,
}: AnytimeCitiesShowcaseProps) {
    const { t, language, translateCategory } = useLanguage();

    // Active city tab index (0..4)
    const [activeCityIndex, setActiveCityIndex] = useState(0);

    // Keep index in bounds when cities array updates
    useEffect(() => {
        if (cities.length > 0 && activeCityIndex >= cities.length) {
            setActiveCityIndex(0);
        }
    }, [cities.length, activeCityIndex]);

    // Interactive Genie 7-level solidification & speech state (silent)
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

    const handleGenieMouseEnter = useCallback(() => {
        startGenieAnimation();
    }, [startGenieAnimation]);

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

    // Sliding-glide segmented bar refs & state
    const trackRef = useRef<HTMLDivElement | null>(null);
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
        left: 6,
        width: 0,
        ready: false,
    });
    const [isDragging, setIsDragging] = useState(false);
    const [dragLeft, setDragLeft] = useState<number | null>(null);
    const [dragWidth, setDragWidth] = useState<number | null>(null);

    const dragStateRef = useRef<{
        pointerId: number | null;
        startClientX: number;
        startPillLeft: number;
        currentPillLeft: number;
        pillWidth: number;
        moved: boolean;
    }>({
        pointerId: null,
        startClientX: 0,
        startPillLeft: 6,
        currentPillLeft: 6,
        pillWidth: 0,
        moved: false,
    });
    const suppressNextClickRef = useRef(false);

    const measureActivePill = useCallback(() => {
        const track = trackRef.current;
        const activeBtn = tabRefs.current[activeCityIndex];
        if (!track || !activeBtn) return;

        setPillStyle({
            left: activeBtn.offsetLeft,
            width: activeBtn.offsetWidth,
            ready: true,
        });
    }, [activeCityIndex]);

    useLayoutEffect(() => {
        measureActivePill();
    }, [measureActivePill, cities, language]);

    useEffect(() => {
        const track = trackRef.current;
        if (!track || typeof ResizeObserver === "undefined") {
            window.addEventListener("resize", measureActivePill);
            return () => window.removeEventListener("resize", measureActivePill);
        }

        const observer = new ResizeObserver(() => {
            measureActivePill();
        });
        observer.observe(track);
        return () => observer.disconnect();
    }, [measureActivePill]);

    const findIndexUnderCenter = useCallback(
        (centerX: number): { index: number; width: number } => {
            let bestIdx = activeCityIndex;
            let bestDist = Infinity;
            let bestWidth = pillStyle.width;

            cities.forEach((_, idx) => {
                const btn = tabRefs.current[idx];
                if (!btn) return;
                const btnCenter = btn.offsetLeft + btn.offsetWidth / 2;
                const dist = Math.abs(centerX - btnCenter);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestIdx = idx;
                    bestWidth = btn.offsetWidth;
                }
            });

            return { index: bestIdx, width: bestWidth };
        },
        [activeCityIndex, cities, pillStyle.width]
    );

    const handleTrackPointerDown = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            if (e.button !== 0 && e.pointerType === "mouse") return;
            const track = trackRef.current;
            const firstBtn = tabRefs.current[0];
            if (!track || !firstBtn || !pillStyle.ready) return;

            dragStateRef.current = {
                pointerId: e.pointerId,
                startClientX: e.clientX,
                startPillLeft: pillStyle.left,
                currentPillLeft: pillStyle.left,
                pillWidth: pillStyle.width,
                moved: false,
            };
        },
        [pillStyle.left, pillStyle.ready, pillStyle.width]
    );

    const handleTrackPointerMove = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            const state = dragStateRef.current;
            if (state.pointerId !== e.pointerId) return;

            const deltaX = e.clientX - state.startClientX;
            if (!state.moved && Math.abs(deltaX) < 5) return;

            if (!state.moved) {
                state.moved = true;
                setIsDragging(true);
                try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                    // ignore if pointer capture unsupported
                }
            }

            const firstBtn = tabRefs.current[0];
            const lastBtn = tabRefs.current[cities.length - 1];
            if (!firstBtn || !lastBtn) return;

            const minLeft = firstBtn.offsetLeft;
            const maxLeft = lastBtn.offsetLeft + lastBtn.offsetWidth - state.pillWidth;
            const clampedLeft = Math.max(minLeft, Math.min(maxLeft, state.startPillLeft + deltaX));
            state.currentPillLeft = clampedLeft;

            const centerX = clampedLeft + state.pillWidth / 2;
            const { index, width } = findIndexUnderCenter(centerX);
            state.pillWidth = width;

            setDragLeft(clampedLeft);
            setDragWidth(width);
            if (index !== activeCityIndex) {
                setActiveCityIndex(index);
            }
        },
        [activeCityIndex, cities.length, findIndexUnderCenter]
    );

    const finishPointerDrag = useCallback(
        (e: React.PointerEvent<HTMLDivElement>) => {
            const state = dragStateRef.current;
            if (state.pointerId !== e.pointerId) return;

            const wasMoved = state.moved;
            state.pointerId = null;
            state.moved = false;

            if (wasMoved) {
                suppressNextClickRef.current = true;
                const centerX = state.currentPillLeft + state.pillWidth / 2;
                const { index } = findIndexUnderCenter(centerX);
                setActiveCityIndex(index);
                tabRefs.current[index]?.scrollIntoView({
                    behavior: "smooth",
                    inline: "center",
                    block: "nearest",
                });
                requestAnimationFrame(() => {
                    suppressNextClickRef.current = false;
                });
            }

            setIsDragging(false);
            setDragLeft(null);
            setDragWidth(null);
        },
        [findIndexUnderCenter]
    );

    const selectCity = useCallback((idx: number) => {
        if (suppressNextClickRef.current) return;
        setActiveCityIndex(idx);
        tabRefs.current[idx]?.scrollIntoView({
            behavior: "smooth",
            inline: "center",
            block: "nearest",
        });
    }, []);

    const handleTabKeyDown = useCallback(
        (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
            if (e.key === "ArrowRight") {
                e.preventDefault();
                const next = (idx + 1) % cities.length;
                selectCity(next);
                tabRefs.current[next]?.focus();
            } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                const prev = (idx - 1 + cities.length) % cities.length;
                selectCity(prev);
                tabRefs.current[prev]?.focus();
            }
        },
        [cities.length, selectCity]
    );

    const activeCity = cities[activeCityIndex] || cities[0];
    const spaces = activeCity?.spaces || [];

    const genieLevel = isGenieHovered
        ? Math.min(7, Math.max(1, Math.ceil(solidProgress * 7)))
        : 0;
    const levelFraction = genieLevel / 7;
    const isFinalGoldLevel = genieLevel === 7;

    const currentPillLeft = isDragging && dragLeft !== null ? dragLeft : pillStyle.left;
    const currentPillWidth = isDragging && dragWidth !== null ? dragWidth : pillStyle.width;

    const renderGenie = (widthClass: string, dataAttr: Record<string, string>) => (
        <div
            onMouseEnter={handleGenieMouseEnter}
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
            {...dataAttr}
            className={`group/genie relative cursor-pointer select-none ${widthClass}`}
        >
            <div className="relative w-full origin-bottom rotate-[2deg] group-hover/genie:scale-[1.03] transition-transform duration-500">
                {/* Soft smoke-wisp anchor where Genie tail meets the baseline */}
                <div
                    className="pointer-events-none absolute bottom-1 left-[20%] w-24 sm:w-36 h-6 sm:h-9 rounded-full blur-md transition-opacity duration-300"
                    style={{ backgroundColor: "var(--role-accent-tint)", opacity: 0.75 + levelFraction * 0.25 }}
                />

                {/* Dynamic ambient glow across 7 levels */}
                <div
                    className="pointer-events-none absolute inset-x-4 inset-y-4 rounded-full blur-2xl transition-all duration-200"
                    style={{
                        background: isFinalGoldLevel
                            ? "radial-gradient(circle, rgba(217,119,6,0.48) 0%, rgba(15,92,102,0.30) 55%, transparent 100%)"
                            : "radial-gradient(circle, rgba(15,92,102,0.30) 0%, rgba(17,24,39,0.18) 60%, transparent 100%)",
                        opacity: 0.4 + levelFraction * 0.6,
                    }}
                />

                {/* Base Layer: White & Translucent Genie */}
                <img
                    src="/genie-translucent.png?v=7lvl"
                    alt="MyGenie Mascot"
                    className="relative w-full h-auto object-contain transition-all duration-200"
                    style={{
                        opacity: isGenieHovered ? Math.max(0.15, 0.85 - levelFraction * 0.7) : 0.85,
                        filter: `contrast(1.08) drop-shadow(0 8px 20px rgba(15, 92, 102, ${0.28 + levelFraction * 0.35}))`,
                    }}
                />

                {/* Levels 1..6 Darkening Layer */}
                <img
                    src="/genie-solid.png?v=7lvl"
                    alt="Awakened Genie"
                    className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-all duration-150"
                    style={{
                        opacity: isFinalGoldLevel ? 0 : Math.max(0.38, levelFraction),
                        filter: `brightness(${1.12 - levelFraction * 0.38}) contrast(${1.05 + levelFraction * 0.25}) drop-shadow(0 10px 24px rgba(17, 24, 39, ${0.22 + levelFraction * 0.55}))`,
                    }}
                />

                {/* Level 7 Gold Hat & Jewelry Layer */}
                <img
                    src="/genie-gold.png?v=7lvl"
                    alt="Golden Level 7 Genie"
                    className="pointer-events-none absolute inset-0 w-full h-auto object-contain transition-opacity duration-200"
                    style={{
                        opacity: isFinalGoldLevel ? 1 : 0,
                        filter: "contrast(1.12) drop-shadow(0 12px 28px rgba(184, 134, 11, 0.50))",
                    }}
                />
            </div>

            {/* Option 5: Obsidian & Champagne Gold Whisper Plaque */}
            <div
                data-genie-speech="true"
                className={`block pointer-events-none absolute top-[6%] left-[64%] sm:top-[7%] sm:left-[68%] lg:top-auto lg:bottom-[calc(50%+180px)] xl:bottom-[calc(50%+202px)] lg:left-[70%] xl:left-[70%] z-40 w-[205px] max-w-[calc(100vw-176px)] sm:w-[250px] sm:max-w-none lg:w-[285px] xl:w-[315px] origin-left sm:origin-bottom-left transition-all duration-300 ${
                    isGenieHovered
                        ? "opacity-100 scale-100 translate-y-0"
                        : "opacity-0 scale-95 translate-y-2"
                }`}
            >
                <div className="relative rounded-2xl bg-gradient-to-br from-[#111827] to-[#1E293B] border-[1.5px] border-[#D97706] px-3.5 py-2.5 sm:px-4 sm:py-3 lg:px-5 lg:py-3.5 shadow-[0_22px_46px_-10px_rgba(17,24,39,0.45),0_0_24px_rgba(245,158,11,0.18)] text-[#F8FAFC]">
                    <div className="absolute top-1/2 -translate-y-1/2 -left-[8px] w-3.5 h-3.5 bg-[#151E2E] border-l-[1.5px] border-b-[1.5px] border-[#D97706] rotate-45" />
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
    );

    return (
        <section className="relative py-8 sm:py-12 lg:pt-6 xl:pt-8 lg:pb-14 bg-white border-t border-[#E2E8F0] overflow-x-clip">
            <div className="max-w-7xl mx-auto px-4 sm:px-6">
                {/* MOBILE & TABLET HEADER */}
                <div className="lg:hidden relative pt-2 sm:pt-4 mb-6 sm:mb-8 flex flex-col gap-3 sm:gap-4">
                    <div className="shrink-0 z-10 text-center">
                        <p className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[var(--role-accent)] mb-1.5 role-transition">
                            {t("anytime.beforeText")}
                        </p>
                        <h2 className="text-[28px] sm:text-4xl font-black tracking-tight text-[#111827] leading-[1.05]">
                            {t("anytime.title")}
                        </h2>
                    </div>

                    <div className="relative w-full flex items-center justify-center my-0 z-20">
                        <div
                            className={`transition-transform duration-300 ease-out ${
                                isGenieHovered ? "-translate-x-[82px] sm:-translate-x-[72px]" : "translate-x-0"
                            }`}
                        >
                            {renderGenie("w-[340px] max-w-[90vw] sm:w-[460px]", { "data-genie-mascot": "true" })}
                        </div>
                    </div>

                    <div className="flex-1 min-w-0 z-10 text-center">
                        <p className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--role-accent)] leading-snug role-transition">
                            {t("anytime.afterGenie")}
                        </p>
                    </div>
                </div>

                {/* DESKTOP HEADER: Fluid Integrated 3-Column Stage (Option 10 Business Executive Surface) */}
                <div className="hidden lg:block relative rounded-[2rem] bg-gradient-to-r from-[#F8FAFC] via-white to-[#EFF6FF]/60 border border-[#CBD5E1] h-[335px] xl:h-[380px] px-8 xl:px-12 py-5 lg:mt-[105px] xl:mt-[140px] lg:mb-[120px] xl:mb-[162px] shadow-[0_10px_35px_rgba(17,24,39,0.05)] role-transition">
                    {/* Ambient Glow Backdrop */}
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]">
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[260px] rounded-full bg-[radial-gradient(circle,rgba(15,92,102,0.08)_0%,transparent_70%)]" />
                    </div>

                    <div className="relative z-10 h-full grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 xl:gap-8">
                        {/* Left Column: Eyebrow Pill + Headline + Flowing Gradient Connector */}
                        <div className="relative z-20 text-left space-y-2.5">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)] text-[var(--role-accent)] text-xs font-extrabold uppercase tracking-wider role-transition">
                                <Sparkles className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                                <span>{t("anytime.beforeText")}</span>
                            </div>
                            <h2 className="text-3xl xl:text-[44px] font-black tracking-tight text-[#111827] leading-[1.05]">
                                {t("anytime.title")}
                            </h2>
                            <div className="flex items-center gap-2 pt-1">
                                <span
                                    className="h-[3px] w-20 rounded-full role-transition"
                                    style={{ background: "linear-gradient(90deg, var(--role-accent), #93C5FD)" }}
                                />
                                <span className="w-2 h-2 rounded-full bg-[var(--role-accent)] role-transition" />
                            </div>
                        </div>

                        {/* Center Column: Double-Size Interactive Genie Floating Over the Compact Text Window */}
                        <div className="relative z-30 flex justify-center items-center w-[300px] xl:w-[370px] h-0 shrink-0 overflow-visible">
                            {renderGenie("w-[440px] xl:w-[540px] shrink-0", { "data-genie-mascot-desktop": "true" })}
                        </div>

                        {/* Right Column: Integrated Value Statement + Downward City Selector Cue */}
                        <div className="relative z-20 border-l-2 border-[var(--role-accent-border)] pl-7 xl:pl-9 space-y-2.5 text-left role-transition">
                            <p className="text-2xl xl:text-[28px] font-black tracking-tight text-[var(--role-accent)] leading-snug role-transition">
                                {t("anytime.afterGenie")}
                            </p>
                            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                                <span className="w-6 h-6 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)] flex items-center justify-center text-[var(--role-accent)] role-transition">
                                    <ArrowDown className="w-3.5 h-3.5" />
                                </span>
                                <span>{t("hero.topCitiesTitle")}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sliding-Glide Top 5 Cities Segmented Bar */}
                {cities.length > 0 && (
                    <div className="mb-7 sm:mb-9 w-full overflow-x-auto no-scrollbar rounded-full">
                        <div
                            ref={trackRef}
                            role="tablist"
                            aria-label={t("hero.topCitiesTitle")}
                            onPointerDown={handleTrackPointerDown}
                            onPointerMove={handleTrackPointerMove}
                            onPointerUp={finishPointerDrag}
                            onPointerCancel={finishPointerDrag}
                            className={`relative flex items-center bg-[#E2E8F0]/80 border border-[#CBD5E1] rounded-full p-1 sm:p-1.5 shadow-inner min-w-full w-max sm:w-full touch-pan-y select-none ${
                                isDragging ? "cursor-grabbing" : "cursor-grab sm:cursor-pointer"
                            }`}
                        >
                            {/* Sliding Glide Pill Indicator */}
                            {pillStyle.ready && currentPillWidth > 0 && (
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-1 bottom-1 sm:top-1.5 sm:bottom-1.5 left-0 rounded-full bg-white shadow-md shadow-black/5 border border-[var(--role-accent-border)]"
                                    style={{
                                        width: `${currentPillWidth}px`,
                                        transform: `translate3d(${currentPillLeft}px, 0, 0)`,
                                        transition: isDragging
                                            ? "none"
                                            : "transform 340ms cubic-bezier(0.32, 0.72, 0, 1), width 340ms cubic-bezier(0.32, 0.72, 0, 1)",
                                    }}
                                />
                            )}

                            {cities.map((city, idx) => {
                                const isActive = idx === activeCityIndex;
                                return (
                                    <button
                                        key={city.name}
                                        ref={(el) => {
                                            tabRefs.current[idx] = el;
                                        }}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        tabIndex={isActive ? 0 : -1}
                                        onClick={() => selectCity(idx)}
                                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                                        className={`relative z-10 flex-1 px-2.5 sm:px-5 py-2 sm:py-3 rounded-full text-[11px] sm:text-sm whitespace-nowrap transition-colors duration-200 flex items-center justify-center gap-1.5 cursor-pointer ${
                                            isActive
                                                ? "font-black text-[#111827]"
                                                : "font-semibold text-[#4B5563] hover:text-[var(--role-accent)]"
                                        }`}
                                    >
                                        <span>{city.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Top Rented Spaces Grid for the Selected City (up to 4 cards) */}
                {loading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
                        {[0, 1, 2, 3].map((idx) => (
                            <div key={idx} className="animate-pulse">
                                <div className="aspect-[16/10] w-full rounded-2xl bg-[#E2E8F0] mb-3" />
                                <div className="h-3 w-20 bg-gray-200 rounded mb-2" />
                                <div className="h-4 w-3/4 bg-gray-200 rounded mb-1.5" />
                                <div className="h-3 w-1/3 bg-gray-100 rounded mb-2" />
                                <div className="h-4 w-1/2 bg-gray-200 rounded" />
                            </div>
                        ))}
                    </div>
                ) : spaces.length > 0 ? (
                    <div
                        key={activeCity?.name || "spaces"}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 animate-in fade-in duration-300"
                    >
                        {spaces.map((space, idx) => {
                            const ratingValue = space.avgRating ?? 5;
                            const filledStars = Math.max(1, Math.min(5, Math.round(ratingValue)));
                            const rentalsLabel =
                                space.bookingsCount === 1
                                    ? t("anytime.rentalSingular")
                                    : t("anytime.rentals");

                            return (
                                <Link
                                    key={space.id}
                                    href={`/spaces/${space.id}`}
                                    className="group block"
                                >
                                    {/* Card Image */}
                                    <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#F1F5F9] mb-3 shadow-sm border border-[#CBD5E1]/70 group-hover:shadow-lg transition-all duration-300">
                                        {space.photoUrl ? (
                                            <img
                                                src={space.photoUrl}
                                                alt={space.name}
                                                loading="lazy"
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0] text-[var(--role-accent)]">
                                                <Building2 className="w-10 h-10 opacity-60" />
                                            </div>
                                        )}

                                        {idx === 0 && (
                                            <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--role-accent)]/95 backdrop-blur-sm text-white text-[11px] font-bold shadow-sm role-transition">
                                                <Sparkles className="w-3 h-3" />
                                                <span>#1 {t("anytime.topRented")}</span>
                                            </div>
                                        )}

                                        {space.bookingsCount > 0 && (
                                            <div className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#111827]/80 backdrop-blur-sm text-white text-[11px] font-semibold">
                                                {space.bookingsCount} {rentalsLabel}
                                            </div>
                                        )}
                                    </div>

                                    {/* Rating Stars + Category Row */}
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <div className="flex items-center gap-0.5 text-[#111827]">
                                            {[0, 1, 2, 3, 4].map((starIdx) => (
                                                <Star
                                                    key={starIdx}
                                                    className={`w-3 h-3 ${
                                                        starIdx < filledStars
                                                            ? "fill-[#111827] text-[#111827]"
                                                            : "fill-gray-200 text-gray-200"
                                                    }`}
                                                />
                                            ))}
                                            {space.avgRating !== null && (
                                                <span className="ml-1 text-[11px] font-bold text-gray-600">
                                                    {space.avgRating.toFixed(1)}
                                                </span>
                                            )}
                                        </div>
                                        {space.category && (
                                            <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--role-accent)] truncate role-transition">
                                                {translateCategory(space.category)}
                                            </span>
                                        )}
                                    </div>

                                    {/* Listing Name */}
                                    <h3
                                        className="font-bold text-[15px] text-[#111827] group-hover:text-[var(--role-accent)] transition-colors line-clamp-1"
                                        title={space.name}
                                    >
                                        {space.name}
                                    </h3>

                                    {/* City & District */}
                                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                                        {space.city}
                                        {space.district ? ` • ${space.district}` : ""}
                                    </p>

                                    {/* Hourly Price ("from XX RON / hr") */}
                                    <div className="mt-1.5 flex items-baseline gap-1">
                                        <span className="text-xs text-gray-500">{t("anytime.from")}</span>
                                        <span className="text-base font-black text-[#111827]">
                                            {space.customerHourlyRate} RON
                                        </span>
                                        <span className="text-xs text-gray-500">{t("anytime.perHour")}</span>
                                    </div>

                                    {/* Average Review Score Displayed Directly Under Price */}
                                    <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#111827]">
                                        {[0, 1, 2, 3, 4].map((starIdx) => (
                                            <Star
                                                key={`under-${starIdx}`}
                                                className={`w-3 h-3 ${
                                                    starIdx < filledStars
                                                        ? "fill-amber-400 text-amber-500"
                                                        : "fill-gray-200 text-gray-200"
                                                }`}
                                            />
                                        ))}
                                        <span className="ml-0.5">{ratingValue.toFixed(1)}</span>
                                        {space.reviewsCount > 0 && (
                                            <span className="text-[10px] font-medium text-gray-500">
                                                ({space.reviewsCount})
                                            </span>
                                        )}
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                ) : (
                    <div className="py-10 text-center rounded-3xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-gray-600 font-medium">
                        {t("anytime.noSpacesYet")}
                    </div>
                )}

                {/* Centered Dark Pill CTA Button */}
                {activeCity && (
                    <div className="mt-8 sm:mt-10 flex justify-center">
                        <button
                            type="button"
                            onClick={() => onSearchCity(activeCity.name)}
                            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#111827] hover:bg-[var(--role-accent)] text-white text-sm font-bold shadow-lg shadow-black/10 role-transition hover:-translate-y-0.5 cursor-pointer"
                        >
                            {t("anytime.seeMoreIn").replace("{city}", activeCity.name)}
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}
