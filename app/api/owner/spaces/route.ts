import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { z } from "zod";
import { resolveOwnerId } from "@/lib/auth-helpers";
import { fetchSafePhotosBySpaceIds } from "@/lib/photo-url";
import { buildSpaceSlug, getSpaceCanonicalUrl, PRIMARY_DOMAIN } from "@/lib/seo";
import { notifyIndexNowUrls } from "@/lib/indexnow";
import { enforceVerifiedLocationOnWrite } from "@/lib/location-verify";

const DEFAULT_OFFICE_PHOTO = "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80";

const spaceSchema = z.object({
    name: z.string().min(2),
    description: z.string().min(3),
    address: z.string().optional().default(""),
    addressDetails: z.string().optional().nullable(),
    city: z.string().optional().default(""),
    district: z.string().optional(),
    category: z.string().optional().default("coworking"),
    latitude: z.coerce.number(),
    longitude: z.coerce.number(),
    size: z.coerce.number().positive(),
    capacity: z.coerce.number().int().positive(),
    officeCount: z.coerce.number().int().optional().default(1),
    accessCode: z.string().optional(),
    reminder24hTemplate: z.string().optional(),
    reminder12hTemplate: z.string().optional(),
    // Pricing
    hourlyRate: z.coerce.number().positive(),
    dailyRate: z.coerce.number().optional(),
    weekendRate: z.coerce.number().optional(),
    bookingMode: z.enum(["REQUEST_APPROVAL", "INSTANT_BOOK"]).optional().default("REQUEST_APPROVAL"),
    prepBufferMinutes: z.coerce.number().int().min(0).max(720).optional().default(0),
    hasFlexiblePolicy: z.boolean().optional().default(true),
    priceFlexible: z.coerce.number().optional().nullable(),
    hasModeratePolicy: z.boolean().optional().default(false),
    priceModerate: z.coerce.number().optional().nullable(),
    hasNonRefundablePolicy: z.boolean().optional().default(false),
    priceNonRefundable: z.coerce.number().optional().nullable(),
    // Amenities
    hasWifi: z.boolean().optional().default(true),
    hasProjector: z.boolean().optional().default(false),
    hasKitchen: z.boolean().optional().default(false),
    hasParking: z.boolean().optional().default(false),
    hasAC: z.boolean().optional().default(false),
    selfCleaning: z.boolean().optional().default(false),
    active: z.boolean().optional().default(true),
    amenitiesList: z.array(z.string()).optional().default([]),
    // Photos
    photos: z.array(z.string()).optional().default([]),
    // Service fields
    listingType: z.string().optional().default("SPACE"),
    isService: z.boolean().optional().default(false),
    serviceCategory: z.string().optional().nullable(),
    availableHours: z.string().optional().nullable(),
});

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        // H2-05 fix: Strictly require OWNER, SERVICE_OWNER, or ADMIN role on space/service creation
        const role = (session.user as any)?.role;
        if (role !== "OWNER" && role !== "SERVICE_OWNER" && role !== "ADMIN") {
            return NextResponse.json(
                { message: "Forbidden: only owners and service providers can publish listings." },
                { status: 403 }
            );
        }

        const body = await req.json();
        const result = spaceSchema.safeParse(body);

        if (!result.success) {
            return NextResponse.json(
                { message: result.error.issues[0]?.message || "Invalid input", errors: result.error.issues },
                { status: 400 }
            );
        }

        const data = result.data;
        const ownerId = await resolveOwnerId(session);
        if (!ownerId) {
            return NextResponse.json({ message: "Owner account not found" }, { status: 400 });
        }

        const verifiedLoc = await enforceVerifiedLocationOnWrite({
            latitude: data.latitude,
            longitude: data.longitude,
            addressDetails: data.addressDetails,
            fallbackQuery: [data.address, data.district, data.city].filter(Boolean).join(", "),
        });
        if (!verifiedLoc.ok) {
            return NextResponse.json({ message: verifiedLoc.error }, { status: 400 });
        }
        const loc = verifiedLoc.location;

        const photoUrls = data.photos && data.photos.length > 0 ? data.photos : [DEFAULT_OFFICE_PHOTO];
        const dailyRate = data.dailyRate && data.dailyRate > 0 ? data.dailyRate : data.hourlyRate * 8;
        const weekendRate = data.weekendRate && data.weekendRate > 0 ? data.weekendRate : data.hourlyRate * 16;

        const isService = Boolean(data.isService || data.listingType === "SERVICE");
        const hasFlex = isService ? false : (data.hasFlexiblePolicy ?? true);
        const priceFlex = hasFlex ? (data.priceFlexible && data.priceFlexible > 0 ? data.priceFlexible : data.hourlyRate) : null;
        const hasMod = isService ? false : Boolean(data.hasModeratePolicy);
        const priceMod = hasMod && data.priceModerate && data.priceModerate > 0 ? data.priceModerate : null;
        const hasNonRef = isService ? false : Boolean(data.hasNonRefundablePolicy);
        const priceNonRef = hasNonRef && data.priceNonRefundable && data.priceNonRefundable > 0 ? data.priceNonRefundable : null;

        // Base hourlyRate: lowest active policy price, or input hourlyRate
        const activePrices = [priceFlex, priceMod, priceNonRef].filter((p): p is number => typeof p === "number" && p > 0);
        const effectiveHourlyRate = !isService && activePrices.length > 0 ? Math.min(...activePrices) : data.hourlyRate;

        const space = await prisma.$transaction(async (tx) => {
            const created = await tx.space.create({
                data: {
                    ownerId,
                    name: data.name,
                    description: data.description,
                    address: loc.address,
                    city: loc.city,
                    district: loc.district,
                    category: data.category || "coworking",
                    latitude: loc.lat,
                    longitude: loc.lng,
                    size: Math.round(data.size),
                    capacity: Math.round(data.capacity),
                    officeCount: data.officeCount || 1,
                    accessCode: data.accessCode?.trim() || null,
                    reminder24hTemplate: data.reminder24hTemplate?.trim() || null,
                    reminder12hTemplate: data.reminder12hTemplate?.trim() || null,
                    hourlyRate: effectiveHourlyRate,
                    dailyRate,
                    weekendRate,
                    bookingMode: data.bookingMode === "INSTANT_BOOK" ? "INSTANT_BOOK" : "REQUEST_APPROVAL",
                    prepBufferMinutes:
                        data.bookingMode === "INSTANT_BOOK"
                            ? Math.min(720, Math.max(0, Math.round(Number(data.prepBufferMinutes) || 0)))
                            : 0,
                    hasFlexiblePolicy: hasFlex,
                    priceFlexible: priceFlex,
                    hasModeratePolicy: hasMod,
                    priceModerate: priceMod,
                    hasNonRefundablePolicy: hasNonRef,
                    priceNonRefundable: priceNonRef,
                    hasWifi: Boolean(data.hasWifi),
                    hasProjector: Boolean(data.hasProjector),
                    hasKitchen: Boolean(data.hasKitchen),
                    hasParking: Boolean(data.hasParking),
                    hasAC: Boolean(data.hasAC),
                    selfCleaning: Boolean(data.selfCleaning),
                    active: data.active ?? true,
                    amenitiesList: data.amenitiesList ? JSON.stringify(data.amenitiesList) : null,
                    listingType: data.listingType || (data.isService ? "SERVICE" : "SPACE"),
                    isService: Boolean(data.isService || data.listingType === "SERVICE"),
                    serviceCategory: data.serviceCategory || null,
                    availableHours: data.availableHours || "09:00 - 18:00",
                    photos: {
                        create: photoUrls.map(url => ({ url }))
                    }
                },
            });

            const slug = buildSpaceSlug(created.city, created.name, created.id);
            return tx.space.update({
                where: { id: created.id },
                data: { slug },
            });
        });

        if (space.active) {
            void notifyIndexNowUrls([
                getSpaceCanonicalUrl(space),
                `${PRIMARY_DOMAIN}/explore`,
                `${PRIMARY_DOMAIN}/sitemap.xml`,
            ]);
        }

        return NextResponse.json({ message: "Space created", space }, { status: 201 });
    } catch (error) {
        console.error("Create space error:", error);
        return NextResponse.json(
            { message: "Failed to create space" },
            { status: 500 }
        );
    }
}

