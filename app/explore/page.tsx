import type { Metadata } from "next";
import { SpaceFilters } from "@/components/explore/space-filters";
import { PRIMARY_DOMAIN } from "@/lib/seo";
import { SpaceGrid } from "@/components/explore/space-grid";
import { ExploreHeader } from "@/components/explore/explore-header";
import MapComponent from "@/components/ui/map-component";
import { PublicChatWidget } from "@/components/support/public-chat-widget";
import { buildCategorizedAmenities, LEGACY_AMENITY_FLAG_MAP } from "@/lib/amenities-utils";
import {
    computeSpaceRatingSummary,
    countConfirmedReservations,
    filterReviewsForListing,
} from "@/lib/review-utils";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import React from "react";

export const dynamic = 'force-dynamic';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
    const sp = await searchParams;
    const city = typeof sp.city === "string" ? sp.city.trim() : "";
    const category = typeof sp.category === "string" ? sp.category.trim() : "";
    const type = typeof sp.type === "string" ? sp.type.trim() : "";

    const isServices = type === "servicii" || type === "services" || type === "SERVICE";
    const subject = isServices ? "Services" : "Spaces";
    const titleParts = [
        category ? `${category} ${subject}` : `Explore ${subject}`,
        city ? `in ${city}` : "in Romania",
    ];
    const title = `${titleParts.join(" ")} | MyGenie`;
    const description = `Browse verified hourly ${isServices ? "services" : "spaces"}${city ? ` in ${city}` : ""}${category ? ` (${category})` : ""} with transparent pricing on MyGenie Europe.`;

    const canonicalParams = new URLSearchParams();
    if (type) canonicalParams.set("type", type);
    if (city) canonicalParams.set("city", city);
    if (category) canonicalParams.set("category", category);
    const qs = canonicalParams.toString();
    const canonical = `${PRIMARY_DOMAIN}/explore${qs ? `?${qs}` : ""}`;

    return {
        title,
        description,
        alternates: { canonical },
        openGraph: { title, description, url: canonical },
    };
}

import { unstable_cache } from "next/cache";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";
import { prisma } from "@/lib/prisma";

