import type { Metadata } from "next";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";
import { getSpaceCanonicalUrl } from "@/lib/seo";

export function buildSpacePageMetadata(
    meta: {
        id: string;
        slug?: string | null;
        name: string;
        description: string;
        city: string;
        district?: string | null;
        hourlyRate: number;
        isService: boolean;
        platformFeePercent: number;
        photos: Array<{ url: string }>;
    } | null
): Metadata {
    if (!meta) {
        return {
            title: "MyGenie",
        };
    }

    const displayPrice = calculateSpaceCustomerPrice(
        Number(meta.hourlyRate),
        Boolean(meta.isService),
        meta.platformFeePercent
    );
    const title = `${meta.name} — ${meta.city} | MyGenie`;
    const cleanDesc = (meta.description || "").replace(/\s+/g, " ").trim();
    const snippet = cleanDesc.length > 150 ? `${cleanDesc.slice(0, 147)}...` : cleanDesc;
    const description = snippet
        ? `${meta.city}${meta.district ? ` (${meta.district})` : ""} • ${displayPrice} RON/h — ${snippet}`
        : `${meta.name} in ${meta.city} • ${displayPrice} RON/h on MyGenie`;

    const firstPhotoUrl = meta.photos[0]?.url;
    const ogImage =
        firstPhotoUrl &&
        (firstPhotoUrl.startsWith("http://") || firstPhotoUrl.startsWith("https://"))
            ? firstPhotoUrl
            : "/hero-image.jpg";

    const canonicalUrl = getSpaceCanonicalUrl({ id: meta.id, slug: meta.slug });

    return {
        title,
        description,
        alternates: {
            canonical: canonicalUrl,
        },
        openGraph: {
            title: `${meta.name} — ${meta.city}`,
            description,
            url: canonicalUrl,
            images: [{ url: ogImage }],
        },
    };
}
