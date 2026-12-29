import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import { reverseGeocodePin } from "@/lib/location-verify";

const ALLOWED_ROLES = new Set(["OWNER", "SERVICE_OWNER", "ADMIN"]);

export async function GET(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const resolved = await resolveAuthenticatedUser(session);
    const role = resolved?.role || (session.user as any)?.role;
    if (!role || !ALLOWED_ROLES.has(role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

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
