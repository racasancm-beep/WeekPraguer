"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
    Star,
    ShieldCheck,
    Lock,
    CheckCircle2,
    MessageSquarePlus,
    Loader2,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import {
    REVIEW_PARAMETERS,
    ReviewParameterKey,
    SpaceRatingSummary,
    computeSpaceRatingSummary,
    usesStrictVerifiedAndReviewsRule,
} from "@/lib/review-utils";

export interface ReviewAuthor {
    id?: string;
    name?: string | null;
    image?: string | null;
}

export interface ReviewEntry {
    id: string;
    rating: number;
    accuracyRating?: number | null;
    cleanlinessRating?: number | null;
    communicationRating?: number | null;
    locationRating?: number | null;
    valueRating?: number | null;
    comment?: string | null;
    createdAt: string;
    author?: ReviewAuthor | null;
}

export interface ReviewEligibility {
    isLoggedIn: boolean;
    canReview: boolean;
    reason: "not_logged_in" | "is_owner" | "no_reservation" | "already_reviewed" | "eligible";
    eligibleBookingId: string | null;
}

export interface InitialSpaceReviewData {
    summary: SpaceRatingSummary;
    reviews: ReviewEntry[];
    eligibility: ReviewEligibility;
}

interface SpaceReviewsSectionProps {
    spaceId: string;
    isService: boolean;
    createdAt?: string | Date | null;
    initialSummary?: SpaceRatingSummary;
    initialReviewData?: InitialSpaceReviewData;
    onSummaryChange?: (summary: SpaceRatingSummary) => void;
    mobileCompact?: boolean;
}

function StarRowDisplay({ value }: { value: number }) {
    const filled = value <= 0 ? 0 : Math.max(1, Math.min(5, Math.round(value)));
    return (
        <span className="inline-flex items-center gap-0.5" aria-label={value > 0 ? `${value.toFixed(1)} out of 5 stars` : "0 out of 5 stars"}>
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    className={`w-4 h-4 ${
                        star <= filled
                            ? "fill-amber-400 text-amber-500"
                            : "fill-gray-200 text-gray-200"
                    }`}
                />
            ))}
        </span>
    );
}

