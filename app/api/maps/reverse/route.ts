import { NextResponse } from "next/server";
import { reverseGeocodePin } from "@/lib/location-verify";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const latRaw = Number(searchParams.get("lat"));
    const lngRaw = Number(searchParams.get("lng"));

    if (
        !Number.isFinite(latRaw) ||
        !Number.isFinite(lngRaw) ||
        latRaw < -90 ||
        latRaw > 90 ||
        lngRaw < -180 ||
        lngRaw > 180
    ) {
        return NextResponse.json({ error: "Invalid lat/lng coordinates" }, { status: 400 });
    }

    const result = await reverseGeocodePin(latRaw, lngRaw);
    if (result) {
        return NextResponse.json(result);
    }

    const lat = Number(latRaw.toFixed(6));
    const lng = Number(lngRaw.toFixed(6));
    return NextResponse.json({
        lat,
        lng,
        city: "",
        district: "",
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        source: "fallback",
    });
}
