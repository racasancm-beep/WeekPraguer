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
}

export interface SpaceRatingSummary {
    averageRating: number;
    reviewCount: number;
    isSeededInitial: boolean;
    parameters: Record<ReviewParameterKey, number>;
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
 * so listings without user reviews yet start cleanly in the 3–5 star display range.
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
        parameters: params,
    };
}

export function computeSpaceRatingSummary(
    spaceId: string,
    reviews?: ReviewRecordLike[] | null
): SpaceRatingSummary {
    if (!reviews || reviews.length === 0) {
        return getSeededInitialRatings(spaceId);
    }

    const totals: Record<ReviewParameterKey, number> = {
        accuracy: 0,
        cleanliness: 0,
        communication: 0,
        location: 0,
        value: 0,
    };
    let overallSum = 0;

    for (const r of reviews) {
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

    const count = reviews.length;
    return {
        averageRating: Number((overallSum / count).toFixed(1)),
        reviewCount: count,
        isSeededInitial: false,
        parameters: {
            accuracy: Number((totals.accuracy / count).toFixed(1)),
            cleanliness: Number((totals.cleanliness / count).toFixed(1)),
            communication: Number((totals.communication / count).toFixed(1)),
            location: Number((totals.location / count).toFixed(1)),
            value: Number((totals.value / count).toFixed(1)),
        },
    };
}