export function SpaceReviewsSection({
    spaceId,
    isService,
    createdAt,
    initialSummary,
    initialReviewData,
    onSummaryChange,
    mobileCompact = false,
}: SpaceReviewsSectionProps) {
    const { t } = useLanguage();
    const [mobileExpanded, setMobileExpanded] = useState(!mobileCompact);
    const [summary, setSummary] = useState<SpaceRatingSummary>(
        initialReviewData?.summary ||
            initialSummary ||
            computeSpaceRatingSummary(spaceId, [], { createdAt })
    );
    const [reviews, setReviews] = useState<ReviewEntry[]>(initialReviewData?.reviews || []);
    const [showSummaryDetails, setShowSummaryDetails] = useState(false);
    const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
    const isCollapsibleLayout =
        usesStrictVerifiedAndReviewsRule(createdAt) || Boolean(summary.strictRealReviewsOnly);
    const toggleReviewDetails = (reviewId: string) => {
        setExpandedReviews((prev) => ({ ...prev, [reviewId]: !prev[reviewId] }));
    };
    const [eligibility, setEligibility] = useState<ReviewEligibility>(
        initialReviewData?.eligibility || {
            isLoggedIn: false,
            canReview: false,
            reason: "not_logged_in",
            eligibleBookingId: null,
        }
    );
    const [loading, setLoading] = useState(!initialReviewData);
    const [submitting, setSubmitting] = useState(false);

    const [paramScores, setParamScores] = useState<Record<ReviewParameterKey, number>>({
        accuracy: 5,
        cleanliness: 5,
        communication: 5,
        location: 5,
        value: 5,
    });
    const [comment, setComment] = useState("");

    const onSummaryChangeRef = useRef(onSummaryChange);
    onSummaryChangeRef.current = onSummaryChange;
    const hasInitialReviewDataRef = useRef(Boolean(initialReviewData));

    const fetchReviews = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetch(`/api/reviews?spaceId=${encodeURIComponent(spaceId)}`, {
                cache: "no-store",
            });
            if (res.ok) {
                const data = await res.json();
                if (data.summary) {
                    setSummary(data.summary);
                    onSummaryChangeRef.current?.(data.summary);
                }
                if (Array.isArray(data.reviews)) {
                    setReviews(data.reviews);
                }
                if (data.eligibility) {
                    setEligibility(data.eligibility);
                }
            }
        } catch (err) {
            console.error("Failed to fetch reviews:", err);
        } finally {
            setLoading(false);
        }
    }, [spaceId]);

    useEffect(() => {
        if (hasInitialReviewDataRef.current) {
            hasInitialReviewDataRef.current = false;
            return;
        }
        fetchReviews();
    }, [fetchReviews]);

    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eligibility.canReview || submitting) return;

        setSubmitting(true);
        try {
            const res = await fetch("/api/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    spaceId,
                    bookingId: eligibility.eligibleBookingId || undefined,
                    accuracyRating: paramScores.accuracy,
                    cleanlinessRating: paramScores.cleanliness,
                    communicationRating: paramScores.communication,
                    locationRating: paramScores.location,
                    valueRating: paramScores.value,
                    comment: comment.trim(),
                    type: isService ? "renter_to_service" : "renter_to_space",
                }),
            });

            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                toast.error(json.message || t("reviews.submitError") || "Nu s-a putut trimite recenzia.");
                return;
            }

            toast.success(t("reviews.submitSuccess") || "Recenzia ta a fost publicată!");
            setComment("");
            await fetchReviews();
        } catch {
            toast.error(t("reviews.submitError") || "Nu s-a putut trimite recenzia.");
        } finally {
            setSubmitting(false);
        }
    };

    const formAverage = (
        (paramScores.accuracy +
            paramScores.cleanliness +
            paramScores.communication +
            paramScores.location +
            paramScores.value) /
        5
    ).toFixed(1);

    const hasVisibleScore = summary.reviewCount > 0 || summary.isSeededInitial;

    if (mobileCompact && !mobileExpanded) {
        return (
            <section
                id="reviews-section"
                className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F0] shadow-sm overflow-hidden scroll-mt-24"
            >
                <button
                    type="button"
                    onClick={() => setMobileExpanded(true)}
                    aria-expanded={false}
                    className="w-full px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-2 text-left hover:bg-[#F8FAFC] transition-colors"
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />
                        <span className="font-bold text-sm sm:text-base text-[#111827] truncate">
                            {t("reviews.sectionTitle") || "Evaluări & Recenzii"}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-black text-[#111827] shrink-0">
                            {hasVisibleScore ? summary.averageRating.toFixed(1) : "—"}
                            {summary.reviewCount > 0 && (
                                <span className="font-semibold text-amber-900 text-[11px]">
                                    ({summary.reviewCount})
                                </span>
                            )}
                        </span>
                    </div>
                    <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                </button>
            </section>
        );
    }

    return (
        <section
            id="reviews-section"
            className="bg-white p-5 sm:p-8 rounded-3xl border border-[#E2E8F0] shadow-sm space-y-6 scroll-mt-24 min-w-0 overflow-hidden"
        >
            {mobileCompact && (
                <button
                    type="button"
                    onClick={() => setMobileExpanded(false)}
                    aria-expanded={true}
                    className="w-full -mt-1 pb-3 border-b border-gray-100 flex items-center justify-between gap-2 text-left"
                >
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--role-accent)]">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span>{t("reviews.sectionTitle") || "Evaluări & Recenzii"}</span>
                    </span>
                    <ChevronUp className="w-4 h-4 text-gray-500 shrink-0" />
                </button>
            )}
            {/* Header & Aggregate Rating */}
            <div
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    !isCollapsibleLayout || showSummaryDetails ? "border-b border-gray-100 pb-4" : ""
                }`}
            >
                <div>
                    <h3 className="text-xl font-bold text-[#111827] flex items-center gap-2">
                        <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                        <span>{t("reviews.sectionTitle") || "Evaluări & Recenzii Verificate"}</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">
                        {t("reviews.sectionSubtitle") ||
                            "Evaluare pe 5 criterii (1–5 stele) acordată exclusiv de utilizatori autentificați cu rezervare confirmată."}
                    </p>
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                    <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-amber-50/80 border border-amber-200">
                        <span className="text-2xl font-black text-[#111827]">
                            {summary.reviewCount > 0 || summary.isSeededInitial
                                ? summary.averageRating.toFixed(1)
                                : "—"}
                        </span>
                        <div>
                            <StarRowDisplay
                                value={summary.reviewCount > 0 || summary.isSeededInitial ? summary.averageRating : 0}
                            />
                            <p className="text-[11px] font-semibold text-amber-900 mt-0.5">
                                {summary.reviewCount > 0
                                    ? `${summary.reviewCount} ${
                                          summary.reviewCount === 1
                                              ? t("reviews.countSingle") || "recenzie verificată"
                                              : t("reviews.countPlural") || "recenzii verificate"
                                      }`
                                    : summary.isSeededInitial
                                    ? t("reviews.initialPlatformScore") || "Scor inițial de afișare (3–5★)"
                                    : t("reviews.noVerifiedReviewsYet") || "Fără recenzii verificate încă"}
                            </p>
                        </div>
                    </div>

                    {isCollapsibleLayout && (
                        <button
                            type="button"
                            onClick={() => setShowSummaryDetails((prev) => !prev)}
                            aria-expanded={showSummaryDetails}
                            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[var(--role-accent)] hover:underline px-2 py-1 rounded-lg"
                        >
                            <span>
                                {showSummaryDetails
                                    ? t("reviews.hideDetails") || "Ascunde detalii"
                                    : t("reviews.showDetails") || "Vezi detalii (5 criterii)"}
                            </span>
                            {showSummaryDetails ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                            )}
                        </button>
                    )}
                </div>
            </div>

            {/* 5-Parameter Ratings Table (Minimized by default on strict listings) */}
            {(!isCollapsibleLayout || showSummaryDetails) && (
                <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0]">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                <th className="py-2.5 px-4">{t("reviews.tableParamHeader") || "Parametru"}</th>
                                <th className="py-2.5 px-4 text-right whitespace-nowrap">
                                    {t("reviews.tableRatingHeader") || "Rating (1–5)"}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-sm">
                            {REVIEW_PARAMETERS.map((param) => {
                                const hasRating = summary.reviewCount > 0 || summary.isSeededInitial;
                                const val = hasRating ? summary.parameters[param.key] : 0;
                                return (
                                    <tr key={param.key} className="hover:bg-gray-50/70">
                                        <td className="py-3 px-4">
                                            <div className="font-bold text-[#111827] text-xs sm:text-sm">
                                                {t(param.titleKey) || param.defaultTitle}
                                            </div>
                                            <div className="text-[11px] text-gray-500 mt-0.5">
                                                {t(param.descKey) || param.defaultDesc}
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-2">
                                                <StarRowDisplay value={val} />
                                                <span className="font-black text-xs text-[#111827] min-w-[28px] text-right">
                                                    {hasRating ? val.toFixed(1) : "—"}
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Individual Verified Reviews — Separate minimized windows stacked one under another on strict listings */}
            {isCollapsibleLayout && reviews.length > 0 && (
                <div className="space-y-3">
                    <h4 className="text-sm font-bold text-[#111827]">
                        {t("reviews.recentListTitle") || "Recenzii recente de la clienți"} ({reviews.length})
                    </h4>
                    <div className="space-y-3">
                        {reviews.map((rev) => {
                            const isExpanded = Boolean(expandedReviews[rev.id]);
                            const paramAvg = Number(
                                (
                                    (Number(rev.accuracyRating ?? rev.rating) +
                                        Number(rev.cleanlinessRating ?? rev.rating) +
                                        Number(rev.communicationRating ?? rev.rating) +
                                        Number(rev.locationRating ?? rev.rating) +
                                        Number(rev.valueRating ?? rev.rating)) /
                                    5
                                ).toFixed(1)
                            );
                            return (
                                <div
                                    key={rev.id}
                                    data-review-window={rev.id}
                                    className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm overflow-hidden"
                                >
                                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-8 h-8 rounded-full bg-[var(--role-accent-tint)] text-[var(--role-accent)] font-black text-xs flex items-center justify-center shrink-0">
                                                {(rev.author?.name?.[0] || "U").toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-xs sm:text-sm font-bold text-[#111827] truncate">
                                                    {rev.author?.name || t("renter.roleBadge") || "Client"}
                                                </div>
                                                <div className="text-[11px] text-gray-400">
                                                    {new Date(rev.createdAt).toLocaleDateString()}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50/80 border border-amber-200">
                                                <StarRowDisplay value={paramAvg} />
                                                <span className="text-xs font-black text-[#111827]">
                                                    {paramAvg.toFixed(1)}
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => toggleReviewDetails(rev.id)}
                                                aria-expanded={isExpanded}
                                                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--role-accent)] hover:bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl transition-colors"
                                            >
                                                <span>
                                                    {isExpanded
                                                        ? t("reviews.hideDetails") || "Ascunde detalii"
                                                        : t("reviews.showDetails") || "Vezi detalii (5 criterii)"}
                                                </span>
                                                {isExpanded ? (
                                                    <ChevronUp className="w-3.5 h-3.5" />
                                                ) : (
                                                    <ChevronDown className="w-3.5 h-3.5" />
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {rev.comment && (
                                        <div className="px-4 pb-3">
                                            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                                                {rev.comment}
                                            </p>
                                        </div>
                                    )}

                                    {isExpanded && (
                                        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]/70">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="border-b border-[#E2E8F0] text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                        <th className="py-2 px-4">
                                                            {t("reviews.tableParamHeader") || "Parametru"}
                                                        </th>
                                                        <th className="py-2 px-4 text-right whitespace-nowrap">
                                                            {t("reviews.tableRatingHeader") || "Rating (1–5)"}
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100 text-xs">
                                                    {REVIEW_PARAMETERS.map((param) => {
                                                        const pScore = Number((rev as any)[param.field] ?? rev.rating);
                                                        return (
                                                            <tr key={param.key}>
                                                                <td className="py-2.5 px-4">
                                                                    <div className="font-bold text-[#111827]">
                                                                        {t(param.titleKey) || param.defaultTitle}
                                                                    </div>
                                                                    <div className="text-[11px] text-gray-500">
                                                                        {t(param.descKey) || param.defaultDesc}
                                                                    </div>
                                                                </td>
                                                                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                                                    <div className="inline-flex items-center gap-2">
                                                                        <StarRowDisplay value={pScore} />
                                                                        <span className="font-black text-[#111827] min-w-[24px] text-right">
                                                                            {pScore.toFixed(1)}
                                                                        </span>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Gated Review Submission Form */}
            <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
                {loading ? (
                    <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t("common.loading") || "Se încarcă..."}</span>
                    </div>
                ) : eligibility.canReview ? (
                    <form onSubmit={handleSubmitReview} className="space-y-4" data-review-form="eligible">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <MessageSquarePlus className="w-4 h-4 text-[var(--role-accent)]" />
                                <h4 className="font-bold text-sm text-[#111827]">
                                    {t("reviews.leaveReviewTitle") || "Acordă o recenzie pentru această rezervare"}
                                </h4>
                            </div>
                            <span className="text-xs font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                                {t("reviews.overallPreview") || "Medie:"} {formAverage} ★
                            </span>
                        </div>

                        <div className="space-y-3">
                            {REVIEW_PARAMETERS.map((param) => {
                                const current = paramScores[param.key];
                                return (
                                    <div
                                        key={param.key}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-white border border-gray-200"
                                    >
                                        <div className="min-w-0 pr-2">
                                            <div className="text-xs font-bold text-[#111827]">
                                                {t(param.titleKey) || param.defaultTitle}
                                            </div>
                                            <div className="text-[11px] text-gray-500">
                                                {t(param.descKey) || param.defaultDesc}
                                            </div>
                                        </div>
                                        <div
                                            className="flex items-center gap-1 shrink-0"
                                            role="radiogroup"
                                            aria-label={t(param.titleKey) || param.defaultTitle}
                                        >
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <button
                                                    key={star}
                                                    type="button"
                                                    data-param={param.key}
                                                    data-star={star}
                                                    onClick={() =>
                                                        setParamScores((prev) => ({ ...prev, [param.key]: star }))
                                                    }
                                                    className="p-1 rounded-md hover:scale-110 transition-transform focus:outline-none focus:ring-2 focus:ring-[var(--role-accent)]"
                                                    aria-label={`${star} stars`}
                                                >
                                                    <Star
                                                        className={`w-5 h-5 ${
                                                            star <= current
                                                                ? "fill-amber-400 text-amber-500"
                                                                : "text-gray-300"
                                                        }`}
                                                    />
                                                </button>
                                            ))}
                                            <span className="ml-1.5 text-xs font-black text-[#111827] w-6 text-center">
                                                {current}/5
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div>
                            <Textarea
                                id="review-comment-input"
                                rows={3}
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                placeholder={
                                    t("reviews.commentPlaceholder") ||
                                    "Descrie experiența ta cu acest spațiu / serviciu (opțional)..."
                                }
                                className="bg-white border-slate-300 text-sm"
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={submitting}
                            className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl px-5 role-transition"
                        >
                            {submitting
                                ? t("reviews.submitting") || "Se publică recenzia..."
                                : t("reviews.submitBtn") || "Publică Recenzia"}
                        </Button>
                    </form>
                ) : !eligibility.isLoggedIn ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3" data-review-gate="not-logged-in">
                        <div className="flex items-start gap-2.5">
                            <Lock className="w-4 h-4 text-gray-500 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-xs font-bold text-[#111827]">
                                    {t("reviews.loginRequiredTitle") || "Conectează-te pentru a lăsa o recenzie"}
                                </p>
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                    {t("reviews.onlyReservedUsersNotice") ||
                                        "Doar utilizatorii autentificați care au rezervat acest spațiu sau serviciu pot acorda recenzii."}
                                </p>
                            </div>
                        </div>
                        <Link href={`/login?callbackUrl=${encodeURIComponent(`/spaces/${spaceId}`)}`} className="shrink-0">
                            <Button size="sm" variant="outline" className="rounded-xl font-bold text-xs">
                                {t("nav.login")}
                            </Button>
                        </Link>
                    </div>
                ) : eligibility.reason === "already_reviewed" ? (
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-700" data-review-gate="already-reviewed">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                            {t("reviews.alreadyReviewedNotice") ||
                                "Ai trimis deja o recenzie verificată pentru rezervarea ta la acest spațiu/serviciu."}
                        </span>
                    </div>
                ) : eligibility.reason === "is_owner" ? (
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-600" data-review-gate="is-owner">
                        <ShieldCheck className="w-4 h-4 text-[var(--role-accent)] shrink-0" />
                        <span>
                            {t("reviews.ownerCannotReviewNotice") ||
                                "Proprietarii nu pot evalua propriul spațiu sau serviciu."}
                        </span>
                    </div>
                ) : (
                    <div className="flex items-start gap-2.5 text-xs text-gray-600" data-review-gate="no-reservation">
                        <ShieldCheck className="w-4 h-4 text-[var(--role-accent)] mt-0.5 shrink-0" />
                        <div>
                            <p className="font-bold text-[#111827]">
                                {t("reviews.onlyReservedTitle") || "Recenzii verificate prin rezervare"}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                                {t("reviews.onlyReservedUsersNotice") ||
                                    "Doar utilizatorii autentificați care au rezervat acest spațiu sau serviciu pot acorda recenzii."}
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* Individual Verified Reviews (Legacy layout only) */}
            {!isCollapsibleLayout && reviews.length > 0 && (
                <div className="space-y-3 pt-2">
                    <h4 className="text-sm font-bold text-[#111827]">
                        {t("reviews.recentListTitle") || "Recenzii recente de la clienți"} ({reviews.length})
                    </h4>
                    <div className="space-y-3">
                        {reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="p-4 rounded-2xl border border-[#E2E8F0] bg-white space-y-2"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-full bg-[var(--role-accent-tint)] text-[var(--role-accent)] font-black text-xs flex items-center justify-center">
                                            {(rev.author?.name?.[0] || "U").toUpperCase()}
                                        </div>
                                        <div>
                                            <div className="text-xs font-bold text-[#111827]">
                                                {rev.author?.name || t("renter.roleBadge") || "Client"}
                                            </div>
                                            <div className="text-[10px] text-gray-400">
                                                {new Date(rev.createdAt).toLocaleDateString()}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <StarRowDisplay value={rev.rating} />
                                        <span className="text-xs font-black text-[#111827]">{rev.rating}/5</span>
                                    </div>
                                </div>

                                {rev.comment && (
                                    <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                                        {rev.comment}
                                    </p>
                                )}

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {REVIEW_PARAMETERS.map((param) => {
                                        const pScore = (rev as any)[param.field] ?? rev.rating;
                                        return (
                                            <span
                                                key={param.key}
                                                className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-semibold text-gray-600"
                                            >
                                                {t(param.shortTitleKey) || param.defaultShortTitle}: {pScore}★
                                            </span>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
