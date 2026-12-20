import { NextResponse } from "next/server";

const GOOGLE_MAPS_API_KEY = (
    process.env.GOOGLE_MAPS_SERVER_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ""
).trim();

interface ReversePayload {
    lat: number;
    lng: number;
    city: string;
    district: string;
    address: string;
    formattedAddress: string;
    source: string;
}

function parseGoogleAddressComponents(components: any[], formattedAddress: string) {
    const pick = (...types: string[]) => {
        for (const t of types) {
            const match = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
            if (match?.long_name) return String(match.long_name).trim();
        }
        return "";
    };

    const route = pick("route");
    const streetNumber = pick("street_number");
    const premise = pick("premise", "point_of_interest", "establishment");
    const city = pick("locality", "postal_town", "administrative_area_level_2", "administrative_area_level_1");
    let district = pick(
        "sublocality_level_1",
        "sublocality",
        "neighborhood",
        "administrative_area_level_3"
    );

    if (!district) {
        const admin2 = pick("administrative_area_level_2");
        if (admin2 && admin2.toLowerCase() !== city.toLowerCase()) {
            district = admin2;
        }
    }

    let address = [route, streetNumber].filter(Boolean).join(" ").trim();
    if (!address && premise) {
        address = premise;
    }
    if (!address && formattedAddress) {
        address = formattedAddress.split(",").slice(0, 2).join(", ").trim();
    }

    return { city, district, address };
}

function parseNominatimAddress(addr: Record<string, any> | undefined, displayName: string) {
    const a = addr || {};
    const city = String(
        a.city || a.town || a.village || a.municipality || a.city_district || a.county || ""
    ).trim();

    let district = String(
        a.city_district || a.suburb || a.borough || a.neighbourhood || a.quarter || ""
    ).trim();
    if (!district && a.county && String(a.county).trim().toLowerCase() !== city.toLowerCase()) {
        district = String(a.county).trim();
    }
    if (district.toLowerCase() === city.toLowerCase()) {
        district = "";
    }

    const road = String(a.road || a.pedestrian || a.square || a.footway || "").trim();
    const houseNumber = String(a.house_number || "").trim();
    const landmark = String(a.amenity || a.building || a.tourism || "").trim();

    let address = [road, houseNumber].filter(Boolean).join(" ").trim();
    if (!address && landmark) {
        address = landmark;
    }
    if (!address && displayName) {
        address = displayName.split(",").slice(0, 2).join(", ").trim();
    }

    return { city, district, address };
}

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

    const lat = Number(latRaw.toFixed(6));
    const lng = Number(lngRaw.toFixed(6));

    // Primary: Google Geocoding API
    if (GOOGLE_MAPS_API_KEY) {
        try {
            const googleRes = await fetch(
                `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=ro&key=${encodeURIComponent(
                    GOOGLE_MAPS_API_KEY
                )}`,
                {
                    cache: "no-store",
                    signal: AbortSignal.timeout(3000),
                }
            );

        if (googleRes.ok) {
            const data: any = await googleRes.json().catch(() => null);
            const first = data?.results?.[0];
            if (data?.status === "OK" && first) {
                const formattedAddress = String(first.formatted_address || "").trim();
                const parsed = parseGoogleAddressComponents(
                    Array.isArray(first.address_components) ? first.address_components : [],
                    formattedAddress
                );
                const payload: ReversePayload = {
                    lat,
                    lng,
                    city: parsed.city,
                    district: parsed.district,
                    address: parsed.address,
                    formattedAddress,
                    source: "google",
                };
                return NextResponse.json(payload);
            }
        }
        } catch {
            // Fall through to Nominatim reverse geocode
        }
    }

    // Fallback: OpenStreetMap Nominatim reverse geocoding
    try {
        const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=ro,en`,
            {
                cache: "no-store",
                headers: { "User-Agent": "MyGenieEurope/1.0" },
                signal: AbortSignal.timeout(4000),
            }
        );
        if (nomRes.ok) {
            const nomData: any = await nomRes.json().catch(() => null);
            if (nomData && !nomData.error) {
                const formattedAddress = String(nomData.display_name || "").trim();
                const parsed = parseNominatimAddress(nomData.address, formattedAddress);
                const payload: ReversePayload = {
                    lat,
                    lng,
                    city: parsed.city,
                    district: parsed.district,
                    address: parsed.address,
                    formattedAddress,
                    source: "nominatim",
                };
                return NextResponse.json(payload);
            }
        }
    } catch {
        // Ignore fallback failure and return coordinates-only response
    }

    const fallback: ReversePayload = {
        lat,
        lng,
        city: "",
        district: "",
        address: "",
        formattedAddress: "",
        source: "coords",
    };
    return NextResponse.json(fallback);
}