async function getSpaces(searchParams: { [key: string]: string | string[] | undefined }) {
    const city = searchParams.city as string | undefined;
    const category = searchParams.category as string | undefined;
    const q = searchParams.q as string | undefined;
    const minPrice = searchParams.minPrice as string | undefined;
    const maxPrice = searchParams.maxPrice as string | undefined;
    const capacity = searchParams.capacity as string | undefined;
    const amenities = searchParams.amenities as string | undefined;
    const lat = searchParams.lat ? parseFloat(searchParams.lat as string) : undefined;
    const lng = searchParams.lng ? parseFloat(searchParams.lng as string) : undefined;
    const type = searchParams.type as string | undefined;
    const bookingMode = searchParams.bookingMode as string | undefined;

    const isServiceMode =
        type === "servicii" ||
        type === "services" ||
        type === "SERVICE" ||
        category === "servicii" ||
        (q && q.toLowerCase() === "servicii");

    const where: any = {
        active: true,
        isService: isServiceMode ? true : false,
        ...(bookingMode === "INSTANT_BOOK" || bookingMode === "REQUEST_APPROVAL"
            ? { bookingMode }
            : {}),
    };
    const andFilters: any[] = [];

    if (lat && lng) {
        const latOffset = 0.45;
        const lngOffset = 0.60;
        where.latitude = { gte: lat - latOffset, lte: lat + latOffset };
        where.longitude = { gte: lng - lngOffset, lte: lng + lngOffset };
    } else if (city) {
        const trimmedCity = city.trim();
        const normalizedCity = trimmedCity.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        andFilters.push({
            OR: [
                { city: { contains: trimmedCity, mode: 'insensitive' } },
                { city: { contains: normalizedCity, mode: 'insensitive' } },
            ],
        });
    }

    if (category && category.toLowerCase() !== "servicii") {
        if (isServiceMode) {
            const serviceKeywords: Record<string, string[]> = {
                curatenie: ["curatenie", "curățenie", "clean", "igienizare"],
                catering: ["catering", "coffee", "mancare", "kitchen", "cocina"],
                echipamente: ["tehnic", "tech", "wifi", "internet", "it", "asistență", "echipamente", "audio", "video", "lumini", "led"],
                fotografie: ["foto", "video", "estudio", "camera"],
                sonorizare: ["sunet", "sound", "dj", "audio", "microfon", "sonorizare"],
                proiectoare: ["proiector", "ecran", "led", "tv", "projector"],
                asistenta: ["tehnic", "tech", "wifi", "internet", "it", "asistență"],
                securitate: ["securitate", "security", "paza", "acces"],
                bar: ["bar", "bauturi", "cocktail", "barista"],
                decor: ["decor", "flori", "mobilier", "design"],
                hostess: ["hostess", "receptie", "protocol"]
            };

            const normalizedCat = category.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const keywords = serviceKeywords[category.toLowerCase()] || serviceKeywords[normalizedCat.toLowerCase()] || [category, normalizedCat];
            andFilters.push({
                OR: [
                    { serviceCategory: { contains: category, mode: 'insensitive' } },
                    ...keywords.map(kw => ({ serviceCategory: { contains: kw, mode: 'insensitive' } })),
                    ...keywords.map(kw => ({ name: { contains: kw, mode: 'insensitive' } })),
                    ...keywords.map(kw => ({ description: { contains: kw, mode: 'insensitive' } })),
                ],
            });
        } else {
            const spaceKeywords: Record<string, string[]> = {
                cocina: ["bucatarie", "kitchen", "gatit", "culinar"],
                coworking: ["birou", "office", "desk", "lucru"],
                estudio: ["studio", "foto", "video", "inregistrari"],
                sala: ["sedinte", "conferinta", "meeting"],
                gimnasio: ["sport", "fitness", "gym", "miscare"],
                terraza: ["terasa", "rooftop", "aer liber"],
                eventos: ["evenimente", "petrecere", "party"],
                yoga: ["pilates", "relaxare", "meditatie"],
                fotografia: ["foto", "sedinta", "shooting"],
                taller: ["workshop", "creativ", "curs"],
                hotel: ["hotel", "cazare", "camera", "suite", "resort"],
                sports_ground: ["teren", "sport", "fotbal", "tenis", "baschet", "activitati", "ground"],
                house_swap: ["apartament", "apartment", "casa", "house", "swap", "schimb", "locuinta", "termen limitat"],
                others: ["altele", "other", "others", "altul"],
            };

            const keywords = spaceKeywords[category.toLowerCase()];
            if (keywords && keywords.length > 0) {
                andFilters.push({
                    OR: [
                        { category: { contains: category, mode: 'insensitive' } },
                        ...keywords.map(kw => ({ description: { contains: kw, mode: 'insensitive' } })),
                        ...keywords.map(kw => ({ name: { contains: kw, mode: 'insensitive' } })),
                        ...keywords.map(kw => ({ amenitiesList: { contains: kw, mode: 'insensitive' } })),
                    ],
                });
            } else {
                andFilters.push({
                    OR: [
                        { category: { contains: category, mode: 'insensitive' } },
                        { description: { contains: category, mode: 'insensitive' } },
                        { name: { contains: category, mode: 'insensitive' } },
                    ],
                });
            }
        }
    }

    // Do not filter out if q is literally "servicii"
    if (q && q.toLowerCase() !== "servicii") {
        const textFilter: any[] = [
            { name: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
            { city: { contains: q, mode: 'insensitive' } }
        ];
        if (isServiceMode) {
            textFilter.push({ serviceCategory: { contains: q, mode: 'insensitive' } });
        }
        andFilters.push({ OR: textFilter });
    }

    if (capacity) {
        where.capacity = { gte: parseInt(capacity) };
    }

    if (amenities) {
        const amenityList = amenities.split(",").map((a) => a.trim()).filter(Boolean);
        if (amenityList.length > 0) {
            const legacyReverse = new Map(
                LEGACY_AMENITY_FLAG_MAP.map(({ flag, preset }) => [preset.toLowerCase(), flag])
            );
            const amenityFilters = amenityList.map((amenity) => {
                const legacyFlag = legacyReverse.get(amenity.toLowerCase());
                if (legacyFlag) {
                    return {
                        OR: [
                            { amenitiesList: { contains: amenity, mode: "insensitive" as const } },
                            { [legacyFlag]: true },
                        ],
                    };
                }
                return { amenitiesList: { contains: amenity, mode: "insensitive" as const } };
            });
            andFilters.push(...amenityFilters);
        }
    }

    if (andFilters.length > 0) {
        where.AND = andFilters;
    }

    const sort = searchParams.sort as string | undefined;

    let spaces = await prisma.space.findMany({
        where,
        include: {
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
                    status: { in: ["CONFIRMED", "PENDING", "COMPLETED"] }
                },
                orderBy: {
                    startTime: "asc"
                },
                select: {
                    id: true,
                    startTime: true,
                    endTime: true,
                    isHourly: true,
                    accessCode: true,
                    status: true,
                    totalPrice: true
                }
            }
        },
        orderBy: {
            id: 'asc'
        }
    });

    const photoMap = await fetchSafePhotosBySpaceIds(spaces.map((s) => s.id));

    const spacesWithHours = spaces.map(space => {
        const totalBookedHours = space.bookings.reduce((total, booking) => {
            const start = new Date(booking.startTime).getTime();
            const end = new Date(booking.endTime).getTime();
            const hours = (end - start) / (1000 * 60 * 60);
            return total + (hours > 0 ? hours : 0);
        }, 0);
        return {
            ...space,
            photos: photoMap.get(space.id) || [],
            totalBookedHours,
            customerHourlyRate: calculateSpaceCustomerPrice(
                space.hourlyRate,
                Boolean(space.isService),
                (space as any).platformFeePercent
            ),
            ratingSummary: computeSpaceRatingSummary(
                space.id,
                filterReviewsForListing(space.reviews, {
                    createdAt: space.createdAt,
                    ownerId: space.ownerId,
                }),
                { createdAt: space.createdAt, ownerId: space.ownerId }
            ),
            confirmedBookingsCount: countConfirmedReservations(space.bookings),
        };
    });

    const parsedMinPrice = minPrice ? parseFloat(minPrice) : null;
    const parsedMaxPrice = maxPrice ? parseFloat(maxPrice) : null;
    const priceFilteredSpaces = spacesWithHours.filter((space) => {
        if (parsedMinPrice !== null && !Number.isNaN(parsedMinPrice) && space.customerHourlyRate < parsedMinPrice) {
            return false;
        }
        if (parsedMaxPrice !== null && !Number.isNaN(parsedMaxPrice) && space.customerHourlyRate > parsedMaxPrice) {
            return false;
        }
        return true;
    });

    if (sort === "price_asc") {
        priceFilteredSpaces.sort((a, b) => a.customerHourlyRate - b.customerHourlyRate);
    } else if (sort === "price_desc") {
        priceFilteredSpaces.sort((a, b) => b.customerHourlyRate - a.customerHourlyRate);
    } else {
        priceFilteredSpaces.sort((a, b) => b.totalBookedHours - a.totalBookedHours);
    }

    return priceFilteredSpaces;
}

