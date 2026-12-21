import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import {
    computeSpaceRatingSummary,
    filterReviewsForListing,
} from "@/lib/review-utils";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";

export interface TopCategoryItem {
    id: string;
    rawCategory: string;
    count: number;
}

export interface TopCitySpaceItem {
    id: string;
    name: string;
    city: string;
    district: string | null;
    category: string | null;
    isService: boolean;
    serviceCategory: string | null;
    hourlyRate: number;
    customerHourlyRate: number;
    photoUrl: string | null;
    bookingsCount: number;
    avgRating: number | null;
    reviewsCount: number;
}

export interface TopCityItem {
    name: string;
    count: number;
    spaces: TopCitySpaceItem[];
}

export interface TopCategoriesPayload {
    spaceCategories: TopCategoryItem[];
    serviceCategories: TopCategoryItem[];
    topCities: TopCityItem[];
    totalActiveSpaces: number;
}

const CITY_DISPLAY_MAP: Record<string, string> = {
    bucuresti: "București",
    cluj: "Cluj-Napoca",
    "cluj-napoca": "Cluj-Napoca",
    timisoara: "Timișoara",
    iasi: "Iași",
    brasov: "Brașov",
    constanta: "Constanța",
    craiova: "Craiova",
    sibiu: "Sibiu",
    oradea: "Oradea",
    galati: "Galați",
    buzau: "Buzău",
    prague: "Prague",
    praha: "Prague",
    berlin: "Berlin",
    corbeanca: "Corbeanca",
};

