import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import { PRIMARY_DOMAIN, getSpaceCanonicalUrl } from "@/lib/seo";

export const revalidate = 300;

export async function GET() {
    const lines: string[] = [
        "# MyGenie Europe",
        "",
        "> Hourly space and professional service booking marketplace across Romania & Europe.",
        "",
        `- Primary Domain: ${PRIMARY_DOMAIN}`,
        `- Full Catalog (Descriptions, Amenities & Booking Modes): ${PRIMARY_DOMAIN}/llms-full.txt`,
        `- Explore Spaces: ${PRIMARY_DOMAIN}/explore?type=spaces`,
        `- Explore Services: ${PRIMARY_DOMAIN}/explore?type=servicii`,
        `- How It Works: ${PRIMARY_DOMAIN}/how-it-works`,
        `- Sitemap: ${PRIMARY_DOMAIN}/sitemap.xml`,
        "",
    ];

    try {
        const spaces = await prisma.space.findMany({
            where: { active: true },
            select: {
                id: true,
                slug: true,
                name: true,
                city: true,
                district: true,
                category: true,
                serviceCategory: true,
                isService: true,
                hourlyRate: true,
                platformFeePercent: true,
                capacity: true,
                size: true,
            },
            orderBy: { updatedAt: "desc" },
        });

        const cities = Array.from(
            new Set(spaces.map((s) => s.city?.trim()).filter((c): c is string => Boolean(c)))
        );

        if (cities.length > 0) {
            lines.push("## Cities");
            for (const city of cities) {
                lines.push(`- [${city}](${PRIMARY_DOMAIN}/explore?city=${encodeURIComponent(city)})`);
            }
            lines.push("");
        }

        const spaceListings = spaces.filter((s) => !s.isService);
        const serviceListings = spaces.filter((s) => s.isService);

        if (spaceListings.length > 0) {
            lines.push("## Spaces");
            for (const s of spaceListings) {
                const price = calculateSpaceCustomerPrice(s.hourlyRate, false, s.platformFeePercent);
                const loc = s.district ? `${s.city}, ${s.district}` : s.city;
                lines.push(
                    `- [${s.name}](${getSpaceCanonicalUrl(s)}): ${loc} | ${s.category || "space"} | ${price} RON/h | ${s.capacity} guests | ${s.size} m²`
                );
            }
            lines.push("");
        }

        if (serviceListings.length > 0) {
            lines.push("## Services");
            for (const s of serviceListings) {
                const price = calculateSpaceCustomerPrice(s.hourlyRate, true, s.platformFeePercent);
                const loc = s.district ? `${s.city}, ${s.district}` : s.city;
                lines.push(
                    `- [${s.name}](${getSpaceCanonicalUrl(s)}): ${loc} | ${s.serviceCategory || s.category || "service"} | ${price} RON/h`
                );
            }
            lines.push("");
        }
    } catch (error) {
        console.error("[LLMS.TXT ERROR]:", error);
    }

    return new NextResponse(lines.join("\n"), {
        status: 200,
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
    });
}
