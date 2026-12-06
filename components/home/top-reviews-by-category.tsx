"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star, Trophy, Building2, Sparkles, MapPin } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { REVIEW_PARAMETERS, SpaceRatingSummary } from "@/lib/review-utils";

interface TopCategoryReviewItem {
    spaceId: string;
    name: string;
    city: string;
    district: string | null;
    category: string;
    rawCategory: string;
    isService: boolean;
    photoUrl: string | null;
    customerHourlyRate: number;
    ratingSummary: SpaceRatingSummary;
    latestComment: string | null;
    latestAuthorName: string | null;
}

interface CategoryTopReviewsGroup {
    categoryId: string;
    rawCategory: string;
    count: number;
    items: TopCategoryReviewItem[];
}

export function TopReviewsByCategory() {
    const { t, translateCategory } = useLanguage();
    const [spaceCategories, setSpaceCategories] = useState<CategoryTopReviewsGroup[]>([]);
    const [serviceCategories, setServiceCategories] = useState<CategoryTopReviewsGroup[]>([]);
    const [mode, setMode] = useState<"SPACE" | "SERVICE">("SPACE");
    const [activeCatId, setActiveCatId] = useState<string>("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        fetch("/api/reviews/top-by-category", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (!active || !data) return;
                const sc: CategoryTopReviewsGroup[] = Array.isArray(data.spaceCategories)
                    ? data.spaceCategories
                    : [];
                const sv: CategoryTopReviewsGroup[] = Array.isArray(data.serviceCategories)
                    ? data.serviceCategories
                    : [];
                setSpaceCategories(sc);
                setServiceCategories(sv);
                if (sc.length > 0) {
                    setActiveCatId(sc[0].categoryId);
                } else if (sv.length > 0) {
                    setMode("SERVICE");
                    setActiveCatId(sv[0].categoryId);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const groups = mode === "SPACE" ? spaceCategories : serviceCategories;

    useEffect(() => {
        if (groups.length > 0 && !groups.some((g) => g.categoryId === activeCatId)) {
            setActiveCatId(groups[0].categoryId);
        }
    }, [mode, groups, activeCatId]);

    const activeGroup = groups.find((g) => g.categoryId === activeCatId) || groups[0] || null;

    if (!loading && spaceCategories.length === 0 && serviceCategories.length === 0) {
        return null;
    }

    const resolveCategoryLabel = (g: CategoryTopReviewsGroup, isServiceGroup: boolean) => {
        if (isServiceGroup) return g.rawCategory;
        const key = `catOpt.${g.categoryId}`;
        const translated = t(key);
        if (translated && translated !== key) return translated;
        return translateCategory(g.rawCategory) || g.rawCategory;
    };

    return (
        <section
            id="top-reviews-by-category"
            className="py-12 sm:py-16 bg-white border-b border-[#E2E8F0]"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-black uppercase tracking-wider mb-2">
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            <span>{t("reviews.top10Badge") || "Top 10 Evaluări pe Categorii"}</span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111827]">
                            {t("reviews.top10Title") || "Cele mai bine evaluate spații și servicii"}
                        </h2>
                        <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-2xl">
                            {t("reviews.top10Subtitle") ||
                                "Top 10 clasamente pentru fiecare categorie, evaluate pe 5 criterii (1–5 stele): acuratețe, curățenie, comunicare, locație și raport calitate-preț."}
                        </p>
                    </div>

                    {/* Spaces vs Services Mode Switch */}
                    <div className="inline-flex p-1 rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] shrink-0 self-start md:self-auto">
                        <button
                            type="button"
                            onClick={() => setMode("SPACE")}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                mode === "SPACE"
                                    ? "bg-[var(--role-accent)] text-white shadow-sm"
                                    : "text-gray-600 hover:text-[#111827]"
                            }`}
                        >
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{t("filters.modeSpaces") || "Spaces"}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode("SERVICE")}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                mode === "SERVICE"
                                    ? "bg-[var(--role-accent)] text-white shadow-sm"
                                    : "text-gray-600 hover:text-[#111827]"
                            }`}
                        >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{t("filters.modeServices") || "Services"}</span>
                        </button>
                    </div>
                </div>

                {/* Category Tabs */}
                {!loading && groups.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                        {groups.map((grp) => {
                            const isActive = activeGroup?.categoryId === grp.categoryId;
                            const label = resolveCategoryLabel(grp, mode === "SERVICE");
                            return (
                                <button
                                    key={grp.categoryId}
                                    type="button"
                                    onClick={() => setActiveCatId(grp.categoryId)}
                                    data-top-review-tab={grp.categoryId}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                                        isActive
                                            ? "bg-[#111827] text-white border-[#111827] shadow-sm"
                                            : "bg-[#F8FAFC] text-gray-700 border-[#CBD5E1] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)]"
                                    }`}
                                >
                                    {label} ({Math.min(10, grp.items.length)})
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Top 10 Ranked Cards */}
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div
                                key={i}
                                className="h-56 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] animate-pulse"
                            />
                        ))}
                    </div>
                ) : activeGroup && activeGroup.items.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                        {activeGroup.items.map((item, idx) => {
                            const filledStars = Math.max(
                                1,
                                Math.min(5, Math.round(item.ratingSummary.averageRating))
                            );
                            return (
                                <Link
                                    key={item.spaceId}
                                    href={`/spaces/${item.spaceId}`}
                                    data-top-review-card="true"
                                    className="group rounded-2xl border border-[#CBD5E1]/80 bg-white hover:border-[var(--role-accent)] hover:shadow-lg transition-all overflow-hidden flex flex-col"
                                >
                                    <div className="relative aspect-[16/10] bg-gray-100 overflow-hidden">
                                        {item.photoUrl ? (
                                            <img
                                                src={item.photoUrl}
                                                alt={item.name}
                                                loading="lazy"
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                                                <Building2 className="w-8 h-8" />
                                            </div>
                                        )}
                                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#111827]/90 text-white text-[10px] font-black">
                                            #{idx + 1}
                                        </span>
                                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-[#111827] text-[10px] font-black shadow-xs">
                                            <Star className="w-2.5 h-2.5 fill-current" />
                                            {item.ratingSummary.averageRating.toFixed(1)}
                                        </span>
                                    </div>

                                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                                        <div>
                                            <h3 className="font-bold text-sm text-[#111827] group-hover:text-[var(--role-accent)] line-clamp-1">
                                                {item.name}
                                            </h3>
                                            <div className="flex items-center gap-1 text-[11px] text-gray-500 mt-0.5 truncate">
                                                <MapPin className="w-3 h-3 text-[var(--role-accent)] shrink-0" />
                                                <span className="truncate">
                                                    {item.city}
                                                    {item.district ? ` • ${item.district}` : ""}
                                                </span>
                                            </div>

                                            {/* Price & Rating Directly Underneath */}
                                            <div className="mt-2 pt-2 border-t border-gray-100">
                                                <div className="text-sm font-black text-[var(--role-accent)]">
                                                    {item.customerHourlyRate} RON{" "}
                                                    <span className="text-[10px] font-normal text-gray-500">
                                                        / h
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1 mt-0.5">
                                                    <div className="flex items-center gap-0.5">
                                                        {[0, 1, 2, 3, 4].map((s) => (
                                                            <Star
                                                                key={s}
                                                                className={`w-2.5 h-2.5 ${
                                                                    s < filledStars
                                                                        ? "fill-amber-400 text-amber-500"
                                                                        : "fill-gray-200 text-gray-200"
                                                                }`}
                                                            />
                                                        ))}
                                                    </div>
                                                    <span className="text-[10px] font-bold text-[#111827]">
                                                        {item.ratingSummary.averageRating.toFixed(1)}
                                                    </span>
                                                    {item.ratingSummary.reviewCount > 0 && (
                                                        <span className="text-[10px] text-gray-400">
                                                            ({item.ratingSummary.reviewCount})
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* 5-Parameter Compact Breakdown */}
                                        <div className="space-y-1 text-[10px] bg-[#F8FAFC] p-2 rounded-xl border border-gray-100">
                                            {REVIEW_PARAMETERS.map((p) => (
                                                <div
                                                    key={p.key}
                                                    className="flex items-center justify-between gap-1 text-gray-600"
                                                >
                                                    <span className="truncate">
                                                        {t(p.shortTitleKey) || p.defaultShortTitle}
                                                    </span>
                                                    <span className="font-bold text-[#111827] shrink-0">
                                                        {item.ratingSummary.parameters[p.key].toFixed(1)}★
                                                    </span>
                                                </div>
                                            ))}
                                        </div>

                                        {item.latestComment && (
                                            <p className="text-[10px] text-gray-500 italic line-clamp-2">
                                                “{item.latestComment}”
                                            </p>
                                        )}
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                ) : (
                    <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-xs text-gray-500">
                        {t("reviews.noCategoryReviewsYet") || "Nu există evaluări în această categorie momentan."}
                    </div>
                )}
            </div>
        </section>
    );
}