function stripDiacritics(input: string): string {
    return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeCityDisplay(raw: string): { key: string; name: string } {
    const trimmed = raw.trim();
    const key = stripDiacritics(trimmed.toLowerCase());
    const name =
        CITY_DISPLAY_MAP[key] ||
        trimmed
            .split(/[\s-]+/)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(" ");
    return { key, name };
}

function normalizeSpaceCategory(raw: string): { id: string; rawCategory: string } {
    const trimmed = raw.trim();
    const norm = stripDiacritics(trimmed.toLowerCase());

    if (norm === "hotel" || norm.includes("hotel")) {
        return { id: "hotel", rawCategory: trimmed };
    }
    if (norm === "sports_ground" || norm.includes("sports ground") || norm.includes("teren")) {
        return { id: "sports_ground", rawCategory: trimmed };
    }
    if (
        norm === "house_swap" ||
        norm.includes("house swap") ||
        norm.includes("apartment") ||
        norm.includes("apartament") ||
        norm.includes("schimb")
    ) {
        return { id: "house_swap", rawCategory: trimmed };
    }
    if (norm === "others" || norm === "other" || norm === "altele") {
        return { id: "others", rawCategory: trimmed };
    }
    if (norm === "cocina" || norm.includes("kitchen") || norm.includes("bucatari")) {
        return { id: "cocina", rawCategory: trimmed };
    }
    if (norm === "coworking" || norm.includes("birou") || norm.includes("office")) {
        return { id: "coworking", rawCategory: trimmed };
    }
    if (norm === "estudio" || norm.includes("studio")) {
        return { id: "estudio", rawCategory: trimmed };
    }
    if (norm === "sala" || norm.includes("sali & evenimente") || norm.includes("rooms")) {
        return { id: "sala", rawCategory: trimmed };
    }
    if (norm === "gimnasio" || norm.includes("gym") || norm.includes("sport") || norm.includes("fitness")) {
        return { id: "gimnasio", rawCategory: trimmed };
    }
    if (norm === "terraza" || norm.includes("terrace") || norm.includes("terase")) {
        return { id: "terraza", rawCategory: trimmed };
    }
    if (norm === "eventos" || norm.includes("evenimente private") || norm.includes("private events")) {
        return { id: "eventos", rawCategory: trimmed };
    }
    if (norm === "yoga" || norm.includes("meditat")) {
        return { id: "yoga", rawCategory: trimmed };
    }
    if (norm === "fotografia" || norm.includes("photography") || norm.includes("productie")) {
        return { id: "fotografia", rawCategory: trimmed };
    }
    if (norm === "taller" || norm.includes("workshop") || norm.includes("ateliere")) {
        return { id: "taller", rawCategory: trimmed };
    }
    return { id: trimmed.toLowerCase(), rawCategory: trimmed };
}

function normalizeServiceCategory(raw: string): { id: string; rawCategory: string } {
    const trimmed = raw.trim();
    const norm = stripDiacritics(trimmed.toLowerCase());

    if (norm.includes("curat") || norm.includes("clean") || norm.includes("igieniz")) {
        return { id: "curatenie", rawCategory: trimmed };
    }
    if (norm.includes("catering") || norm.includes("coffee")) {
        return { id: "catering", rawCategory: trimmed };
    }
    if (norm.includes("echipament") || norm.includes("suport tehnic") || norm.includes("asistent") || norm.includes("it")) {
        return { id: "echipamente", rawCategory: trimmed };
    }
    if (norm.includes("foto") || norm.includes("video")) {
        return { id: "fotografie", rawCategory: trimmed };
    }
    if (norm.includes("sonor") || norm.includes("sound") || norm.includes("dj") || norm.includes("audio")) {
        return { id: "sonorizare", rawCategory: trimmed };
    }
    if (norm.includes("proiect") || norm.includes("led")) {
        return { id: "proiectoare", rawCategory: trimmed };
    }
    if (norm.includes("securit") || norm.includes("security") || norm.includes("acces")) {
        return { id: "securitate", rawCategory: trimmed };
    }
    if (norm.includes("bar") || norm.includes("barista")) {
        return { id: "bar", rawCategory: trimmed };
    }
    if (norm.includes("decor") || norm.includes("flori") || norm.includes("aranj")) {
        return { id: "decor", rawCategory: trimmed };
    }
    if (norm.includes("hostess") || norm.includes("oaspet")) {
        return { id: "hostess", rawCategory: trimmed };
    }
    return { id: trimmed.toLowerCase(), rawCategory: trimmed };
}

async function computeTopCategoriesAndCities(): Promise<TopCategoriesPayload> {
    const listings = await prisma.space.findMany({
        where: { active: true },
        select: {
            id: true,
            name: true,
            isService: true,
            category: true,
            serviceCategory: true,
            city: true,
            district: true,
            hourlyRate: true,
            platformFeePercent: true,
            createdAt: true,
            ownerId: true,
            reviews: {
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
            },
            bookings: {
                where: {
                    status: { in: ["CONFIRMED", "COMPLETED", "PENDING"] },
                },
                select: {
                    id: true,
                    status: true,
                    accessCode: true,
                },
            },
        },
    });

    const photoMap = await fetchSafePhotosBySpaceIds(
        listings.map((l) => l.id),
        { firstOnly: true }
    );

    const spaceMap = new Map<string, TopCategoryItem>();
    const serviceMap = new Map<string, TopCategoryItem>();
    const cityMap = new Map<
        string,
        {
            name: string;
            count: number;
            confirmedSum: number;
            items: {
                item: TopCitySpaceItem;
                confirmedBookingsCount: number;
                totalBookingsCount: number;
                createdAtMs: number;
            }[];
        }
    >();

    let totalActiveSpaces = 0;

    for (const item of listings) {
        if (!item.isService) {
            totalActiveSpaces += 1;
        }
        if (item.city && item.city.trim()) {
            const { key, name } = normalizeCityDisplay(item.city);
            const isService = Boolean(item.isService);
            const validBookings = item.bookings.filter((b) => b.accessCode !== "OWNER_BLOCK");
            const confirmedBookingsCount = validBookings.filter(
                (b) => b.status === "CONFIRMED" || b.status === "COMPLETED"
            ).length;
            const totalBookingsCount = validBookings.length;

            const publishedReviews = filterReviewsForListing(item.reviews, {
                createdAt: item.createdAt,
                ownerId: item.ownerId,
            });
            const ratingSummary = computeSpaceRatingSummary(item.id, publishedReviews, {
                createdAt: item.createdAt,
                ownerId: item.ownerId,
            });
            const reviewsCount = ratingSummary.reviewCount;
            const avgRating = ratingSummary.averageRating;

            const spaceEntry = {
                item: {
                    id: item.id,
                    name: item.name,
                    city: name,
                    district: item.district,
                    category: item.category,
                    isService,
                    serviceCategory: item.serviceCategory || null,
                    hourlyRate: Number(item.hourlyRate),
                    customerHourlyRate: calculateSpaceCustomerPrice(Number(item.hourlyRate), isService, item.platformFeePercent),
                    photoUrl: photoMap.get(item.id)?.[0]?.url ?? null,
                    bookingsCount: confirmedBookingsCount > 0 ? confirmedBookingsCount : totalBookingsCount,
                    avgRating,
                    reviewsCount,
                },
                confirmedBookingsCount,
                totalBookingsCount,
                createdAtMs: item.createdAt.getTime(),
            };

            const existingCity = cityMap.get(key);
            if (existingCity) {
                existingCity.count += 1;
                existingCity.confirmedSum += confirmedBookingsCount;
                existingCity.items.push(spaceEntry);
            } else {
                cityMap.set(key, {
                    name,
                    count: 1,
                    confirmedSum: confirmedBookingsCount,
                    items: [spaceEntry],
                });
            }
        }

        if (item.isService) {
            const raw = item.serviceCategory || item.category;
            if (!raw || !raw.trim()) continue;
            const { id, rawCategory } = normalizeServiceCategory(raw);
            const existing = serviceMap.get(id);
            if (existing) {
                existing.count += 1;
            } else {
                serviceMap.set(id, { id, rawCategory, count: 1 });
            }
        } else {
            const raw = item.category;
            if (!raw || !raw.trim()) continue;
            const { id, rawCategory } = normalizeSpaceCategory(raw);
            const existing = spaceMap.get(id);
            if (existing) {
                existing.count += 1;
            } else {
                spaceMap.set(id, { id, rawCategory, count: 1 });
            }
        }
    }

    const sortTop3 = (map: Map<string, TopCategoryItem>) =>
        Array.from(map.values())
            .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.id.localeCompare(b.id)))
            .slice(0, 3);

    const topCities: TopCityItem[] = Array.from(cityMap.values())
        .sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            if (b.confirmedSum !== a.confirmedSum) return b.confirmedSum - a.confirmedSum;
            return a.name.localeCompare(b.name);
        })
        .slice(0, 5)
        .map((cityGroup) => ({
            name: cityGroup.name,
            count: cityGroup.count,
            spaces: cityGroup.items
                .sort((a, b) => {
                    const scoreA =
                        (a.item.avgRating ?? 3) * 1.5 +
                        Math.min(a.confirmedBookingsCount, 10) * 0.6 +
                        Math.min(a.totalBookingsCount, 10) * 0.2;
                    const scoreB =
                        (b.item.avgRating ?? 3) * 1.5 +
                        Math.min(b.confirmedBookingsCount, 10) * 0.6 +
                        Math.min(b.totalBookingsCount, 10) * 0.2;
                    if (Math.abs(scoreB - scoreA) > 0.001) {
                        return scoreB - scoreA;
                    }
                    const ratingA = a.item.avgRating ?? 0;
                    const ratingB = b.item.avgRating ?? 0;
                    if (ratingB !== ratingA) return ratingB - ratingA;
                    if (b.confirmedBookingsCount !== a.confirmedBookingsCount) {
                        return b.confirmedBookingsCount - a.confirmedBookingsCount;
                    }
                    return b.createdAtMs - a.createdAtMs;
                })
                .slice(0, 5)
                .map((entry) => entry.item),
        }));

    return {
        spaceCategories: sortTop3(spaceMap),
        serviceCategories: sortTop3(serviceMap),
        topCities,
        totalActiveSpaces,
    };
}

const getCachedTopCategoriesAndCities = unstable_cache(
    computeTopCategoriesAndCities,
    ["top-categories-and-cities-v4"],
    { revalidate: 30, tags: ["top-categories-and-cities"] }
);

export async function getTopCategoriesAndCities(): Promise<TopCategoriesPayload> {
    return getCachedTopCategoriesAndCities();
}
