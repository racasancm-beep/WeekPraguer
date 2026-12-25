import React from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SpaceDetailClient } from "@/components/spaces/space-detail-client";
import {
    getSpaceDetailForPage,
    getSpaceMetadataInfo,
    resolveSpaceByCityAndSlug,
} from "@/lib/space-detail-data";
import { buildSpacePageMetadata } from "@/lib/space-page-helpers";
import { getSpacePath } from "@/lib/seo";
import { buildSpaceDetailJsonLd, serializeJsonLd } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string; slug: string }>;
}): Promise<Metadata> {
    const { id: city, slug } = await params;
    const resolved = await resolveSpaceByCityAndSlug(city, slug).catch(() => null);
    if (!resolved) {
        return { title: "MyGenie" };
    }
    const meta = await getSpaceMetadataInfo(resolved.id).catch(() => null);
    return buildSpacePageMetadata(meta);
}

export default async function SeoSpaceDetailsPage({
    params,
}: {
    params: Promise<{ id: string; slug: string }>;
}) {
    const { id: city, slug } = await params;
    const resolved = await resolveSpaceByCityAndSlug(city, slug).catch(() => null);

    if (!resolved) {
        notFound();
    }

    // Legacy spaces keep /spaces/<id>; mismatched city/slug redirects permanently to canonical slug
    const canonicalPath = getSpacePath(resolved);
    if (canonicalPath !== `/spaces/${city}/${slug}`) {
        permanentRedirect(canonicalPath);
    }

    const session = await getServerSession(authOptions);
    const pageData = await getSpaceDetailForPage(resolved.id, session);
    const spaceJsonLd = pageData?.space ? buildSpaceDetailJsonLd(pageData.space) : null;

    return (
        <>
            {spaceJsonLd && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: serializeJsonLd(spaceJsonLd) }}
                />
            )}
            <SpaceDetailClient
                initialSpace={pageData?.space ?? null}
                initialReviewData={pageData?.reviewData ?? null}
            />
        </>
    );
}
