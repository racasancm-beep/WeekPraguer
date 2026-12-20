/**
 * Verified Location Resolver (Option B — Single Source of Truth)
 * Guarantees that every Space and Service has valid coordinates (latitude, longitude)
 * and that `city`, `district`, and `address` always match the exact map pin.
 */

export interface VerifiedLocationResult {
    lat: number;
    lng: number;
    city: string;
    district: string;
    address: string;
    formattedAddress: string;
    source: "google" | "nominatim";
}

export interface PlaceSearchSuggestion {
    id: string;
    name: string;
    address: string;
    formattedAddress: string;
    streetAddress: string;
    city: string;
    district: string;
    lat: number;
    lng: number;
}

function getGoogleMapsServerKey(): string {
    return (
        process.env.GOOGLE_MAPS_SERVER_API_KEY ||
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
        ""
    ).trim();
}

export function normalizeDistrictLabel(rawDistrict: string, city: string): string {
    let d = String(rawDistrict || "").trim();
    if (!d) return "";

    // Normalize Romanian Bucharest sector variations: "București Sectorul 2", "Bucureşti Sectorul 2", "Sectorul 2" -> "Sector 2"
    const sectorMatch = d.match(/sector(?:ul)?\s*([1-6])\b/i);
    if (sectorMatch) {
        d = `Sector ${sectorMatch[1]}`;
    }

    // Strip redundant administrative prefixes ("Municipiu Constanța", "Comuna Corbeanca", "Orașul Otopeni")
    const strippedDistrict = d
        .replace(/^(municipiul?|comuna|ora[sșş](?:ul)?|hlavn[ií]\s+m[eě]sto)\s+/i, "")
        .trim();

    if (
        city &&
        (d.toLowerCase() === city.trim().toLowerCase() ||
            strippedDistrict.toLowerCase() === city.trim().toLowerCase())
    ) {
        return "";
    }
    return d;
}

export function normalizeCityLabel(rawCity: string): string {
    let c = String(rawCity || "").trim().replace(/\s+/g, " ");
    if (!c) return "";

    // If Google returns "București Sectorul X" as locality fallback, normalize to "București"
    if (/^bucure[sșş]ti\s+sector/i.test(c)) {
        return "București";
    }
    c = c
        .replace(/^(municipiul?|comuna|ora[sșş](?:ul)?|hlavn[ií]\s+m[eě]sto)\s+/i, "")
        .trim();
    return c;
}

interface AddressComponentLike {
    long_name?: string;
    longText?: string;
    types?: string[];
}

export function parseStructuredComponents(
    components: AddressComponentLike[],
    formattedAddress: string
): { city: string; district: string; streetAddress: string } {
    const getText = (c?: AddressComponentLike) =>
        String(c?.long_name || c?.longText || "").trim();

    const pick = (...types: string[]) => {
        for (const t of types) {
            const match = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
            const val = getText(match);
            if (val) return val;
        }
        return "";
    };

    const route = pick("route");
    const streetNumber = pick("street_number");
    const premise = pick("premise", "subpremise", "point_of_interest", "establishment");
    const rawCity = pick(
        "locality",
        "postal_town",
        "administrative_area_level_2",
        "administrative_area_level_1"
    );
    const city = normalizeCityLabel(rawCity);

    let rawDistrict = pick(
        "sublocality_level_1",
        "sublocality",
        "neighborhood",
        "administrative_area_level_3"
    );
    if (!rawDistrict) {
        const admin2 = pick("administrative_area_level_2");
        if (admin2 && normalizeCityLabel(admin2).toLowerCase() !== city.toLowerCase()) {
            rawDistrict = admin2;
        }
    }
    if (!rawDistrict && /sector(?:ul)?\s*[1-6]\b/i.test(formattedAddress)) {
        const m = formattedAddress.match(/sector(?:ul)?\s*([1-6])\b/i);
        if (m) rawDistrict = `Sector ${m[1]}`;
    }

    const district = normalizeDistrictLabel(rawDistrict, city);

    let streetAddress = [route, streetNumber].filter(Boolean).join(" ").trim();
    if (!streetAddress && premise) {
        streetAddress = premise.split(",")[0].trim() || premise;
    }
    if (!streetAddress && formattedAddress) {
        const parts = formattedAddress
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);
        // Drop trailing country / postal-only segments if possible
        const firstNonCity = parts.find(
            (p) => p.toLowerCase() !== city.toLowerCase() && !/^\d{4,7}$/.test(p)
        );
        streetAddress = firstNonCity || parts[0] || city;
    }
    if (!streetAddress) {
        streetAddress = city;
    }

    return { city, district, streetAddress };
}

