export type ReviewParameterKey =
    | "accuracy"
    | "cleanliness"
    | "communication"
    | "location"
    | "value";

export interface ReviewParameterDefinition {
    key: ReviewParameterKey;
    field:
        | "accuracyRating"
        | "cleanlinessRating"
        | "communicationRating"
        | "locationRating"
        | "valueRating";
    titleKey: string;
    shortTitleKey: string;
    descKey: string;
    defaultTitle: string;
    defaultShortTitle: string;
    defaultDesc: string;
}

export const REVIEW_PARAMETERS: ReviewParameterDefinition[] = [
    {
        key: "accuracy",
        field: "accuracyRating",
        titleKey: "reviews.param.accuracy.title",
        shortTitleKey: "reviews.param.accuracy.short",
        descKey: "reviews.param.accuracy.desc",
        defaultTitle: "Accuracy of Listing",
        defaultShortTitle: "Accuracy",
        defaultDesc: "Did the property match the photos, description, amenities, and expectations?",
    },
    {
        key: "cleanliness",
        field: "cleanlinessRating",
        titleKey: "reviews.param.cleanliness.title",
        shortTitleKey: "reviews.param.cleanliness.short",
        descKey: "reviews.param.cleanliness.desc",
        defaultTitle: "Cleanliness & Condition",
        defaultShortTitle: "Cleanliness",
        defaultDesc: "Was the space clean, well-maintained, and in good condition upon arrival?",
    },
    {
        key: "communication",
        field: "communicationRating",
        titleKey: "reviews.param.communication.title",
        shortTitleKey: "reviews.param.communication.short",
        descKey: "reviews.param.communication.desc",
        defaultTitle: "Host/Landlord Communication",
        defaultShortTitle: "Host Communication",
        defaultDesc: "Was the host responsive, helpful, and easy to communicate with before and during the rental?",
    },
    {
        key: "location",
        field: "locationRating",
        titleKey: "reviews.param.location.title",
        shortTitleKey: "reviews.param.location.short",
        descKey: "reviews.param.location.desc",
        defaultTitle: "Location & Accessibility",
        defaultShortTitle: "Location & Access",
        defaultDesc: "How convenient was the location regarding transport, safety, nearby services, and attractions?",
    },
    {
        key: "value",
        field: "valueRating",
        titleKey: "reviews.param.value.title",
        shortTitleKey: "reviews.param.value.short",
        descKey: "reviews.param.value.desc",
        defaultTitle: "Value for Money",
        defaultShortTitle: "Value",
        defaultDesc: "Did the quality of the property and experience justify the price paid?",
    },
];

export interface ReviewRecordLike {
    rating: number;
    accuracyRating?: number | null;
    cleanlinessRating?: number | null;
    communicationRating?: number | null;
    locationRating?: number | null;
    valueRating?: number | null;
    authorId?: string | null;
    comment?: string | null;
    booking?: {
        id?: string;
        renterId?: string | null;
        status?: string | null;
        accessCode?: string | null;
    } | null;
}

export interface SpaceRatingSummary {
    averageRating: number;
    reviewCount: number;
    isSeededInitial: boolean;
    strictRealReviewsOnly?: boolean;
    parameters: Record<ReviewParameterKey, number>;
}

/**
 * Cutoff date covering the last 2 created spaces ("Casa cea impunatoare" 2026-12-20,
 * "Casa de placinte" 2026-12-21) and every space & service created from now on.
 * Legacy listings created before this date keep their existing display behavior.
 */
export const STRICT_VERIFIED_AND_REVIEWS_CUTOFF = new Date("2026-12-20T00:00:00.000Z");

export const MIN_CONFIRMED_RESERVATIONS_FOR_VERIFIED = 2;

export function usesStrictVerifiedAndReviewsRule(createdAt?: Date | string | null): boolean {
    if (!createdAt) return false;
    const d = createdAt instanceof Date ? createdAt : new Date(createdAt);
    if (Number.isNaN(d.getTime())) return false;
    return d.getTime() >= STRICT_VERIFIED_AND_REVIEWS_CUTOFF.getTime();
}

export function countConfirmedReservations(
    bookings?: Array<{ status?: string | null; accessCode?: string | null }> | null
): number {
    if (!bookings || bookings.length === 0) return 0;
    return bookings.filter(
        (b) =>
            (b.status === "CONFIRMED" || b.status === "COMPLETED") &&
            b.accessCode !== "OWNER_BLOCK"
    ).length;
}

function isValidFiveStarParam(val: unknown): boolean {
    const n = Number(val);
    return Number.isInteger(n) && n >= 1 && n <= 5;
}

/**
 * Strictly validates that a review meets all publishing rules for new spaces & services:
 * - Written by a logged-in user (authorId present)
 * - Author is not the listing owner
 * - Linked to a real CONFIRMED or COMPLETED booking made by that author (excluding OWNER_BLOCK)
 * - Scores all 5 parameters as integers 1-5 plus optional comment up to 1,500 chars
 */
