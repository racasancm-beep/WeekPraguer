import { NextResponse } from "next/server";
import { searchVerifiedPlaces } from "@/lib/location-verify";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim();

    if (!q || q.length < 2) {
        return NextResponse.json({ places: [] });
    }

    const result = await searchVerifiedPlaces(q, 6);
    return NextResponse.json(result);
}
