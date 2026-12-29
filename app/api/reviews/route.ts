import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    computeSpaceRatingSummary,
    filterReviewsForListing,
    usesStrictVerifiedAndReviewsRule,
} from "@/lib/review-utils";
import * as z from "zod";

export const dynamic = "force-dynamic";

const fiveParamSchema = z.object({
    bookingId: z.string().optional(),
    spaceId: z.string().optional(),
    accuracyRating: z.coerce.number().int().min(1).max(5),
    cleanlinessRating: z.coerce.number().int().min(1).max(5),
    communicationRating: z.coerce.number().int().min(1).max(5),
    locationRating: z.coerce.number().int().min(1).max(5),
    valueRating: z.coerce.number().int().min(1).max(5),
    comment: z.string().max(1500).optional(),
    type: z.enum(["renter_to_space", "renter_to_service"]).optional(),
});

const legacyReviewSchema = z.object({
    bookingId: z.string().optional(),
    spaceId: z.string().optional(),
    subjectId: z.string(),
    rating: z.coerce.number().min(1).max(5),
    comment: z.string().max(1500).optional(),
    type: z.enum([
        "renter_to_space",
        "owner_to_renter",
        "owner_to_cleaner",
        "cleaner_to_renter",
        "renter_to_app",
    ]),
});

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    const sessionUserId = (session?.user as any)?.id as string | undefined;

    if (!session || !sessionUserId) {
        return NextResponse.json(
            { message: "Authentication required to leave a review." },
            { status: 401 }
        );
    }

    try {
        const json = await req.json();

        // Modern 5-parameter space / service review flow
        if (json.accuracyRating !== undefined || json.spaceId) {
            const parsed = fiveParamSchema.safeParse(json);
            if (!parsed.success) {
                return NextResponse.json(
                    { message: parsed.error.issues[0]?.message || "Invalid review parameters (1-5 stars required)." },
                    { status: 422 }
                );
            }

            const body = parsed.data;
            let resolvedSpaceId = body.spaceId;
            if (!resolvedSpaceId && body.bookingId) {
                const bookingRef = await prisma.booking.findUnique({
                    where: { id: body.bookingId },
                    select: { spaceId: true },
                });
                resolvedSpaceId = bookingRef?.spaceId;
            }
            if (!resolvedSpaceId) {
                return NextResponse.json({ message: "Space or service ID is required." }, { status: 422 });
            }

            const space = await prisma.space.findUnique({
                where: { id: resolvedSpaceId },
                select: { id: true, ownerId: true, isService: true, createdAt: true },
            });

            if (!space) {
                return NextResponse.json({ message: "Space or service not found." }, { status: 404 });
            }

            if (space.ownerId === sessionUserId) {
                return NextResponse.json(
                    { message: "Owners cannot review their own listing." },
                    { status: 403 }
                );
            }

            // Strictly require a real CONFIRMED or COMPLETED booking made by this logged-in user
            const userBookings = await prisma.booking.findMany({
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

            if (userBookings.length === 0) {
                return NextResponse.json(
                    { message: "Only logged-in users who reserved this space or service can leave a review." },
                    { status: 403 }
                );
            }

            let targetBooking = body.bookingId
                ? userBookings.find((b) => b.id === body.bookingId)
                : userBookings.find((b) => b.reviews.length === 0) || userBookings[0];

            if (!targetBooking) {
                return NextResponse.json(
                    { message: "Booking not found for this user and listing." },
                    { status: 403 }
                );
            }

            if (targetBooking.reviews.length > 0) {
                return NextResponse.json(
                    { message: "You have already reviewed this reservation." },
                    { status: 409 }
                );
            }

            const avgNumeric =
                (body.accuracyRating +
                    body.cleanlinessRating +
                    body.communicationRating +
                    body.locationRating +
                    body.valueRating) /
                5;

            const review = await prisma.review.create({
                data: {
                    authorId: sessionUserId,
                    subjectId: space.ownerId,
                    spaceId: space.id,
                    bookingId: targetBooking.id,
                    rating: Math.round(avgNumeric),
                    accuracyRating: body.accuracyRating,
                    cleanlinessRating: body.cleanlinessRating,
                    communicationRating: body.communicationRating,
                    locationRating: body.locationRating,
                    valueRating: body.valueRating,
                    comment: body.comment?.trim() || null,
                    type: space.isService ? "renter_to_service" : "renter_to_space",
                },
                include: {
                    author: { select: { id: true, name: true, image: true } },
                },
            });

            const allSpaceReviews = await prisma.review.findMany({
                where: { spaceId: space.id },
                select: {
                    authorId: true,
                    comment: true,
                    rating: true,
                    accuracyRating: true,
                    cleanlinessRating: true,
                    communicationRating: true,
                    locationRating: true,
                    valueRating: true,
                    booking: {
                        select: {
                            id: true,
                            renterId: true,
                            status: true,
                            accessCode: true,
                        },
                    },
                },
            });
            const publishedSpaceReviews = filterReviewsForListing(allSpaceReviews, {
                createdAt: space.createdAt,
                ownerId: space.ownerId,
            });
            const summary = computeSpaceRatingSummary(space.id, publishedSpaceReviews, {
                createdAt: space.createdAt,
                ownerId: space.ownerId,
            });

            return NextResponse.json({ review, summary });
        }

        // H2-09 fix: Require a verified bookingId belonging to the logged-in user (no unverified/duplicate/self reviews)
        const legacyBody = legacyReviewSchema.parse(json);
        if (!legacyBody.bookingId) {
            return NextResponse.json(
                { message: "A verified confirmed booking is required to submit a review." },
                { status: 403 }
            );
        }

        const booking = await prisma.booking.findUnique({
            where: { id: legacyBody.bookingId },
            select: {
                id: true,
                spaceId: true,
                renterId: true,
                status: true,
                accessCode: true,
                space: { select: { ownerId: true, createdAt: true } },
                reviews: { where: { authorId: sessionUserId }, select: { id: true } },
            },
        });
        if (!booking || booking.renterId !== sessionUserId) {
            return NextResponse.json(
                { message: "Only users who reserved this listing can submit a review." },
                { status: 403 }
            );
        }
        if (booking.space.ownerId === sessionUserId) {
            return NextResponse.json(
                { message: "Owners cannot review their own listing." },
                { status: 403 }
            );
        }
        if (!["CONFIRMED", "COMPLETED"].includes(booking.status) || booking.accessCode === "OWNER_BLOCK") {
            return NextResponse.json(
                { message: "Only confirmed or completed bookings can be reviewed." },
                { status: 403 }
            );
        }
        if (booking.reviews.length > 0) {
            return NextResponse.json(
                { message: "You have already submitted a review for this booking." },
                { status: 409 }
            );
        }
        const resolvedSpaceId = booking.spaceId;

        if (usesStrictVerifiedAndReviewsRule(booking.space.createdAt)) {
            return NextResponse.json(
                { message: "All 5 rating parameters (1-5 stars) and a confirmed booking are required to review this listing." },
                { status: 422 }
            );
        }

        const clamped = Math.min(5, Math.max(1, Math.round(legacyBody.rating)));
        const review = await prisma.review.create({
            data: {
                authorId: sessionUserId,
                subjectId: booking.space.ownerId,
                spaceId: resolvedSpaceId,
                bookingId: legacyBody.bookingId,
                rating: clamped,
                accuracyRating: clamped,
                cleanlinessRating: clamped,
                communicationRating: clamped,
                locationRating: clamped,
                valueRating: clamped,
                comment: legacyBody.comment?.trim() || null,
                type: legacyBody.type,
            },
        });

        return NextResponse.json(review);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ message: error.issues[0]?.message || "Invalid input" }, { status: 422 });
        }
        console.error("POST /api/reviews error:", error);
        return NextResponse.json({ message: "Failed to save review" }, { status: 500 });
    }
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const spaceId = searchParams.get("spaceId");

    try {
        if (userId) {
            const reviews = await prisma.review.findMany({
                where: { subjectId: userId },
                include: { author: { select: { id: true, name: true, image: true } } },
                orderBy: { createdAt: "desc" },
            });
            return NextResponse.json(reviews);
        }

        if (spaceId) {
            const [space, reviews, session] = await Promise.all([
                prisma.space.findUnique({
                    where: { id: spaceId },
                    select: { id: true, ownerId: true, isService: true, createdAt: true },
                }),
                prisma.review.findMany({
                    where: { spaceId },
                    include: {
                        author: { select: { id: true, name: true, image: true } },
                        booking: { select: { id: true, renterId: true, status: true, accessCode: true } },
                    },
                    orderBy: { createdAt: "desc" },
                }),
                getServerSession(authOptions),
            ]);

            if (!space) {
                return NextResponse.json({ message: "Not found" }, { status: 404 });
            }

            const publishedReviews = filterReviewsForListing(reviews, {
                createdAt: space.createdAt,
                ownerId: space.ownerId,
            });
            const summary = computeSpaceRatingSummary(spaceId, publishedReviews, {
                createdAt: space.createdAt,
                ownerId: space.ownerId,
            });
            const sessionUserId = (session?.user as any)?.id as string | undefined;

            let eligibility: {
                isLoggedIn: boolean;
                canReview: boolean;
                reason: "not_logged_in" | "is_owner" | "no_reservation" | "already_reviewed" | "eligible";
                eligibleBookingId: string | null;
            } = {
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
                            spaceId,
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

            return NextResponse.json({
                summary,
                reviews: publishedReviews.map(({ booking: _booking, ...rest }) => rest),
                eligibility,
            });
        }

        return NextResponse.json({ message: "Missing userId or spaceId" }, { status: 400 });
    } catch (error) {
        console.error("GET /api/reviews error:", error);
        return NextResponse.json({ message: "Internal Error" }, { status: 500 });
    }
}
