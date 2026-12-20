import { PrismaClient } from "@prisma/client";
import {
    combineStreetAndDetails,
    reverseGeocodePin,
    searchVerifiedPlaces,
} from "../lib/location-verify";
import { buildSpaceSlug } from "../lib/seo";

const prisma = new PrismaClient();

function norm(s: string | null | undefined): string {
    return String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();
}

function extractExistingSubDetails(oldAddress: string): string {
    // Preserve explicit block/floor/apt details like "BL 13E" if present after a comma
    const parts = String(oldAddress || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    if (parts.length <= 1) return "";
    const extra = parts.slice(1).join(", ");
    if (/\b(bl|bloc|sc|scara|et|etaj|ap|apartament|corp)\b/i.test(extra)) {
        return extra;
    }
    return "";
}

async function main() {
    const allListings = await prisma.space.findMany({
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            name: true,
            slug: true,
            isService: true,
            city: true,
            district: true,
            address: true,
            latitude: true,
            longitude: true,
        },
    });

    console.log(`Inspecting ${allListings.length} spaces & services...\n`);

    for (const item of allListings) {
        let lat = item.latitude;
        let lng = item.longitude;

        const cityNorm = norm(item.city);
        const addrNorm = norm(item.address);

        let pinReversed =
            typeof lat === "number" && typeof lng === "number"
                ? await reverseGeocodePin(lat, lng)
                : null;

        // Case 1: Missing coordinates, OR both address and city explicitly repeat the city name (e.g. "Prague 8" / "Prague", "BERLIN" / "BERLIN")
        // while the coordinates point to a completely different country/city due to manual lat/lng typing.
        const addressExplicitlyMatchesTypedCity =
            Boolean(cityNorm) && Boolean(addrNorm) && addrNorm.includes(cityNorm);
        const pinCityMismatch =
            !pinReversed || (cityNorm && norm(pinReversed.city) !== cityNorm);

        if (!pinReversed || (addressExplicitlyMatchesTypedCity && pinCityMismatch)) {
            const query = [item.address, item.district, item.city]
                .map((x) => String(x || "").trim())
                .filter(Boolean)
                .join(", ");
            const searched = await searchVerifiedPlaces(query, 1);
            if (searched.places[0]) {
                lat = searched.places[0].lat;
                lng = searched.places[0].lng;
                pinReversed = await reverseGeocodePin(lat, lng);
            }
        }

        if (!pinReversed) {
            console.warn(`[SKIP] Could not resolve location for ${item.id} (${item.name})`);
            continue;
        }

        const extraDetails = extractExistingSubDetails(item.address);
        const nextAddress = combineStreetAndDetails(pinReversed.address, extraDetails);
        const nextCity = pinReversed.city;
        const nextDistrict = pinReversed.district;
        const nextLat = pinReversed.lat;
        const nextLng = pinReversed.lng;
        // Keep legacy spaces slug = null; update slug only on spaces that already have an SEO slug
        const nextSlug = item.slug ? buildSpaceSlug(nextCity, item.name, item.id) : null;

        const changed =
            item.city !== nextCity ||
            (item.district || "") !== nextDistrict ||
            item.address !== nextAddress ||
            item.latitude !== nextLat ||
            item.longitude !== nextLng ||
            item.slug !== nextSlug;

        if (changed) {
            await prisma.space.update({
                where: { id: item.id },
                data: {
                    city: nextCity,
                    district: nextDistrict,
                    address: nextAddress,
                    latitude: nextLat,
                    longitude: nextLng,
                    ...(item.slug ? { slug: nextSlug } : {}),
                },
            });
            console.log(
                `[FIXED] ${item.isService ? "SERVICE" : "SPACE"} "${item.name.trim()}" (${item.id})\n` +
                    `   BEFORE: ${item.address} | ${item.district || "-"} | ${item.city} (${item.latitude}, ${item.longitude})${item.slug ? ` [slug: ${item.slug}]` : ""}\n` +
                    `   AFTER : ${nextAddress} | ${nextDistrict || "-"} | ${nextCity} (${nextLat}, ${nextLng})${nextSlug ? ` [slug: ${nextSlug}]` : ""}\n`
            );
        } else {
            console.log(
                `[OK]    ${item.isService ? "SERVICE" : "SPACE"} "${item.name.trim()}" -> ${nextAddress}, ${nextCity} (${nextLat}, ${nextLng})`
            );
        }
    }

    await prisma.$disconnect();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
