import { cache } from "react";
import { prisma } from "@/lib/prisma";
import {
    computeSpaceRatingSummary,
    countConfirmedReservations,
    filterReviewsForListing,
    SpaceRatingSummary,
} from "@/lib/review-utils";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";
import { extractSpaceIdFromSlugSegment } from "@/lib/seo";

export interface SpaceReviewAuthor {
    id?: string;
    name?: string | null;
    image?: string | null;
}

export interface SpaceReviewEntry {
    id: string;
    rating: number;
    accuracyRating?: number | null;
    cleanlinessRating?: number | null;
    communicationRating?: number | null;
    locationRating?: number | null;
    valueRating?: number | null;
    comment?: string | null;
    createdAt: string;
    author?: SpaceReviewAuthor | null;
}

export interface SpaceReviewEligibility {
    isLoggedIn: boolean;
    canReview: boolean;
    reason: "not_logged_in" | "is_owner" | "no_reservation" | "already_reviewed" | "eligible";
    eligibleBookingId: string | null;
}

export interface InitialSpaceReviewData {
    summary: SpaceRatingSummary;
    reviews: SpaceReviewEntry[];
    eligibility: SpaceReviewEligibility;
}

export interface SerializedSpaceBooking {
    id: string;
    startTime: string;
    endTime: string;
    isHourly: boolean;
    accessCode: string | null;
    status: string;
    totalPrice: number;
}

export interface SerializedSpaceDetailed {
    id: string;
    ownerId?: string;
    owner?: {
        id: string;
        name?: string | null;
        email?: string | null;
    } | null;
    name: string;
    description: string;
    city: string;
    district?: string | null;
    address: string;
    category?: string;
    listingType?: string;
    isService?: boolean;
    serviceCategory?: string | null;
    availableHours?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    size: number;
    capacity: number;
    officeCount?: number;
    hourlyRate: number;
    dailyRate: number;
    weekendRate: number;
    platformFeePercent?: number;
    bookingMode?: string;
    prepBufferMinutes?: number;
    hasFlexiblePolicy?: boolean;
    priceFlexible?: number | null;
    hasModeratePolicy?: boolean;
    priceModerate?: number | null;
    hasNonRefundablePolicy?: boolean;
    priceNonRefundable?: number | null;
    ratingSummary?: SpaceRatingSummary;
    confirmedBookingsCount?: number;
    hasWifi: boolean;
    hasAC: boolean;
    hasKitchen: boolean;
    hasParking: boolean;
    hasProjector: boolean;
    selfCleaning?: boolean;
    active?: boolean;
    isClean?: boolean;
    accessCode?: string | null;
    reminder24hTemplate?: string | null;
    reminder12hTemplate?: string | null;
    amenitiesList: string;
    createdAt: string;
    updatedAt: string;
    photos: { id?: string; url: string }[];
    bookings?: SerializedSpaceBooking[];
}

export interface SpaceDetailPageData {
    space: SerializedSpaceDetailed;
    reviewData: InitialSpaceReviewData;
}

const getBaseSpaceWithSafePhotos = cache(async (id: string) => {
    const [space, photoMap] = await Promise.all([
        prisma.space.findUnique({
            where: { id },
            include: {
                owner: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                reviews: {
                    include: {
                        author: {
                            select: {
                                id: true,
                                name: true,
                                image: true,
                            },
                        },
                        booking: {
                            select: {
                                id: true,
                                renterId: true,
                                status: true,
                                accessCode: true,
                            },
                        },
                    },
                    orderBy: { createdAt: "desc" },
                },
                bookings: {
                    where: {
                        status: { in: ["CONFIRMED", "PENDING", "COMPLETED"] },
                    },
                    orderBy: {
                        startTime: "asc",
                    },
                    select: {
                        id: true,
                        startTime: true,
                        endTime: true,
                        isHourly: true,
                        accessCode: true,
                        status: true,
                        totalPrice: true,
                    },
                },
            },
        }),
        fetchSafePhotosBySpaceIds([id]),
    ]);

    if (!space) return null;
    return {
        space,
        photos: photoMap.get(id) || [],
    };
});

