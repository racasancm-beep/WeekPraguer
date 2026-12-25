import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import { PRIMARY_DOMAIN, getSpaceCanonicalUrl } from "@/lib/seo";

export const revalidate = 300;

export async function GET() {
    const lines: string[] = [
        "# MyGenie Europe — Full Machine-Readable Catalog",
        "",
        "> Complete index of active hourly spaces and professional services available on MyGenie Europe (Romania & Europe).",
        "",
        `- Primary Domain: ${PRIMARY_DOMAIN}`,
        `- Compact Index: ${PRIMARY_DOMAIN}/llms.txt`,
        `- Sitemap: ${PRIMARY_DOMAIN}/sitemap.xml`,
        `- Explore Spaces: ${PRIMARY_DOMAIN}/explore?type=spaces`,
        `- Explore Services: ${PRIMARY_DOMAIN}/explore?type=servicii`,
        "",
    ];

    try {
        const spaces = await prisma.space.findMany({
            where: { active: true },
            select: {
                id: true,
                slug: true,
                name: true,
                description: true,
                city: true,
                district: true,
                address: true,
                category: true,
                serviceCategory: true,
                isService: true,
                hourlyRate: true,
                platformFeePercent: true,
                capacity: true,
                size: true,
                bookingMode: true,
                availableHours: true,
                amenitiesList: true,
                hasWifi: true,
                hasProjector: true,
                hasKitchen: true,
                hasAC: true,
                hasParking: true,
            },
            orderBy: { updatedAt: "desc" },
        });

        const spaceListings = spaces.filter((s) => !s.isService);
        const serviceListings = spaces.filter((s) => s.isService);

        if (spaceListings.length > 0) {
            lines.push("## Active Hourly Spaces", "");
            for (const s of spaceListings) {
                const price = calculateSpaceCustomerPrice(s.hourlyRate, false, s.platformFeePercent);
                const loc = [s.city, s.district].filter(Boolean).join(", ");
                const bookingLabel =
                    s.bookingMode === "INSTANT_BOOK" ? "Instant Booking" : "Request Owner Approval";
                const flags = [
                    s.hasWifi ? "Wi-Fi" : null,
                    s.hasProjector ? "Projector" : null,
                    s.hasKitchen ? "Kitchen" : null,
                    s.hasAC ? "AC" : null,
                    s.hasParking ? "Parking" : null,
                ].filter(Boolean);
                const extraAmenities = s.amenitiesList
                    ? s.amenitiesList
                          .split(/[\n,]/)
                          .map((x) => x.trim())
                          .filter(Boolean)
                          .slice(0, 10)
                    : [];
                const allAmenities = Array.from(new Set([...flags, ...extraAmenities]));

                lines.push(`### ${s.name}`);
                lines.push(`- URL: ${getSpaceCanonicalUrl(s)}`);
                lines.push(`- Location: ${loc}${s.address ? ` (${s.address})` : ""}`);
                lines.push(`- Category: ${s.category || "space"}`);
                lines.push(`- Price: ${price} RON/hour`);
                lines.push(`- Capacity: ${s.capacity} guests | Area: ${s.size} m²`);
                lines.push(`- Booking Mode: ${bookingLabel}`);
                if (allAmenities.length > 0) {
                    lines.push(`- Amenities: ${allAmenities.join(", ")}`);
                }
                if (s.description?.trim()) {
                    lines.push(`- Description: ${s.description.replace(/\s+/g, " ").trim().slice(0, 400)}`);
                }
                lines.push("");
            }
        }

        if (serviceListings.length > 0) {
            lines.push("## Active Hourly Services", "");
            for (const s of serviceListings) {
                const price = calculateSpaceCustomerPrice(s.hourlyRate, true, s.platformFeePercent);
                const loc = [s.city, s.district].filter(Boolean).join(", ");
                const bookingLabel =
                    s.bookingMode === "INSTANT_BOOK" ? "Instant Booking" : "Request Provider Approval";
                lines.push(`### ${s.name}`);
                lines.push(`- URL: ${getSpaceCanonicalUrl(s)}`);
                lines.push(`- Location: ${loc}${s.address ? ` (${s.address})` : ""}`);
                lines.push(`- Service Category: ${s.serviceCategory || s.category || "service"}`);
                lines.push(`- Price: ${price} RON/hour`);
                if (s.availableHours) lines.push(`- Available Hours: ${s.availableHours}`);
                lines.push(`- Booking Mode: ${bookingLabel}`);
                if (s.description?.trim()) {
                    lines.push(`- Description: ${s.description.replace(/\s+/g, " ").trim().slice(0, 400)}`);
                }
                lines.push("");
            }
        }
    } catch (error) {
        console.error("[LLMS-FULL.TXT ERROR]:", error);
    }

    return new NextResponse(lines.join("\n"), {
        status: 200,
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
    });
}
