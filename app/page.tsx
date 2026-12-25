import React from "react";
import { HomeClient } from "@/components/home/home-client";
import { getTopCategoriesAndCities } from "@/lib/categories-data";
import { buildHomeJsonLd, serializeJsonLd } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
    const initialData = await getTopCategoriesAndCities();
    const jsonLd = buildHomeJsonLd();
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
            />
            <HomeClient initialData={initialData} />
        </>
    );
}
