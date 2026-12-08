import React from "react";
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SpaceDetailClient } from "@/components/spaces/space-detail-client";
import {
    getSpaceDetailForPage,
    getSpaceMetadataInfo,
} from "@/lib/space-detail-data";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;
    const meta = await getSpaceMetadataInfo(id).catch(() => null);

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

    return {
        title,
        description,
        openGraph: {
            title: `${meta.name} — ${meta.city}`,
            description,
            images: [{ url: ogImage }],
        },
    };
}

export default async function SpaceDetailsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    const pageData = await getSpaceDetailForPage(id, session);

    return (
        <SpaceDetailClient
            initialSpace={pageData?.space ?? null}
            initialReviewData={pageData?.reviewData ?? null}
        />
    );
}