export function isStrictEligiblePublishedReview(
    review: ReviewRecordLike,
    ownerId?: string | null
): boolean {
    if (!review.authorId) return false;
    if (ownerId && review.authorId === ownerId) return false;

    const booking = review.booking;
    if (!booking) return false;
    if (booking.renterId && booking.renterId !== review.authorId) return false;
    if (booking.status !== "CONFIRMED" && booking.status !== "COMPLETED") return false;
    if (booking.accessCode === "OWNER_BLOCK") return false;

    if (
        !isValidFiveStarParam(review.accuracyRating) ||
        !isValidFiveStarParam(review.cleanlinessRating) ||
        !isValidFiveStarParam(review.communicationRating) ||
        !isValidFiveStarParam(review.locationRating) ||
        !isValidFiveStarParam(review.valueRating)
    ) {
        return false;
    }

    if (typeof review.comment === "string" && review.comment.length > 1500) {
        return false;
    }

    return true;
}

export function filterReviewsForListing<T extends ReviewRecordLike>(
    reviews: T[] | null | undefined,
    options?: { createdAt?: Date | string | null; ownerId?: string | null }
): T[] {
    if (!reviews || reviews.length === 0) return [];
    if (!usesStrictVerifiedAndReviewsRule(options?.createdAt)) {
        return reviews;
    }
    return reviews.filter((r) => isStrictEligiblePublishedReview(r, options?.ownerId));
}

function hashSeed(input: string, salt: number): number {
    let hash = (2166136261 ^ salt) >>> 0;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash;
}

/**
 * Generates deterministic initial display ratings in [3.0, 5.0] per space/service
 * for legacy listings created before STRICT_VERIFIED_AND_REVIEWS_CUTOFF.
 */
export function getSeededInitialRatings(spaceId: string): SpaceRatingSummary {
    const safeId = spaceId || "default-space";
    const steps = 21; // 3.0 to 5.0 in 0.1 increments
    const params: Record<ReviewParameterKey, number> = {
        accuracy: Number((3 + (hashSeed(safeId, 11) % steps) * 0.1).toFixed(1)),
        cleanliness: Number((3 + (hashSeed(safeId, 23) % steps) * 0.1).toFixed(1)),
        communication: Number((3 + (hashSeed(safeId, 37) % steps) * 0.1).toFixed(1)),
        location: Number((3 + (hashSeed(safeId, 53) % steps) * 0.1).toFixed(1)),
        value: Number((3 + (hashSeed(safeId, 71) % steps) * 0.1).toFixed(1)),
    };

    const sum =
        params.accuracy +
        params.cleanliness +
        params.communication +
        params.location +
        params.value;

    const averageRating = Number(Math.min(5, Math.max(3, sum / 5)).toFixed(1));

    return {
        averageRating,
        reviewCount: 0,
        isSeededInitial: true,
        strictRealReviewsOnly: false,
        parameters: params,
    };
}

export function getEmptyRealOnlyRatings(): SpaceRatingSummary {
    return {
        averageRating: 0,
        reviewCount: 0,
        isSeededInitial: false,
        strictRealReviewsOnly: true,
        parameters: {
            accuracy: 0,
            cleanliness: 0,
            communication: 0,
            location: 0,
            value: 0,
        },
    };
}

export function computeSpaceRatingSummary(
    spaceId: string,
    reviews?: ReviewRecordLike[] | null,
    options?: { createdAt?: Date | string | null; ownerId?: string | null; strictRealOnly?: boolean }
): SpaceRatingSummary {
    const strict =
        Boolean(options?.strictRealOnly) ||
        usesStrictVerifiedAndReviewsRule(options?.createdAt);

    const eligibleReviews =
        strict && options?.ownerId !== undefined
            ? filterReviewsForListing(reviews, options)
            : reviews || [];

    if (eligibleReviews.length === 0) {
        return strict ? getEmptyRealOnlyRatings() : getSeededInitialRatings(spaceId);
    }

    const totals: Record<ReviewParameterKey, number> = {
        accuracy: 0,
        cleanliness: 0,
        communication: 0,
        location: 0,
        value: 0,
    };
    let overallSum = 0;

    for (const r of eligibleReviews) {
        const fallback = Math.min(5, Math.max(1, Number(r.rating) || 5));
        const acc = Math.min(5, Math.max(1, Number(r.accuracyRating ?? fallback)));
        const clean = Math.min(5, Math.max(1, Number(r.cleanlinessRating ?? fallback)));
        const comm = Math.min(5, Math.max(1, Number(r.communicationRating ?? fallback)));
        const loc = Math.min(5, Math.max(1, Number(r.locationRating ?? fallback)));
        const val = Math.min(5, Math.max(1, Number(r.valueRating ?? fallback)));

        totals.accuracy += acc;
        totals.cleanliness += clean;
        totals.communication += comm;
        totals.location += loc;
        totals.value += val;
        overallSum += (acc + clean + comm + loc + val) / 5;
    }

    const count = eligibleReviews.length;
    return {
        averageRating: Number((overallSum / count).toFixed(1)),
        reviewCount: count,
        isSeededInitial: false,
        strictRealReviewsOnly: strict,
        parameters: {
            accuracy: Number((totals.accuracy / count).toFixed(1)),
            cleanliness: Number((totals.cleanliness / count).toFixed(1)),
            communication: Number((totals.communication / count).toFixed(1)),
            location: Number((totals.location / count).toFixed(1)),
            value: Number((totals.value / count).toFixed(1)),
        },
    };
}
