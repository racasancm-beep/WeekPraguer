import React from "react";
import { HomeClient } from "@/components/home/home-client";
import { getTopCategoriesAndCities } from "@/lib/categories-data";

export const dynamic = "force-dynamic";

export default async function HomePage() {
    const initialData = await getTopCategoriesAndCities();
    return <HomeClient initialData={initialData} />;
}
