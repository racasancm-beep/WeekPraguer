import { NextResponse } from "next/server";
import {
    getTopCategoriesAndCities,
    type TopCategoryItem,
    type TopCitySpaceItem,
    type TopCityItem,
    type TopCategoriesPayload,
} from "@/lib/categories-data";

export const dynamic = "force-dynamic";

export type { TopCategoryItem, TopCitySpaceItem, TopCityItem, TopCategoriesPayload };

export async function GET() {
    try {
        const payload = await getTopCategoriesAndCities();
        return NextResponse.json(payload, {
            headers: {
                "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
            },
        });
    } catch (error) {
        console.error("Error computing top categories:", error);
        return NextResponse.json(
            { spaceCategories: [], serviceCategories: [], topCities: [], totalActiveSpaces: 0 },
            { status: 500 }
        );
    }
}
