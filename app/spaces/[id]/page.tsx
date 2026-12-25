import React from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SpaceDetailClient } from "@/components/spaces/space-detail-client";
import {
    getSpaceDetailForPage,
    getSpaceMetadataInfo,
} from "@/lib/space-detail-data";
import { buildSpacePageMetadata } from "@/lib/space-page-helpers";
import { getSpacePath } from "@/lib/seo";
import { buildSpaceDetailJsonLd, serializeJsonLd } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({
    params,
}: {
    params: Promise<{ id: string }>;
}): Promise<Metadata> {
    const { id } = await params;
    const meta = await getSpaceMetadataInfo(id).catch(() => null);
    return buildSpacePageMetadata(meta);
}

export default async function SpaceDetailsPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const meta = await getSpaceMetadataInfo(id).catch(() => null);

    if (!meta) {
        notFound();
    }

    // New spaces created from today onwards have an SEO slug -> permanent redirect from /spaces/<id> to /spaces/<city>/<slug>
    if (meta.slug) {
        permanentRedirect(getSpacePath({ id: meta.id, slug: meta.slug }));
    }

    const session = await getServerSession(authOptions);
    const pageData = await getSpaceDetailForPage(id, session);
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