export async function getSpaceMetadataInfo(id: string) {
    const data = await getBaseSpaceWithSafePhotos(id);
    if (!data) return null;
    const { space, photos } = data;
    return {
        id: space.id,
        slug: (space as any).slug ?? null,
        name: space.name,
        description: space.description,
        city: space.city,
        district: space.district,
        hourlyRate: space.hourlyRate,
        isService: space.isService,
        platformFeePercent: space.platformFeePercent,
        photos: photos.slice(0, 1).map((p) => ({ url: p.url })),
    };
}

export async function resolveSpaceByCityAndSlug(city: string, slugSegment: string): Promise<{
    id: string;
    slug: string | null;
} | null> {
    const fullSlug = `${city}/${slugSegment}`;
    const byExactSlug = await prisma.space.findUnique({
        where: { slug: fullSlug },
        select: { id: true, slug: true },
    });
    if (byExactSlug) return byExactSlug;

    const extractedId = extractSpaceIdFromSlugSegment(slugSegment);
    if (!extractedId) return null;

    const byId = await prisma.space.findUnique({
        where: { id: extractedId },
        select: { id: true, slug: true },
    });
    return byId;
}

export async function getSpaceDetailForPage(
    id: string,
    session: any
): Promise<SpaceDetailPageData | null> {
    const base = await getBaseSpaceWithSafePhotos(id);
    if (!base) return null;
    const { space, photos } = base;

    const sessionUserId = (session?.user as any)?.id as string | undefined;
    const sessionUserRole = (session?.user as any)?.role;
    const sessionEmail = session?.user?.email?.trim().toLowerCase();

    const isOwnerOrAdmin =
        sessionUserRole === "ADMIN" ||
        Boolean(
            sessionUserId &&
                (space.ownerId === sessionUserId ||
                    (sessionEmail && space.owner?.email?.trim().toLowerCase() === sessionEmail))
        );

    const publishedReviews = filterReviewsForListing(space.reviews, {
        createdAt: space.createdAt,
        ownerId: space.ownerId,
    });
    const ratingSummary = computeSpaceRatingSummary(space.id, publishedReviews, {
        createdAt: space.createdAt,
        ownerId: space.ownerId,
    });
    const confirmedBookingsCount = countConfirmedReservations(space.bookings);

    let eligibility: SpaceReviewEligibility = {
        isLoggedIn: Boolean(sessionUserId),
        canReview: false,
        reason: "not_logged_in",
        eligibleBookingId: null,
    };

    if (sessionUserId) {
        if (space.ownerId === sessionUserId) {
            eligibility = {
                isLoggedIn: true,
                canReview: false,
                reason: "is_owner",
                eligibleBookingId: null,
            };
        } else {
            const qualifyingBookings = await prisma.booking.findMany({
                where: {
                    spaceId: space.id,
                    renterId: sessionUserId,
                    status: { in: ["CONFIRMED", "COMPLETED"] },
                    OR: [{ accessCode: null }, { accessCode: { not: "OWNER_BLOCK" } }],
                },
                include: {
                    reviews: {
                        where: { authorId: sessionUserId },
                        select: { id: true },
                    },
                },
                orderBy: { createdAt: "desc" },
            });

            if (qualifyingBookings.length === 0) {
                eligibility = {
                    isLoggedIn: true,
                    canReview: false,
                    reason: "no_reservation",
                    eligibleBookingId: null,
                };
            } else {
                const unreviewed = qualifyingBookings.find((b) => b.reviews.length === 0);
                if (unreviewed) {
                    eligibility = {
                        isLoggedIn: true,
                        canReview: true,
                        reason: "eligible",
                        eligibleBookingId: unreviewed.id,
                    };
                } else {
                    eligibility = {
                        isLoggedIn: true,
                        canReview: false,
                        reason: "already_reviewed",
                        eligibleBookingId: null,
                    };
                }
            }
        }
    }

    const serializedReviews: SpaceReviewEntry[] = publishedReviews.map((rev) => ({
        id: rev.id,
        rating: rev.rating,
        accuracyRating: rev.accuracyRating,
        cleanlinessRating: rev.cleanlinessRating,
        communicationRating: rev.communicationRating,
        locationRating: rev.locationRating,
        valueRating: rev.valueRating,
        comment: rev.comment,
        createdAt: rev.createdAt.toISOString(),
        author: rev.author
            ? {
                  id: rev.author.id,
                  name: rev.author.name,
                  image: rev.author.image,
              }
            : null,
    }));

    const serializedSpace: SerializedSpaceDetailed = {
        id: space.id,
        ownerId: space.ownerId,
        owner: space.owner
            ? {
                  id: space.owner.id,
                  name: space.owner.name,
                  ...(isOwnerOrAdmin ? { email: space.owner.email } : {}),
              }
            : null,
        name: space.name,
        description: space.description,
        city: space.city,
        district: space.district,
        address: space.address,
        category: space.category ?? undefined,
        listingType: space.listingType,
        isService: space.isService,
        serviceCategory: space.serviceCategory,
        availableHours: space.availableHours,
        latitude: space.latitude,
        longitude: space.longitude,
        size: space.size,
        capacity: space.capacity,
        officeCount: space.officeCount ?? undefined,
        hourlyRate: space.hourlyRate,
        dailyRate: space.dailyRate,
        weekendRate: space.weekendRate,
        platformFeePercent: space.platformFeePercent,
        bookingMode: (space as any).bookingMode || "REQUEST_APPROVAL",
        prepBufferMinutes:
            (space as any).bookingMode === "INSTANT_BOOK"
                ? Math.min(720, Math.max(0, Number((space as any).prepBufferMinutes) || 0))
                : 0,
        hasFlexiblePolicy: space.hasFlexiblePolicy,
        priceFlexible: space.priceFlexible,
        hasModeratePolicy: space.hasModeratePolicy,
        priceModerate: space.priceModerate,
        hasNonRefundablePolicy: space.hasNonRefundablePolicy,
        priceNonRefundable: space.priceNonRefundable,
        ratingSummary,
        confirmedBookingsCount,
        hasWifi: space.hasWifi,
        hasAC: space.hasAC,
        hasKitchen: space.hasKitchen,
        hasParking: space.hasParking,
        hasProjector: space.hasProjector,
        selfCleaning: space.selfCleaning,
        active: space.active,
        isClean: space.isClean,
        accessCode: isOwnerOrAdmin ? space.accessCode : null,
        reminder24hTemplate: isOwnerOrAdmin ? space.reminder24hTemplate : null,
        reminder12hTemplate: isOwnerOrAdmin ? space.reminder12hTemplate : null,
        amenitiesList: space.amenitiesList ?? "[]",
        createdAt: space.createdAt.toISOString(),
        updatedAt: space.updatedAt.toISOString(),
        photos: photos.map((p) => ({
            id: p.id,
            url: p.url,
        })),
        bookings: space.bookings.map((b) => ({
            id: b.id,
            startTime: b.startTime.toISOString(),
            endTime: b.endTime.toISOString(),
            isHourly: b.isHourly,
            accessCode: isOwnerOrAdmin
                ? b.accessCode
                : b.accessCode === "OWNER_BLOCK"
                ? "OWNER_BLOCK"
                : null,
            status: b.status,
            totalPrice: b.totalPrice,
        })),
    };

    return {
        space: serializedSpace,
        reviewData: {
            summary: ratingSummary,
            reviews: serializedReviews,
            eligibility,
        },
    };
}