export async function GET(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const role = (session.user as any)?.role;
        if (role !== "OWNER" && role !== "SERVICE_OWNER" && role !== "ADMIN") {
            return NextResponse.json({ message: "Forbidden" }, { status: 403 });
        }
        const { searchParams } = new URL(req.url);
        const targetUserId = searchParams.get("userId") || undefined;

        let ownerIdFilter: string | undefined;
        if (role === "ADMIN") {
            ownerIdFilter = targetUserId;
        } else {
            ownerIdFilter = (await resolveOwnerId(session)) || (session.user as any).id;
        }

        const ownerOrClauses: any[] = [];
        if (ownerIdFilter) ownerOrClauses.push({ ownerId: ownerIdFilter });
        if ((session.user as any)?.id && (session.user as any).id !== ownerIdFilter) {
            ownerOrClauses.push({ ownerId: (session.user as any).id });
        }
        if (session.user?.email) {
            ownerOrClauses.push({ owner: { email: { equals: session.user.email.trim(), mode: "insensitive" } } });
        }

        const spaceWhere = role === "ADMIN"
            ? (targetUserId ? { ownerId: targetUserId } : {})
            : { OR: ownerOrClauses };

        const spaces = await prisma.space.findMany({
            where: spaceWhere,
            include: {
                owner: { select: { id: true, name: true, email: true } },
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
                        guestCount: true,
                        accessCode: true,
                        status: true,
                        basePrice: true,
                        totalPrice: true,
                        insurance: true,
                        paymentId: true,
                        renter: {
                            select: {
                                id: true,
                                name: true,
                                companyName: true,
                                ...(role === "ADMIN" ? { email: true, phone: true } : {}),
                            },
                        },
                        transaction: {
                            select: {
                                paymentStatus: true,
                                stripePaymentId: true,
                            },
                        },
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        const photoMap = await fetchSafePhotosBySpaceIds(spaces.map((s) => s.id));
        const spacesWithSafePhotos = spaces.map((s) => ({
            ...s,
            photos: photoMap.get(s.id) || [],
        }));

        return NextResponse.json({
            spaces: spacesWithSafePhotos,
            isAdminAllView: role === "ADMIN" && !targetUserId,
        });
    } catch (error) {
        console.error("Fetch spaces error:", error);
        return NextResponse.json(
            { message: "Failed to fetch spaces", spaces: [] },
            { status: 500 }
        );
    }
}
