import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import {
    computeSpaceRatingSummary,
    filterReviewsForListing,
    SpaceRatingSummary,
} from "@/lib/review-utils";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";

export const dynamic = "force-dynamic";

export interface TopCategoryReviewItem {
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

export interface CategoryTopReviewsGroup {
    categoryId: string;
    rawCategory: string;
    count: number;
    items: TopCategoryReviewItem[];
}

function stripDiacritics(input: string): string {
    return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeSpaceCategory(raw: string): string {
    const norm = stripDiacritics(raw.trim().toLowerCase());
    if (norm === "hotel" || norm.includes("hotel")) return "hotel";
    if (norm === "sports_ground" || norm.includes("sports ground") || norm.includes("teren")) return "sports_ground";
    if (norm === "house_swap" || norm.includes("house swap") || norm.includes("apartment") || norm.includes("apartament") || norm.includes("schimb")) return "house_swap";
    if (norm === "others" || norm === "other" || norm === "altele") return "others";
    if (norm === "cocina" || norm.includes("kitchen") || norm.includes("bucatari")) return "cocina";
    if (norm === "coworking" || norm.includes("birou") || norm.includes("office")) return "coworking";
    if (norm === "estudio" || norm.includes("studio")) return "estudio";
    if (norm === "sala" || norm.includes("sali & evenimente") || norm.includes("rooms")) return "sala";
    if (norm === "gimnasio" || norm.includes("gym") || norm.includes("sport") || norm.includes("fitness")) return "gimnasio";
    if (norm === "terraza" || norm.includes("terrace") || norm.includes("terase")) return "terraza";
    if (norm === "eventos" || norm.includes("evenimente private") || norm.includes("private events")) return "eventos";
    if (norm === "yoga" || norm.includes("meditat")) return "yoga";
    if (norm === "fotografia" || norm.includes("photography") || norm.includes("productie")) return "fotografia";
    if (norm === "taller" || norm.includes("workshop") || norm.includes("ateliere")) return "taller";
    return norm || "others";
}

function normalizeServiceCategory(raw: string): string {
    const norm = stripDiacritics(raw.trim().toLowerCase());
    if (norm.includes("curat") || norm.includes("clean") || norm.includes("igieniz")) return "curatenie";
    if (norm.includes("catering") || norm.includes("coffee")) return "catering";
    if (norm.includes("echipament") || norm.includes("suport tehnic") || norm.includes("asistent") || norm.includes("it")) return "echipamente";
    if (norm.includes("foto") || norm.includes("video")) return "fotografie";
    if (norm.includes("sonor") || norm.includes("sound") || norm.includes("dj") || norm.includes("audio")) return "sonorizare";
    if (norm.includes("proiect") || norm.includes("led")) return "proiectoare";
    if (norm.includes("securit") || norm.includes("security") || norm.includes("acces")) return "securitate";
    if (norm.includes("bar") || norm.includes("barista")) return "bar";
    if (norm.includes("decor") || norm.includes("flori") || norm.includes("aranj")) return "decor";
    if (norm.includes("hostess") || norm.includes("oaspet")) return "hostess";
    return norm || "other_service";
}

export async function GET() {
    try {
        const listings = await prisma.space.findMany({
            where: { active: true },
            select: {
                id: true,
                ownerId: true,
                createdAt: true,
                name: true,
                city: true,
                district: true,
                category: true,
                serviceCategory: true,
                isService: true,
                hourlyRate: true,
                platformFeePercent: true,
                reviews: {
                    orderBy: { createdAt: "desc" },
                    select: {
                        authorId: true,
                        rating: true,
                        accuracyRating: true,
                        cleanlinessRating: true,
                        communicationRating: true,
                        locationRating: true,
                        valueRating: true,
                        comment: true,
                        author: { select: { name: true } },
                        booking: {
                            select: {
                                id: true,
                                renterId: true,
                                status: true,
                                accessCode: true,
                            },
                        },
                    },
                },
            },
        });

        const photoMap = await fetchSafePhotosBySpaceIds(
            listings.map((l) => l.id),
            { firstOnly: true }
        );

        const spaceGroups = new Map<string, CategoryTopReviewsGroup>();
        const serviceGroups = new Map<string, CategoryTopReviewsGroup>();

        for (const item of listings) {
            const isService = Boolean(item.isService);
            const rawCat = isService
                ? (item.serviceCategory || item.category || "Servicii")
                : (item.category || "others");
            const categoryId = isService
                ? normalizeServiceCategory(rawCat)
                : normalizeSpaceCategory(rawCat);

            const publishedReviews = filterReviewsForListing(item.reviews, {
                createdAt: item.createdAt,
                ownerId: item.ownerId,
            });
            const ratingSummary = computeSpaceRatingSummary(item.id, publishedReviews, {
                createdAt: item.createdAt,
                ownerId: item.ownerId,
            });
            const reviewWithComment = publishedReviews.find((r) => r.comment && r.comment.trim().length > 0);

            const entry: TopCategoryReviewItem = {
                spaceId: item.id,
                name: item.name,
                city: item.city,
                district: item.district,
                category: categoryId,
                rawCategory: rawCat,
                isService,
                photoUrl: photoMap.get(item.id)?.[0]?.url ?? null,
                customerHourlyRate: calculateSpaceCustomerPrice(item.hourlyRate, isService, item.platformFeePercent),
                ratingSummary,
                latestComment: reviewWithComment?.comment?.trim() || null,
                latestAuthorName: reviewWithComment?.author?.name || null,
            };

            const targetMap = isService ? serviceGroups : spaceGroups;
            const existing = targetMap.get(categoryId);
            if (existing) {
                existing.count += 1;
                existing.items.push(entry);
            } else {
                targetMap.set(categoryId, {
                    categoryId,
                    rawCategory: rawCat,
                    count: 1,
                    items: [entry],
                });
            }
        }

        const finalizeGroups = (map: Map<string, CategoryTopReviewsGroup>) =>
            Array.from(map.values())
                .map((group) => ({
                    ...group,
                    items: group.items
                        .sort((a, b) => {
                            if (b.ratingSummary.averageRating !== a.ratingSummary.averageRating) {
                                return b.ratingSummary.averageRating - a.ratingSummary.averageRating;
                            }
                            if (b.ratingSummary.reviewCount !== a.ratingSummary.reviewCount) {
                                return b.ratingSummary.reviewCount - a.ratingSummary.reviewCount;
                            }
                            return a.name.localeCompare(b.name);
                        })
                        .slice(0, 10),
                }))
                .sort((a, b) => b.count - a.count);

        return NextResponse.json(
            {
                spaceCategories: finalizeGroups(spaceGroups),
                serviceCategories: finalizeGroups(serviceGroups),
            },
            {
                headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
            }
        );
    } catch (error) {
        console.error("GET /api/reviews/top-by-category error:", error);
        return NextResponse.json(
            { spaceCategories: [], serviceCategories: [] },
            { status: 500 }
        );
    }
}
