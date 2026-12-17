import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { PRIMARY_DOMAIN, getSpaceCanonicalUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const now = new Date();

    const staticEntries: MetadataRoute.Sitemap = [
        {
            url: `${PRIMARY_DOMAIN}/`,
            lastModified: now,
            changeFrequency: "daily",
            priority: 1.0,
        },
        {
            url: `${PRIMARY_DOMAIN}/explore`,
            lastModified: now,
            changeFrequency: "daily",
            priority: 0.9,
        },
        {
            url: `${PRIMARY_DOMAIN}/explore?type=spaces`,
            lastModified: now,
            changeFrequency: "daily",
            priority: 0.85,
        },
        {
            url: `${PRIMARY_DOMAIN}/explore?type=servicii`,
            lastModified: now,
            changeFrequency: "daily",
            priority: 0.85,
        },
        {
            url: `${PRIMARY_DOMAIN}/how-it-works`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.7,
        },
    ];

    try {
        const spaces = await prisma.space.findMany({
            where: { active: true },
            select: {
                id: true,
                slug: true,
                city: true,
                updatedAt: true,
            },
            orderBy: { updatedAt: "desc" },
        });

        const uniqueCities = Array.from(
            new Set(
                spaces
                    .map((s) => s.city?.trim())
                    .filter((c): c is string => Boolean(c))
            )
        );

        const cityEntries: MetadataRoute.Sitemap = uniqueCities.map((city) => ({
            url: `${PRIMARY_DOMAIN}/explore?city=${encodeURIComponent(city)}`,
            lastModified: now,
            changeFrequency: "daily",
            priority: 0.8,
        }));

        const listingEntries: MetadataRoute.Sitemap = spaces.map((space) => ({
            url: getSpaceCanonicalUrl(space),
            lastModified: space.updatedAt || now,
            changeFrequency: "daily",
            priority: 0.8,
        }));

        return [...staticEntries, ...cityEntries, ...listingEntries];
    } catch (error) {
        console.error("[SITEMAP ERROR]:", error);
        return staticEntries;
    }
}