const getTopCities = unstable_cache(
    async (isService: boolean): Promise<string[]> => {
        const spaces = await prisma.space.findMany({
            where: { active: true, isService },
            select: { city: true },
        });

        const displayMap: Record<string, string> = {
            "bucuresti": "București",
            "bucurești": "București",
            "cluj": "Cluj-Napoca",
            "cluj-napoca": "Cluj-Napoca",
            "timisoara": "Timișoara",
            "timișoara": "Timișoara",
            "iasi": "Iași",
            "iași": "Iași",
            "brasov": "Brașov",
            "brașov": "Brașov",
            "constanta": "Constanța",
            "constanța": "Constanța",
            "craiova": "Craiova",
            "sibiu": "Sibiu",
            "oradea": "Oradea",
            "galati": "Galați",
            "galați": "Galați",
            "prague": "Prague",
            "praha": "Prague",
            "berlin": "Berlin",
            "corbeanca": "Corbeanca",
        };

        const counts: Record<string, { displayName: string; count: number }> = {};
        for (const item of spaces) {
            if (!item.city) continue;
            const raw = item.city.trim();
            if (!raw) continue;
            const normKey = raw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (!counts[normKey]) {
                const pretty = displayMap[raw.toLowerCase()] || displayMap[normKey] || (
                    raw.split(/[\s-]+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ")
                );
                counts[normKey] = { displayName: pretty, count: 0 };
            }
            counts[normKey].count++;
        }

        return Object.values(counts)
            .sort((a, b) => b.count - a.count)
            .map(c => c.displayName)
            .slice(0, 5);
    },
    ["explore-top-cities-v1"],
    { revalidate: 60 }
);

const getDynamicCategorizedAmenities = unstable_cache(
    async () => {
        const activeSpaces = await prisma.space.findMany({
            where: { active: true, isService: false },
            select: {
                amenitiesList: true,
                hasWifi: true,
                hasProjector: true,
                hasKitchen: true,
                hasAC: true,
                hasParking: true,
            },
        });
        return buildCategorizedAmenities(activeSpaces);
    },
    ["explore-dynamic-amenities-v1"],
    { revalidate: 60 }
);

export default async function ExploreSpacesPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const params = await searchParams;
    const [spaces, topSpaceCities, topServiceCities, amenityCategories] = await Promise.all([
        getSpaces(params),
        getTopCities(false),
        getTopCities(true),
        getDynamicCategorizedAmenities(),
    ]);
    const selectedCity = params.city as string | undefined;
    const isServiceMode =
        params.type === "servicii" ||
        params.type === "services" ||
        params.type === "SERVICE" ||
        params.category === "servicii" ||
        ((params.q as string)?.toLowerCase() === "servicii");

    const romaniaCitiesCoords: Record<string, [number, number]> = {
        "București": [44.4268, 26.1025],
        "Cluj-Napoca": [46.7712, 23.6236],
        "Timișoara": [45.7489, 21.2087],
        "Iași": [47.1585, 27.6014],
        "Constanța": [44.1792, 28.6499],
        "Brașov": [45.6427, 25.5887],
        "Craiova": [44.3302, 23.7949],
        "Galați": [45.4353, 28.0080],
        "Oradea": [47.0465, 21.9189],
        "Brăila": [45.2692, 27.9575],
        "Berlin": [52.5200, 13.4050],
        "Prague": [50.0755, 14.4378],
        "Corbeanca": [44.5975, 26.0467],
    };

    let defaultLat = 44.4268;
    let defaultLng = 26.1025;
    
    const urlLat = params.lat ? parseFloat(params.lat as string) : null;
    const urlLng = params.lng ? parseFloat(params.lng as string) : null;
    
    const normalizeString = (str: string) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    
    if (urlLat && urlLng) {
        defaultLat = urlLat;
        defaultLng = urlLng;
    } else if (selectedCity) {
        const normalizedSelected = normalizeString(selectedCity);
        const foundKey = Object.keys(romaniaCitiesCoords).find(k => normalizeString(k) === normalizedSelected);
        if (foundKey) {
            defaultLat = romaniaCitiesCoords[foundKey][0];
            defaultLng = romaniaCitiesCoords[foundKey][1];
        }
    } else if (spaces.length > 0 && spaces[0].latitude && spaces[0].longitude) {
        defaultLat = spaces[0].latitude;
        defaultLng = spaces[0].longitude;
    }

    const centerLat = defaultLat;
    const centerLng = defaultLng;

    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-20 sm:pb-8">
                <ExploreHeader isServiceMode={isServiceMode} count={spaces.length} />

                <div className="flex flex-col lg:flex-row gap-4 lg:gap-8">
                    {/* Sidebar Filters */}
                    <div className="w-full lg:w-64 xl:w-72 flex-shrink-0 relative z-20 overflow-visible">
                        <div className="bg-white dark:bg-gray-800 p-3 sm:p-6 rounded-2xl border border-[#E2E8F0] dark:border-gray-700 shadow-sm lg:sticky lg:top-8 overflow-visible">
                            <React.Suspense fallback={<div className="h-96 animate-pulse bg-gray-100 dark:bg-gray-800 rounded-xl" />}>
                                <SpaceFilters
                                    initialType={params.type as string}
                                    initialCategory={params.category as string}
                                    initialQuery={params.q as string}
                                    initialCity={params.city as string}
                                    topSpaceCities={topSpaceCities}
                                    topServiceCities={topServiceCities}
                                    amenityCategories={amenityCategories}
                                />
                            </React.Suspense>
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 flex flex-col gap-5 sm:gap-6">
                        <div className="w-full h-[200px] sm:h-[300px] md:h-[400px]">
                            <MapComponent lat={centerLat} lng={centerLng} zoom={13} showDirectionsLink={false} spaces={spaces} />
                        </div>
                        <SpaceGrid spaces={spaces} isServiceMode={isServiceMode} />
                    </div>
                </div>
            </div>

            {/* Public Support & Fraud Report Chat */}
            <PublicChatWidget />
        </div>
    );
}