function parseNominatimComponents(
    addr: Record<string, any> | undefined,
    displayName: string
): { city: string; district: string; streetAddress: string } {
    const a = addr || {};
    const rawCity = String(
        a.city || a.town || a.village || a.municipality || a.county || a.state || ""
    ).trim();
    const city = normalizeCityLabel(rawCity);

    let rawDistrict = String(
        a.city_district || a.suburb || a.borough || a.neighbourhood || a.quarter || ""
    ).trim();
    if (!rawDistrict && a.county && normalizeCityLabel(String(a.county)).toLowerCase() !== city.toLowerCase()) {
        rawDistrict = String(a.county).trim();
    }
    const district = normalizeDistrictLabel(rawDistrict, city);

    const road = String(a.road || a.pedestrian || a.square || a.footway || "").trim();
    const houseNumber = String(a.house_number || "").trim();
    const landmark = String(a.amenity || a.building || a.tourism || "").trim();

    let streetAddress = [road, houseNumber].filter(Boolean).join(" ").trim();
    if (!streetAddress && landmark) {
        streetAddress = landmark;
    }
    if (!streetAddress && displayName) {
        streetAddress = displayName
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)[0] || city;
    }
    if (!streetAddress) {
        streetAddress = city;
    }

    return { city, district, streetAddress };
}

export async function reverseGeocodePin(
    latInput: number,
    lngInput: number
): Promise<VerifiedLocationResult | null> {
    if (
        !Number.isFinite(latInput) ||
        !Number.isFinite(lngInput) ||
        latInput < -90 ||
        latInput > 90 ||
        lngInput < -180 ||
        lngInput > 180
    ) {
        return null;
    }

    const lat = Number(latInput.toFixed(6));
    const lng = Number(lngInput.toFixed(6));
    const apiKey = getGoogleMapsServerKey();

    if (apiKey) {
        try {
            const googleRes = await fetch(
                `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=ro&key=${encodeURIComponent(
                    apiKey
                )}`,
                {
                    cache: "no-store",
                    signal: AbortSignal.timeout(4500),
                }
            );

            if (googleRes.ok) {
                const data: any = await googleRes.json().catch(() => null);
                const results: any[] = Array.isArray(data?.results) ? data.results : [];
                if (data?.status === "OK" && results.length > 0) {
                    const primary = results[0];
                    const formattedAddress = String(primary.formatted_address || "").trim();

                    // Merge components across top results so sublocality/sector or locality isn't missed on rooftop hits
                    const mergedComponents: AddressComponentLike[] = [];
                    for (const r of results.slice(0, 4)) {
                        if (Array.isArray(r?.address_components)) {
                            mergedComponents.push(...r.address_components);
                        }
                    }

                    const primaryParsed = parseStructuredComponents(
                        Array.isArray(primary.address_components) ? primary.address_components : [],
                        formattedAddress
                    );
                    const fallbackParsed = parseStructuredComponents(mergedComponents, formattedAddress);

                    const city = primaryParsed.city || fallbackParsed.city;
                    const district = primaryParsed.district || fallbackParsed.district;
                    const streetAddress = primaryParsed.streetAddress || fallbackParsed.streetAddress || city;

                    if (city) {
                        return {
                            lat,
                            lng,
                            city,
                            district,
                            address: streetAddress,
                            formattedAddress: formattedAddress || [streetAddress, district, city].filter(Boolean).join(", "),
                            source: "google",
                        };
                    }
                }
            }
        } catch {
            // Fall through to Nominatim
        }
    }

    try {
        const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=ro`,
            {
                headers: { "User-Agent": "MyGenieEurope/1.0" },
                cache: "no-store",
                signal: AbortSignal.timeout(4500),
            }
        );

        if (nomRes.ok) {
            const nomData: any = await nomRes.json().catch(() => null);
            if (nomData && !nomData.error) {
                const displayName = String(nomData.display_name || "").trim();
                const parsed = parseNominatimComponents(nomData.address, displayName);
                if (parsed.city) {
                    return {
                        lat,
                        lng,
                        city: parsed.city,
                        district: parsed.district,
                        address: parsed.streetAddress || parsed.city,
                        formattedAddress: displayName || [parsed.streetAddress, parsed.district, parsed.city].filter(Boolean).join(", "),
                        source: "nominatim",
                    };
                }
            }
        }
    } catch {
        // Ignore network errors
    }

    return null;
}

export async function searchVerifiedPlaces(
    query: string,
    maxResults = 6
): Promise<{ places: PlaceSearchSuggestion[]; source: "google" | "nominatim" | "none" }> {
    const q = String(query || "").trim();
    if (q.length < 2) {
        return { places: [], source: "none" };
    }

    const apiKey = getGoogleMapsServerKey();
    if (apiKey) {
        try {
            const googleRes = await fetch("https://places.googleapis.com/v1/places:searchText", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Goog-Api-Key": apiKey,
                    "X-Goog-FieldMask":
                        "places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents",
                },
                body: JSON.stringify({
                    textQuery: q,
                    languageCode: "ro",
                    maxResultCount: maxResults,
                }),
                signal: AbortSignal.timeout(4500),
            });

            if (googleRes.ok) {
                const data = await googleRes.json();
                const places: PlaceSearchSuggestion[] = (data.places || [])
                    .filter(
                        (p: any) =>
                            typeof p.location?.latitude === "number" &&
                            typeof p.location?.longitude === "number"
                    )
                    .map((p: any) => {
                        const formattedAddress = String(p.formattedAddress || "").trim();
                        const displayName = String(p.displayName?.text || "").trim();
                        const parsed = parseStructuredComponents(
                            Array.isArray(p.addressComponents) ? p.addressComponents : [],
                            formattedAddress
                        );
                        const streetAddress = parsed.streetAddress || displayName || formattedAddress;
                        return {
                            id: p.id || `${p.location.latitude},${p.location.longitude}`,
                            name: displayName || streetAddress,
                            address: formattedAddress || streetAddress,
                            formattedAddress: formattedAddress || streetAddress,
                            streetAddress,
                            city: parsed.city,
                            district: parsed.district,
                            lat: Number(p.location.latitude.toFixed(6)),
                            lng: Number(p.location.longitude.toFixed(6)),
                        };
                    });

                return { places, source: "google" };
            }
        } catch (err) {
            console.error("Google Places search error:", err);
        }
    }

    try {
        const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&q=${encodeURIComponent(
                q
            )}&limit=${maxResults}&accept-language=ro`,
            {
                headers: { "User-Agent": "MyGenieEurope/1.0" },
                signal: AbortSignal.timeout(4500),
            }
        );
        if (nomRes.ok) {
            const nomData = await nomRes.json();
            const places: PlaceSearchSuggestion[] = (nomData || [])
                .filter((item: any) => Number.isFinite(parseFloat(item.lat)) && Number.isFinite(parseFloat(item.lon)))
                .map((item: any) => {
                    const displayName = String(item.display_name || "").trim();
                    const parsed = parseNominatimComponents(item.address, displayName);
                    const lat = Number(parseFloat(item.lat).toFixed(6));
                    const lng = Number(parseFloat(item.lon).toFixed(6));
                    return {
                        id: String(item.place_id || `${lat},${lng}`),
                        name: displayName.split(",")[0]?.trim() || parsed.streetAddress,
                        address: displayName,
                        formattedAddress: displayName,
                        streetAddress: parsed.streetAddress,
                        city: parsed.city,
                        district: parsed.district,
                        lat,
                        lng,
                    };
                });
            return { places, source: "nominatim" };
        }
    } catch (err) {
        console.error("Nominatim fallback error:", err);
    }

    return { places: [], source: "none" };
}

export function sanitizeAddressDetails(rawDetails?: string | null): string {
    if (!rawDetails) return "";
    return String(rawDetails)
        .replace(/[\r\n\t]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);
}

export function combineStreetAndDetails(streetAddress: string, rawDetails?: string | null): string {
    const base = String(streetAddress || "").trim();
    const details = sanitizeAddressDetails(rawDetails);
    if (!details) return base;
    if (!base) return details;
    if (base.toLowerCase().includes(details.toLowerCase())) {
        return base;
    }
    return `${base}, ${details}`;
}

/**
 * Enforces Option B on Space/Service create & update:
 * Always resolves `city`, `district`, and `address` from the verified map pin `(latitude, longitude)`.
 */
export async function enforceVerifiedLocationOnWrite(params: {
    latitude?: unknown;
    longitude?: unknown;
    addressDetails?: string | null;
    fallbackQuery?: string | null;
}): Promise<
    | { ok: true; location: VerifiedLocationResult }
    | { ok: false; error: string }
> {
    let lat = typeof params.latitude === "number" ? params.latitude : Number(params.latitude);
    let lng = typeof params.longitude === "number" ? params.longitude : Number(params.longitude);

    const hasValidCoords =
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180 &&
        !(lat === 0 && lng === 0);

    if (!hasValidCoords && params.fallbackQuery?.trim()) {
        const searched = await searchVerifiedPlaces(params.fallbackQuery.trim(), 1);
        const first = searched.places[0];
        if (first) {
            lat = first.lat;
            lng = first.lng;
        }
    }

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180 ||
        (lat === 0 && lng === 0)
    ) {
        return {
            ok: false,
            error: "Te rugăm să selectezi o adresă verificată din bara de căutare sau direct pe hartă.",
        };
    }

    const reversed = await reverseGeocodePin(lat, lng);
    if (!reversed || !reversed.city) {
        return {
            ok: false,
            error: "Nu am putut verifica orașul pentru punctul selectat pe hartă. Te rugăm să alegi o adresă validă.",
        };
    }

    const finalAddress = combineStreetAndDetails(reversed.address, params.addressDetails);

    return {
        ok: true,
        location: {
            ...reversed,
            address: finalAddress || reversed.city,
        },
    };
}
