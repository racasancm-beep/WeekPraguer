"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Loader2, MapPin, Plus, X, KeyRound, ShieldCheck, MessageSquare, Sparkles, Clock, CheckCircle2 } from "lucide-react";
import MapComponent from "@/components/ui/map-component";
import { OptimizedListingImage } from "@/components/ui/optimized-listing-image";
import { AMENITIES_OPTIONS } from "@/lib/constants/amenities";
import { compressImageFile } from "@/lib/image-compress";
import {
    hydrateSpaceAmenitiesForForm,
    buildAmenitiesPayload,
    parseFreeTextSpecifications,
} from "@/lib/amenities-utils";
import { useLanguage } from "@/lib/i18n/language-context";

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
    "bucurești": { lat: 44.4268, lng: 26.1025 },
    "bucuresti": { lat: 44.4268, lng: 26.1025 },
    "bucharest": { lat: 44.4268, lng: 26.1025 },
    "cluj-napoca": { lat: 46.7712, lng: 23.6236 },
    "cluj": { lat: 46.7712, lng: 23.6236 },
    "timișoara": { lat: 45.7489, lng: 21.2087 },
    "timisoara": { lat: 45.7489, lng: 21.2087 },
    "iași": { lat: 47.1585, lng: 27.6014 },
    "iasi": { lat: 47.1585, lng: 27.6014 },
    "constanța": { lat: 44.1792, lng: 28.6499 },
    "constanta": { lat: 44.1792, lng: 28.6499 },
    "brașov": { lat: 45.6427, lng: 25.5887 },
    "brasov": { lat: 45.6427, lng: 25.5887 },
    "craiova": { lat: 44.3302, lng: 23.7949 },
    "galați": { lat: 45.4353, lng: 28.008 },
    "galati": { lat: 45.4353, lng: 28.008 },
    "oradea": { lat: 47.0465, lng: 21.9189 },
    "sibiu": { lat: 45.7983, lng: 24.1256 },
    "prague": { lat: 50.0755, lng: 14.4378 },
    "praha": { lat: 50.0755, lng: 14.4378 },
    "praga": { lat: 50.0755, lng: 14.4378 },
    "budapest": { lat: 47.4979, lng: 19.0402 },
    "budapesta": { lat: 47.4979, lng: 19.0402 },
    "vienna": { lat: 48.2082, lng: 16.3738 },
    "wien": { lat: 48.2082, lng: 16.3738 },
    "viena": { lat: 48.2082, lng: 16.3738 },
    "berlin": { lat: 52.52, lng: 13.405 },
    "munich": { lat: 48.1351, lng: 11.582 },
    "munchen": { lat: 48.1351, lng: 11.582 },
    "warsaw": { lat: 52.2297, lng: 21.0122 },
    "bratislava": { lat: 48.1486, lng: 17.1077 },
};

const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
    "prague 1": { lat: 50.0875, lng: 14.4213 },
    "praha 1": { lat: 50.0875, lng: 14.4213 },
    "prague 2": { lat: 50.0742, lng: 14.4376 },
    "praha 2": { lat: 50.0742, lng: 14.4376 },
    "prague 3": { lat: 50.0837, lng: 14.4659 },
    "praha 3": { lat: 50.0837, lng: 14.4659 },
    "prague 4": { lat: 50.0378, lng: 14.4494 },
    "praha 4": { lat: 50.0378, lng: 14.4494 },
    "prague 5": { lat: 50.0566, lng: 14.3712 },
    "praha 5": { lat: 50.0566, lng: 14.3712 },
    "prague 6": { lat: 50.0994, lng: 14.3547 },
    "praha 6": { lat: 50.0994, lng: 14.3547 },
    "prague 7": { lat: 50.1038, lng: 14.4307 },
    "praha 7": { lat: 50.1038, lng: 14.4307 },
    "prague 8": { lat: 50.1086, lng: 14.4764 },
    "praha 8": { lat: 50.1086, lng: 14.4764 },
    "prague 9": { lat: 50.1116, lng: 14.5105 },
    "praha 9": { lat: 50.1116, lng: 14.5105 },
    "prague 10": { lat: 50.0686, lng: 14.4876 },
    "praha 10": { lat: 50.0686, lng: 14.4876 },
    "sector 1": { lat: 44.4678, lng: 26.0781 },
    "sector 2": { lat: 44.4495, lng: 26.1322 },
    "sector 3": { lat: 44.4178, lng: 26.1558 },
    "sector 4": { lat: 44.3879, lng: 26.1194 },
    "sector 5": { lat: 44.4072, lng: 26.0596 },
    "sector 6": { lat: 44.4342, lng: 26.0188 },
};

async function geocodeQuery(query: string): Promise<{ lat: number; lng: number; label?: string } | null> {
    const q = query.trim();
    if (q.length < 2) return null;
    try {
        const res = await fetch(`/api/maps/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
            const data = await res.json();
            const first = data.places?.[0];
            if (first && typeof first.lat === "number" && typeof first.lng === "number") {
                return {
                    lat: Number(first.lat.toFixed(6)),
                    lng: Number(first.lng.toFixed(6)),
                    label: first.name || first.address || q,
                };
            }
        }
    } catch {
        // Ignore network errors and rely on fallback
    }
    return null;
}

interface LocalitySuggestion {
    name: string;
    region?: string;
    lat?: number;
    lng?: number;
}

const LOCALITY_SUGGESTIONS: LocalitySuggestion[] = [
    { name: "București", region: "România", lat: 44.4268, lng: 26.1025 },
    { name: "Cluj-Napoca", region: "Cluj, România", lat: 46.7712, lng: 23.6236 },
    { name: "Timișoara", region: "Timiș, România", lat: 45.7489, lng: 21.2087 },
    { name: "Iași", region: "Iași, România", lat: 47.1585, lng: 27.6014 },
    { name: "Constanța", region: "Constanța, România", lat: 44.1792, lng: 28.6499 },
    { name: "Brașov", region: "Brașov, România", lat: 45.6427, lng: 25.5887 },
    { name: "Craiova", region: "Dolj, România", lat: 44.3302, lng: 23.7949 },
    { name: "Galați", region: "Galați, România", lat: 45.4353, lng: 28.008 },
    { name: "Oradea", region: "Bihor, România", lat: 47.0465, lng: 21.9189 },
    { name: "Sibiu", region: "Sibiu, România", lat: 45.7983, lng: 24.1256 },
    { name: "Ploiești", region: "Prahova, România", lat: 44.9462, lng: 26.0254 },
    { name: "Brăila", region: "Brăila, România", lat: 45.2692, lng: 27.9575 },
    { name: "Arad", region: "Arad, România", lat: 46.1866, lng: 21.3123 },
    { name: "Pitești", region: "Argeș, România", lat: 44.8565, lng: 24.8692 },
    { name: "Bacău", region: "Bacău, România", lat: 46.567, lng: 26.9146 },
    { name: "Târgu Mureș", region: "Mureș, România", lat: 46.5386, lng: 24.5575 },
    { name: "Baia Mare", region: "Maramureș, România", lat: 47.6567, lng: 23.585 },
    { name: "Buzău", region: "Buzău, România", lat: 45.1517, lng: 26.8236 },
    { name: "Botoșani", region: "Botoșani, România", lat: 47.7486, lng: 26.6695 },
    { name: "Satu Mare", region: "Satu Mare, România", lat: 47.8017, lng: 22.8576 },
    { name: "Râmnicu Vâlcea", region: "Vâlcea, România", lat: 45.0997, lng: 24.3693 },
    { name: "Suceava", region: "Suceava, România", lat: 47.6635, lng: 26.2732 },
    { name: "Piatra Neamț", region: "Neamț, România", lat: 46.9275, lng: 26.3708 },
    { name: "Târgu Jiu", region: "Gorj, România", lat: 45.0378, lng: 23.2747 },
    { name: "Târgoviște", region: "Dâmbovița, România", lat: 44.9254, lng: 25.4567 },
    { name: "Focșani", region: "Vrancea, România", lat: 45.6997, lng: 27.1797 },
    { name: "Bistrița", region: "Bistrița-Năsăud, România", lat: 47.1329, lng: 24.5005 },
    { name: "Tulcea", region: "Tulcea, România", lat: 45.1716, lng: 28.7914 },
    { name: "Alba Iulia", region: "Alba, România", lat: 46.0667, lng: 23.58 },
    { name: "Giurgiu", region: "Giurgiu, România", lat: 43.9037, lng: 25.9699 },
    { name: "Deva", region: "Hunedoara, România", lat: 45.8833, lng: 22.9 },
    { name: "Zalău", region: "Sălaj, România", lat: 47.1846, lng: 23.0574 },
    { name: "Sfântu Gheorghe", region: "Covasna, România", lat: 45.8667, lng: 25.7833 },
    { name: "Miercurea Ciuc", region: "Harghita, România", lat: 46.3594, lng: 25.8017 },
    { name: "Corbeanca", region: "Ilfov, România", lat: 44.5889, lng: 26.0361 },
    { name: "Otopeni", region: "Ilfov, România", lat: 44.5498, lng: 26.0706 },
    { name: "Voluntari", region: "Ilfov, România", lat: 44.4922, lng: 26.1914 },
    { name: "Sinaia", region: "Prahova, România", lat: 45.35, lng: 25.55 },
    { name: "Predeal", region: "Brașov, România", lat: 45.5047, lng: 25.5764 },
    { name: "Poiana Brașov", region: "Brașov, România", lat: 45.5956, lng: 25.5514 },
    { name: "Mamaia", region: "Constanța, România", lat: 44.245, lng: 28.622 },
    { name: "Prague", region: "Czechia", lat: 50.0755, lng: 14.4378 },
    { name: "Budapest", region: "Hungary", lat: 47.4979, lng: 19.0402 },
    { name: "Budapesta", region: "Ungaria", lat: 47.4979, lng: 19.0402 },
    { name: "Vienna", region: "Austria", lat: 48.2082, lng: 16.3738 },
    { name: "Viena", region: "Austria", lat: 48.2082, lng: 16.3738 },
    { name: "Berlin", region: "Germany", lat: 52.52, lng: 13.405 },
    { name: "Munich", region: "Germany", lat: 48.1351, lng: 11.582 },
    { name: "Warsaw", region: "Poland", lat: 52.2297, lng: 21.0122 },
    { name: "Bratislava", region: "Slovakia", lat: 48.1486, lng: 17.1077 },
    { name: "Sofia", region: "Bulgaria", lat: 42.6977, lng: 23.3219 },
    { name: "London", region: "United Kingdom", lat: 51.5072, lng: -0.1276 },
    { name: "Paris", region: "France", lat: 48.8566, lng: 2.3522 },
    { name: "Rome", region: "Italy", lat: 41.9028, lng: 12.4964 },
    { name: "Madrid", region: "Spain", lat: 40.4168, lng: -3.7038 },
    { name: "Amsterdam", region: "Netherlands", lat: 52.3676, lng: 4.9041 },
];

function normalizeLocalityText(input: string): string {
    return input
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();
}

const PRESET_SERVICE_CATEGORIES = [
    "Curățenie & Igienizare",
    "Securitate & Pază",
    "Asistență IT & Tehnică",
    "Catering & Evenimente",
    "Foto & Video Pro",
    "Design & Arhitectură",
    "Consultanță Juridică & Financiară",
    "Sonorizare & DJ",
    "Decor & Flori",
    "Hostess & Protocol",
];

const DEFAULT_REMINDER_24H_TEMPLATE =
    "Bună ziua, {nume_client}! Vă reamintim că rezervarea dumneavoastră pentru {nume_spatiu} începe în 24 de ore ({ora_inceput}). Cod acces: {cod_acces}.";
const DEFAULT_REMINDER_12H_TEMPLATE =
    "Bună ziua, {nume_client}! Vă reamintim că în 12 ore de la primirea acestui mesaj trebuie să eliberați spațiul {nume_spatiu} conform rezervării efectuate (check-out: {ora_sfarsit}). Vă mulțumim!";

const formSchema = z.object({
    name: z.string().min(2, "Required"),
    description: z.string().min(3, "Required").max(3000, "Maximum characters exceeded"),
    category: z.string().optional().default("coworking"),
    address: z.string().min(2, "Required"),
    city: z.string().default("București"),
    district: z.string().optional(),
    latitude: z.coerce.number().optional(),
    longitude: z.coerce.number().optional(),
    size: z.coerce.number().optional().default(1),
    capacity: z.coerce.number().int().optional().default(1),
    officeCount: z.coerce.number().int().optional().default(1),
    accessCode: z.string().optional().default(""),
    reminder24hTemplate: z.string().optional().default(""),
    reminder12hTemplate: z.string().optional().default(""),
    hourlyRate: z.coerce.number().positive(),
    dailyRate: z.coerce.number().optional(),
    weekendRate: z.coerce.number().optional(),
    hasFlexiblePolicy: z.boolean().default(true),
    priceFlexible: z.coerce.number().optional().nullable(),
    hasModeratePolicy: z.boolean().default(false),
    priceModerate: z.coerce.number().optional().nullable(),
    hasNonRefundablePolicy: z.boolean().default(false),
    priceNonRefundable: z.coerce.number().optional().nullable(),
    hasWifi: z.boolean().default(true),
    hasProjector: z.boolean().default(false),
    hasKitchen: z.boolean().default(false),
    hasParking: z.boolean().default(false),
    hasAC: z.boolean().default(false),
    selfCleaning: z.boolean().default(false),
    active: z.boolean().default(true),
    amenitiesList: z.array(z.string()).default([]),
});

type SpaceFormInput = z.input<typeof formSchema>;
type SpaceFormOutput = z.output<typeof formSchema>;

interface SpaceFormProps {
    initialData?: any;
    spaceId?: string;
    onSuccess?: (updatedSpace: any) => void;
    onCancel?: () => void;
}

export function SpaceForm({ initialData, spaceId, onSuccess, onCancel }: SpaceFormProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: session } = useSession();
    const { t, translateAmenity } = useLanguage();
    const targetSpaceId = spaceId || initialData?.id;
    const isEditMode = Boolean(targetSpaceId);

    const sessionRole = (session?.user as any)?.role;
    const isServiceRole = sessionRole === "SERVICE_OWNER";
    const initialIsService = Boolean(
        initialData?.isService ||
        initialData?.listingType === "SERVICE" ||
        isServiceRole ||
        searchParams?.get("type") === "SERVICE"
    );

    const [listingType, setListingType] = useState<"SPACE" | "SERVICE">(
        initialIsService ? "SERVICE" : "SPACE"
    );

    const initialServiceCat = initialData?.serviceCategory || initialData?.category || PRESET_SERVICE_CATEGORIES[0];
    const isInitialPreset = PRESET_SERVICE_CATEGORIES.includes(initialServiceCat);
    const [serviceCategory, setServiceCategory] = useState<string>(isInitialPreset ? initialServiceCat : "__CUSTOM__");
    const [customCategory, setCustomCategory] = useState<string>(!isInitialPreset && initialData?.serviceCategory ? initialData.serviceCategory : "");
    const [availableHours, setAvailableHours] = useState<string>(initialData?.availableHours || "09:00 - 18:00");

    const [loading, setLoading] = useState(false);
    const [geocoding, setGeocoding] = useState(false);
    const [mapZoom, setMapZoom] = useState<number>(isEditMode ? 14 : 13);
    const [mapFocusLabel, setMapFocusLabel] = useState<string>(
        initialData?.city
            ? initialData?.district
                ? `${initialData.city} → ${initialData.district}`
                : initialData.city
            : "București"
    );
    const [photos, setPhotos] = useState<string[]>(
        initialData?.photos?.map((p: any) => (typeof p === "string" ? p : p.url)).filter(Boolean) || []
    );
    const [photoUrl, setPhotoUrl] = useState("");
    const [uploadingPhotosCount, setUploadingPhotosCount] = useState(0);
    const r2FallbackNotifiedRef = useRef(false);
    const geocodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const stepTwoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const citySuggestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const reverseAbortRef = useRef<AbortController | null>(null);
    const geocodeRequestIdRef = useRef<number>(0);
    const skipForwardGeocodeRef = useRef<{ city: string; district: string; address: string } | null>(null);
    const cityAutocompleteRef = useRef<HTMLDivElement | null>(null);
    const lastResolvedCityRef = useRef<string>((initialData?.city || "").trim().toLowerCase());
    const initialLocationRef = useRef({
        city: (initialData?.city || "").trim(),
        district: (initialData?.district || "").trim(),
        address: (initialData?.address || "").trim(),
    });
    const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
    const [citySuggestions, setCitySuggestions] = useState<LocalitySuggestion[]>(LOCALITY_SUGGESTIONS.slice(0, 8));
    const [highlightedCityIndex, setHighlightedCityIndex] = useState(-1);

    const initialAmenitiesState = useMemo(
        () =>
            hydrateSpaceAmenitiesForForm(
                initialData?.amenitiesList,
                {
                    hasWifi: initialData?.hasWifi ?? true,
                    hasProjector: initialData?.hasProjector ?? false,
                    hasKitchen: initialData?.hasKitchen ?? false,
                    hasAC: initialData?.hasAC ?? false,
                    hasParking: initialData?.hasParking ?? false,
                },
                !initialData
            ),
        [initialData]
    );
    const [customSpecsText, setCustomSpecsText] = useState<string>(initialAmenitiesState.customSpecsText);
    const [extraChargeText, setExtraChargeText] = useState<string>(initialAmenitiesState.extraChargeText);

    const form = useForm<SpaceFormInput, unknown, SpaceFormOutput>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: initialData?.name || "",
            description: initialData?.description || "",
            category: initialData?.category || "coworking",
            address: initialData?.address || "",
            city: initialData?.city || "",
            district: initialData?.district || "",
            latitude: typeof initialData?.latitude === "number" ? initialData.latitude : 44.4268,
            longitude: typeof initialData?.longitude === "number" ? initialData.longitude : 26.1025,
            size: initialData?.size ?? 50,
            capacity: initialData?.capacity ?? 10,
            officeCount: initialData?.officeCount ?? 1,
            accessCode: initialData?.accessCode || "",
            reminder24hTemplate: initialData?.reminder24hTemplate?.trim()
                ? initialData.reminder24hTemplate
                : DEFAULT_REMINDER_24H_TEMPLATE,
            reminder12hTemplate: initialData?.reminder12hTemplate?.trim()
                ? initialData.reminder12hTemplate
                : DEFAULT_REMINDER_12H_TEMPLATE,
            hourlyRate: initialData?.hourlyRate ?? 100,
            dailyRate: initialData?.dailyRate ?? 600,
            weekendRate: initialData?.weekendRate ?? 1100,
            hasFlexiblePolicy: initialData?.hasFlexiblePolicy ?? true,
            priceFlexible: initialData?.priceFlexible ?? initialData?.hourlyRate ?? 100,
            hasModeratePolicy: Boolean(initialData?.hasModeratePolicy),
            priceModerate: initialData?.priceModerate ?? (initialData?.hourlyRate ? Math.round(initialData.hourlyRate * 0.9) : 90),
            hasNonRefundablePolicy: Boolean(initialData?.hasNonRefundablePolicy),
            priceNonRefundable: initialData?.priceNonRefundable ?? (initialData?.hourlyRate ? Math.round(initialData.hourlyRate * 0.8) : 80),
            hasWifi: initialAmenitiesState.presetAmenities.includes("High-Speed Wi-Fi"),
            hasProjector: initialAmenitiesState.presetAmenities.includes("Whiteboards/Projectors"),
            hasKitchen: initialAmenitiesState.presetAmenities.includes("Kitchen Access"),
            hasParking: initialAmenitiesState.presetAmenities.includes("On-site Parking"),
            hasAC: initialAmenitiesState.presetAmenities.includes("Air Conditioning"),
            selfCleaning: initialData?.selfCleaning ?? false,
            active: initialData?.active ?? true,
            amenitiesList: initialAmenitiesState.presetAmenities,
        },
    });

    const watchedCity = form.watch("city") || "";
    const watchedDistrict = form.watch("district") || "";
    const watchedAddress = form.watch("address") || "";
    const watchedLat = form.watch("latitude");
    const watchedLng = form.watch("longitude");

    const updateCoordinates = useCallback(
        (lat: number, lng: number, zoomLevel?: number, focusText?: string) => {
            const roundedLat = Number(lat.toFixed(6));
            const roundedLng = Number(lng.toFixed(6));
            form.setValue("latitude", roundedLat, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            form.setValue("longitude", roundedLng, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            if (typeof zoomLevel === "number") {
                setMapZoom(zoomLevel);
            }
            if (focusText) {
                setMapFocusLabel(focusText);
            }
        },
        [form]
    );

    // Automatically open Google Map at City first, then move to District / Address and update Latitude & Longitude
    useEffect(() => {
        if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
        if (stepTwoTimerRef.current) clearTimeout(stepTwoTimerRef.current);

        const cityClean = watchedCity.trim();
        const districtClean = watchedDistrict.trim();
        const addressClean = watchedAddress.trim();

        if (!cityClean && !districtClean && !addressClean) return;

        // Skip forward geocoding when fields were just populated by clicking/dragging on the map
        if (
            skipForwardGeocodeRef.current &&
            skipForwardGeocodeRef.current.city === cityClean &&
            skipForwardGeocodeRef.current.district === districtClean &&
            skipForwardGeocodeRef.current.address === addressClean
        ) {
            skipForwardGeocodeRef.current = null;
            return;
        }

        // In edit mode, do not overwrite saved coordinates until the user modifies city, district, or address
        if (
            isEditMode &&
            cityClean === initialLocationRef.current.city &&
            districtClean === initialLocationRef.current.district &&
            addressClean === initialLocationRef.current.address
        ) {
            return;
        }

        const reqId = ++geocodeRequestIdRef.current;

        // Instant lookup for known City so map jumps immediately while typing
        const cityNorm = cityClean.toLowerCase();
        const localCity = CITY_COORDS[cityNorm];
        const cityChanged = Boolean(cityNorm && cityNorm !== lastResolvedCityRef.current);

        if (cityChanged && localCity) {
            lastResolvedCityRef.current = cityNorm;
            updateCoordinates(localCity.lat, localCity.lng, 12, cityClean);
        }

        // Wait until the user finishes typing (>= 4 chars or a known city match) before querying remote geocoder
        if (!localCity && cityClean.length < 4 && !districtClean && !addressClean) {
            return;
        }

        geocodeTimerRef.current = setTimeout(async () => {
            if (reqId !== geocodeRequestIdRef.current) return;
            setGeocoding(true);
            try {
                // Step 1: Ensure Google Map opens at the City location first whenever City is set/changed
                let cityCoords = localCity || null;
                if (cityClean && cityClean.length >= 4 && (!cityCoords || cityChanged)) {
                    const remoteCity = await geocodeQuery(cityClean);
                    if (reqId !== geocodeRequestIdRef.current) return;
                    if (remoteCity) {
                        cityCoords = { lat: remoteCity.lat, lng: remoteCity.lng };
                    }
                    if (cityCoords) {
                        lastResolvedCityRef.current = cityNorm;
                        updateCoordinates(cityCoords.lat, cityCoords.lng, 12, cityClean);
                    }
                }

                // Step 2: If District (or Address) is set, move from the City to the District and update Lat/Lng
                const targetSubLocation = districtClean || addressClean;
                if (targetSubLocation && targetSubLocation.toLowerCase() !== cityNorm) {
                    const runDistrictMove = async () => {
                        if (reqId !== geocodeRequestIdRef.current) return;
                        const distKey = targetSubLocation.toLowerCase();
                        const quickDist = DISTRICT_COORDS[distKey];
                        if (quickDist) {
                            updateCoordinates(
                                quickDist.lat,
                                quickDist.lng,
                                14,
                                cityClean ? `${cityClean} → ${targetSubLocation}` : targetSubLocation
                            );
                        }

                        // Query Google Maps Places API for exact District + Address in that City
                        const fullQuery = [
                            addressClean && addressClean.toLowerCase() !== distKey ? addressClean : "",
                            districtClean,
                            cityClean,
                        ]
                            .filter(Boolean)
                            .join(", ");

                        const remoteDistrict = await geocodeQuery(fullQuery);
                        if (reqId !== geocodeRequestIdRef.current) return;
                        if (remoteDistrict) {
                            updateCoordinates(
                                remoteDistrict.lat,
                                remoteDistrict.lng,
                                addressClean && addressClean.toLowerCase() !== distKey ? 15 : 14,
                                cityClean ? `${cityClean} → ${districtClean || addressClean}` : fullQuery
                            );
                        }
                        if (reqId === geocodeRequestIdRef.current) {
                            setGeocoding(false);
                        }
                    };

                    if (cityChanged) {
                        stepTwoTimerRef.current = setTimeout(runDistrictMove, 650);
                        return;
                    } else {
                        await runDistrictMove();
                        return;
                    }
                }
            } finally {
                if (reqId === geocodeRequestIdRef.current) {
                    setGeocoding(false);
                }
            }
        }, 380);

        return () => {
            if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
            if (stepTwoTimerRef.current) clearTimeout(stepTwoTimerRef.current);
        };
    }, [watchedCity, watchedDistrict, watchedAddress, isEditMode, updateCoordinates]);

    // Close city autocomplete dropdown on outside click
    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (cityAutocompleteRef.current && !cityAutocompleteRef.current.contains(e.target as Node)) {
                setCityDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);

    // Filter local locality suggestions immediately and merge remote autocomplete matches while typing
    useEffect(() => {
        if (citySuggestTimerRef.current) clearTimeout(citySuggestTimerRef.current);

        const qNorm = normalizeLocalityText(watchedCity);
        const prefixMatches = qNorm
            ? LOCALITY_SUGGESTIONS.filter((item) => normalizeLocalityText(item.name).startsWith(qNorm))
            : LOCALITY_SUGGESTIONS.slice(0, 8);
        const containsMatches = qNorm
            ? LOCALITY_SUGGESTIONS.filter(
                  (item) =>
                      !normalizeLocalityText(item.name).startsWith(qNorm) &&
                      normalizeLocalityText(item.name).includes(qNorm)
              )
            : [];
        const localFiltered = [...prefixMatches, ...containsMatches].slice(0, 8);
        setCitySuggestions(localFiltered);

        if (!cityDropdownOpen || watchedCity.trim().length < 2) {
            return;
        }

        let cancelled = false;
        citySuggestTimerRef.current = setTimeout(async () => {
            try {
                const res = await fetch(`/api/maps/search?q=${encodeURIComponent(watchedCity.trim())}`);
                if (!res.ok || cancelled) return;
                const data = await res.json();
                const remoteList: LocalitySuggestion[] = (data?.places || []).map((p: any) => {
                    const rawName = String(p.name || "").split(",")[0].trim() || String(p.address || "").split(",")[0].trim();
                    const addressParts = String(p.address || "")
                        .split(",")
                        .map((s: string) => s.trim())
                        .filter(Boolean);
                    const regionLabel =
                        addressParts.length > 1
                            ? addressParts.slice(1, 3).join(", ")
                            : String(p.address || "");
                    return {
                        name: rawName,
                        region: regionLabel,
                        lat: typeof p.lat === "number" ? Number(p.lat.toFixed(6)) : undefined,
                        lng: typeof p.lng === "number" ? Number(p.lng.toFixed(6)) : undefined,
                    };
                });

                const seen = new Set(localFiltered.map((x) => normalizeLocalityText(x.name)));
                const merged = [...localFiltered];
                for (const item of remoteList) {
                    const key = normalizeLocalityText(item.name);
                    if (!key || seen.has(key)) continue;
                    seen.add(key);
                    merged.push(item);
                    if (merged.length >= 10) break;
                }
                if (!cancelled) {
                    setCitySuggestions(merged);
                }
            } catch {
                // Keep instant local matches on network error
            }
        }, 280);

        return () => {
            cancelled = true;
            if (citySuggestTimerRef.current) clearTimeout(citySuggestTimerRef.current);
        };
    }, [watchedCity, cityDropdownOpen]);

    const selectLocalitySuggestion = useCallback(
        (item: LocalitySuggestion) => {
            if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
            if (stepTwoTimerRef.current) clearTimeout(stepTwoTimerRef.current);
            geocodeRequestIdRef.current += 1;
            setGeocoding(false);
            setCityDropdownOpen(false);
            setHighlightedCityIndex(-1);

            const cityNorm = item.name.trim().toLowerCase();
            lastResolvedCityRef.current = cityNorm;

            const existingDistrict = (form.getValues("district") || "").trim();
            const existingAddress = (form.getValues("address") || "").trim();
            skipForwardGeocodeRef.current = {
                city: item.name,
                district: existingDistrict,
                address: existingAddress,
            };

            form.setValue("city", item.name, { shouldValidate: true, shouldDirty: true, shouldTouch: true });

            if (typeof item.lat === "number" && typeof item.lng === "number") {
                updateCoordinates(item.lat, item.lng, 13, item.name);
            } else {
                const known = CITY_COORDS[cityNorm];
                if (known) {
                    updateCoordinates(known.lat, known.lng, 13, item.name);
                }
            }
        },
        [form, updateCoordinates]
    );

    const handleMapLocationPick = useCallback(
        async (newLat: number, newLng: number, currentZoom?: number) => {
            if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
            if (stepTwoTimerRef.current) clearTimeout(stepTwoTimerRef.current);
            geocodeRequestIdRef.current += 1;

            const targetZoom = typeof currentZoom === "number" ? Math.max(currentZoom, 14) : Math.max(mapZoom, 14);
            updateCoordinates(newLat, newLng, targetZoom);
            setCityDropdownOpen(false);

            if (reverseAbortRef.current) {
                reverseAbortRef.current.abort();
            }
            const controller = new AbortController();
            reverseAbortRef.current = controller;
            setGeocoding(true);

            try {
                const res = await fetch(
                    `/api/maps/reverse?lat=${encodeURIComponent(newLat)}&lng=${encodeURIComponent(newLng)}`,
                    { signal: controller.signal }
                );
                if (!res.ok || controller.signal.aborted) return;
                const data = await res.json();

                const currentCity = (form.getValues("city") || "").trim();
                const currentDistrict = (form.getValues("district") || "").trim();
                const resolvedCity = (data.city || currentCity || "").trim();
                const resolvedDistrict =
                    typeof data.district === "string" && data.district.trim()
                        ? data.district.trim()
                        : currentDistrict;
                const resolvedAddress =
                    (data.address && String(data.address).trim()) ||
                    (data.formattedAddress && String(data.formattedAddress).trim()) ||
                    `${newLat.toFixed(6)}, ${newLng.toFixed(6)}`;

                skipForwardGeocodeRef.current = {
                    city: resolvedCity,
                    district: resolvedDistrict,
                    address: resolvedAddress,
                };
                if (resolvedCity) {
                    lastResolvedCityRef.current = resolvedCity.toLowerCase();
                    form.setValue("city", resolvedCity, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                }
                form.setValue("district", resolvedDistrict, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                form.setValue("address", resolvedAddress, { shouldValidate: true, shouldDirty: true, shouldTouch: true });

                const labelParts = [resolvedCity, resolvedDistrict].filter(Boolean);
                setMapFocusLabel(
                    labelParts.length > 0 ? labelParts.join(" · ") : `${newLat.toFixed(4)}, ${newLng.toFixed(4)}`
                );
            } catch {
                // Keep exact clicked coordinates even if offline
            } finally {
                if (!controller.signal.aborted) {
                    setGeocoding(false);
                }
            }
        },
        [form, mapZoom, updateCoordinates]
    );

    const addPhoto = () => {
        if (!photoUrl.trim()) return;
        setPhotos([...photos, photoUrl.trim()]);
        setPhotoUrl("");
    };

    const removePhoto = (index: number) => {
        setPhotos(photos.filter((_, i) => i !== index));
    };

    const onSubmit = async (values: SpaceFormOutput) => {
        setLoading(true);
        try {
            let finalLat = Number(values.latitude);
            let finalLng = Number(values.longitude);

            const locationChanged =
                !isEditMode ||
                values.city?.trim() !== initialLocationRef.current.city ||
                (values.district || "").trim() !== initialLocationRef.current.district ||
                values.address?.trim() !== initialLocationRef.current.address;

            const locationQuery = [values.address, values.district, values.city]
                .map((s) => s?.trim())
                .filter(Boolean)
                .join(", ");

            if (locationQuery && locationChanged) {
                const resolved = await geocodeQuery(locationQuery);
                if (resolved) {
                    finalLat = resolved.lat;
                    finalLng = resolved.lng;
                    updateCoordinates(finalLat, finalLng, 14, locationQuery);
                }
            }

            const finalPhotos =
                photos.length > 0
                    ? photos
                    : photoUrl.trim()
                    ? [photoUrl.trim()]
                    : ["https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80"];

            const isServiceListing = listingType === "SERVICE";

            if (!isServiceListing) {
                const hasFlex = Boolean(values.hasFlexiblePolicy);
                const hasMod = Boolean(values.hasModeratePolicy);
                const hasNonRef = Boolean(values.hasNonRefundablePolicy);

                if (!hasFlex && !hasMod && !hasNonRef) {
                    toast.error(t("policy.owner.atLeastOneRequired") || "Trebuie să selectezi cel puțin o opțiune de preț pentru spațiu.");
                    setLoading(false);
                    return;
                }

                if (hasFlex && (!values.priceFlexible || Number(values.priceFlexible) <= 0)) {
                    toast.error("Te rugăm să introduci prețul pentru Politica Flexibilă.");
                    setLoading(false);
                    return;
                }
                if (hasMod && (!values.priceModerate || Number(values.priceModerate) <= 0)) {
                    toast.error("Te rugăm să introduci prețul pentru Politica Moderată.");
                    setLoading(false);
                    return;
                }
                if (hasNonRef && (!values.priceNonRefundable || Number(values.priceNonRefundable) <= 0)) {
                    toast.error("Te rugăm să introduci prețul pentru Preț Special (Nerambursabil).");
                    setLoading(false);
                    return;
                }
            }

            const endpoint = isEditMode ? `/api/spaces/${targetSpaceId}` : "/api/owner/spaces";
            const method = isEditMode ? "PUT" : "POST";

            const resolvedServiceCategory =
                serviceCategory === "__CUSTOM__" ? customCategory.trim() : serviceCategory;

            const activePrices = !isServiceListing
                ? [
                      values.hasFlexiblePolicy ? Number(values.priceFlexible) : null,
                      values.hasModeratePolicy ? Number(values.priceModerate) : null,
                      values.hasNonRefundablePolicy ? Number(values.priceNonRefundable) : null,
                  ].filter((p): p is number => typeof p === "number" && p > 0)
                : [];
            const effectiveHourlyRate = !isServiceListing && activePrices.length > 0 ? Math.min(...activePrices) : values.hourlyRate;
            const amenitiesPayload = !isServiceListing
                ? buildAmenitiesPayload(values.amenitiesList || [], customSpecsText, extraChargeText)
                : {
                      amenitiesList: values.amenitiesList || [],
                      hasWifi: Boolean(values.hasWifi),
                      hasProjector: Boolean(values.hasProjector),
                      hasKitchen: Boolean(values.hasKitchen),
                      hasAC: Boolean(values.hasAC),
                      hasParking: Boolean(values.hasParking),
                  };

            const response = await fetch(endpoint, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...values,
                    ...amenitiesPayload,
                    hourlyRate: effectiveHourlyRate,
                    listingType,
                    isService: isServiceListing,
                    serviceCategory: isServiceListing ? (resolvedServiceCategory || "General") : null,
                    availableHours: isServiceListing ? (availableHours.trim() || "09:00 - 18:00") : null,
                    hasFlexiblePolicy: isServiceListing ? false : Boolean(values.hasFlexiblePolicy),
                    priceFlexible: isServiceListing ? null : (values.hasFlexiblePolicy ? Number(values.priceFlexible) : null),
                    hasModeratePolicy: isServiceListing ? false : Boolean(values.hasModeratePolicy),
                    priceModerate: isServiceListing ? null : (values.hasModeratePolicy ? Number(values.priceModerate) : null),
                    hasNonRefundablePolicy: isServiceListing ? false : Boolean(values.hasNonRefundablePolicy),
                    priceNonRefundable: isServiceListing ? null : (values.hasNonRefundablePolicy ? Number(values.priceNonRefundable) : null),
                    size: isServiceListing ? 1 : (Number(values.size) || 1),
                    capacity: isServiceListing ? 1 : (Number(values.capacity) || 1),
                    officeCount: isServiceListing ? 1 : (Number(values.officeCount) || 1),
                    latitude: Number.isFinite(finalLat) ? finalLat : 44.4268,
                    longitude: Number.isFinite(finalLng) ? finalLng : 26.1025,
                    dailyRate: values.dailyRate || effectiveHourlyRate * 8,
                    weekendRate: values.weekendRate || effectiveHourlyRate * 16,
                    photos: finalPhotos,
                }),
            });

            if (response.ok) {
                const data = await response.json();
                toast.success(isEditMode ? t("owner.form.updatedToast") : t("owner.form.createBtn"));
                if (onSuccess) {
                    onSuccess(data.space);
                } else if (isEditMode) {
                    router.push(`/spaces/${targetSpaceId}`);
                    router.refresh();
                } else {
                    router.push("/owner/dashboard/earnings");
                    router.refresh();
                }
            } else {
                const data = await response.json();
                toast.error(data.message || "Error");
            }
        } catch (error) {
            toast.error("Error");
        } finally {
            setLoading(false);
        }
    };

    const watchedAmenities = form.watch("amenitiesList") || [];
    const fullLocationLabel = [watchedAddress, watchedDistrict, watchedCity]
        .map((s) => s?.trim())
        .filter(Boolean)
        .join(", ");

    return (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 max-w-2xl bg-white dark:bg-gray-800 p-6 rounded-xl border">
            {/* Type selector: Space vs Service */}
            <div className="flex items-center gap-3 p-1.5 bg-gray-100 dark:bg-gray-700/60 rounded-2xl w-full">
                <button
                    type="button"
                    onClick={() => setListingType("SPACE")}
                    className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                        listingType === "SPACE"
                            ? "bg-white text-gray-900 shadow-md scale-[1.01]"
                            : "text-gray-500 hover:text-gray-900"
                    }`}
                >
                    <span>🏢</span> {t("service.typeSpace") || "Spațiu fizic de închiriat"}
                </button>
                <button
                    type="button"
                    onClick={() => setListingType("SERVICE")}
                    className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm role-transition flex items-center justify-center gap-2 ${
                        listingType === "SERVICE"
                            ? "bg-[var(--role-accent)] text-white shadow-md scale-[1.01]"
                            : "text-gray-500 hover:text-gray-900"
                    }`}
                >
                    <Sparkles className="w-4 h-4" /> {t("service.typeService") || "Serviciu profesional"}
                </button>
            </div>

            {listingType === "SERVICE" ? (
                /* SERVICE MODE */
                <div className="space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-[var(--role-accent)]" />
                            {t("service.typeService") || "Informații Serviciu Profesional"}
                        </h3>
                        <span className="text-xs bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
                            {t("service.badge") || "Serviciu"}
                        </span>
                    </div>

                    <div className="grid gap-4">
                        <div>
                            <label className="text-sm font-semibold mb-1 block text-gray-800 dark:text-gray-200">
                                {t("owner.form.spaceName") || "Nume Serviciu"}
                            </label>
                            <Input
                                {...form.register("name")}
                                placeholder="ex. Curățenie Profesională pentru Birouri & Spații Comerciale"
                            />
                            {form.formState.errors.name && (
                                <p className="text-red-500 text-xs mt-1">{form.formState.errors.name.message}</p>
                            )}
                        </div>

                        <div>
                            <label className="text-sm font-semibold mb-1 block text-gray-800 dark:text-gray-200">
                                {t("service.categoryLabel") || "Categorie Serviciu"}
                            </label>
                            <select
                                value={serviceCategory}
                                onChange={(e) => setServiceCategory(e.target.value)}
                                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm font-medium"
                            >
                                {PRESET_SERVICE_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                                <option value="__CUSTOM__">
                                    {t("service.customCategoryOption") || "+ Creează o categorie nouă..."}
                                </option>
                            </select>

                            {serviceCategory === "__CUSTOM__" && (
                                <div className="mt-2.5">
                                    <Input
                                        value={customCategory}
                                        onChange={(e) => setCustomCategory(e.target.value)}
                                        placeholder={t("service.customCategoryPlaceholder") || "Introdu numele categoriei tale personalizate..."}
                                        className="border-[var(--role-accent)] focus-visible:ring-[var(--role-accent)]"
                                    />
                                </div>
                            )}
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                                    {t("service.descriptionLabel") || "Descrierea Serviciului (max. 500 caractere)"}
                                </label>
                                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                                    (form.watch("description")?.length || 0) >= 480
                                        ? "text-red-600 bg-red-50 border-red-200"
                                        : "text-[var(--role-accent)] bg-[var(--role-accent-tint)] border-[var(--role-accent-border)]"
                                }`}>
                                    {form.watch("description")?.length || 0} / 500 {t("service.charactersRemaining") || "caractere"}
                                </span>
                            </div>
                            <Textarea
                                {...form.register("description")}
                                maxLength={500}
                                rows={5}
                                placeholder={t("service.descriptionPlaceholder") || "Descrie în detaliu serviciul oferit, beneficiile, experiența și ce include prețul..."}
                            />
                            {form.formState.errors.description && (
                                <p className="text-red-500 text-xs mt-1">{form.formState.errors.description.message}</p>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                /* SPACE MODE */
                <>
                    <div className="space-y-4">
                        <h3 className="text-lg font-medium">{t("owner.form.basicInfo")}</h3>
                        <div className="grid gap-4">
                            <div>
                                <label className="text-sm font-medium mb-1 block">{t("owner.form.spaceName")}</label>
                                <Input {...form.register("name")} placeholder="e.g. Modern Office Victoriei" />
                                {form.formState.errors.name && <p className="text-red-500 text-xs mt-1">{form.formState.errors.name.message}</p>}
                            </div>

                            <div>
                                <label className="text-sm font-medium mb-1 block">{t("owner.form.category")}</label>
                                <select
                                    {...form.register("category")}
                                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                                >
                                    <option value="coworking">{t("catOpt.coworking")}</option>
                                    <option value="cocina">{t("catOpt.cocina")}</option>
                                    <option value="estudio">{t("catOpt.estudio")}</option>
                                    <option value="sala">{t("catOpt.sala")}</option>
                                    <option value="gimnasio">{t("catOpt.gimnasio")}</option>
                                    <option value="terraza">{t("catOpt.terraza")}</option>
                                    <option value="eventos">{t("catOpt.eventos")}</option>
                                    <option value="yoga">{t("catOpt.yoga")}</option>
                                    <option value="fotografia">{t("catOpt.fotografia")}</option>
                                    <option value="taller">{t("catOpt.taller")}</option>
                                    <option value="hotel">{t("catOpt.hotel")}</option>
                                    <option value="sports_ground">{t("catOpt.sports_ground")}</option>
                                    <option value="house_swap">{t("catOpt.house_swap")}</option>
                                    <option value="others">{t("catOpt.others")}</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-sm font-medium mb-1 block">{t("owner.form.description")}</label>
                                <Textarea {...form.register("description")} rows={4} />
                                {form.formState.errors.description && <p className="text-red-500 text-xs mt-1">{form.formState.errors.description.message}</p>}
                            </div>
                        </div>
                    </div>

                    {/* Space Access Code (Cod Acces Spațiu) - Visible & Editable anytime by Owner */}
                    <div className="space-y-3 p-4 rounded-xl border border-[var(--role-accent-border)] bg-[var(--role-accent-tint)]/45 dark:bg-gray-800 dark:border-gray-700 shadow-sm">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[var(--role-accent)] text-white flex items-center justify-center shrink-0 shadow-sm">
                                <KeyRound className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                                    {t("owner.form.accessCodeTitle") || "Cod Acces Spațiu (pentru clienți)"}
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {t("owner.form.accessCodeDesc") || "Codul de acces pe care clientul îl va vedea în panoul său după confirmarea rezervării (ex. cod cutie chei, PIN smart lock, interfon). Poate fi modificat oricând."}
                                </p>
                            </div>
                        </div>
                        <div>
                            <Input
                                {...form.register("accessCode")}
                                placeholder={t("owner.form.accessCodePlaceholder") || "ex. 482910 sau KEY-1234"}
                                className="font-mono text-base font-bold tracking-wider bg-white dark:bg-gray-900 border-[var(--role-accent-border)] dark:border-gray-700"
                            />
                            <p className="text-[11px] text-[var(--role-accent)] mt-1.5 font-medium">
                                {t("owner.form.accessCodeHint") || "Acest cod este vizibil clienților cu rezervare confirmată și poate fi actualizat oricând de proprietar."}
                            </p>
                        </div>
                    </div>

                    {/* Automated Customer Messages Configuration (24h before renting & 12h before check-in) */}
                    <div className="space-y-4 p-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] dark:bg-gray-800 dark:border-gray-700 shadow-sm">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0 shadow-sm">
                                <MessageSquare className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                                    {t("owner.form.remindersTitle") || "Mesaje Automate în Chat & Email pentru Clienți"}
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {t("owner.form.remindersDesc") || "Personalizează mesajele automate trimise clientului cu 24h înainte de start și cu 12h înainte de check-out. Când se trimit, vei primi notificare direct în chat."}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-3 pt-1">
                            <div>
                                <label className="text-xs font-bold text-gray-800 dark:text-gray-200 mb-1 block">
                                    {t("owner.form.reminder24hLabel") || "Mesaj automat cu 24 ore înainte de închiriere:"}
                                </label>
                                <Textarea
                                    {...form.register("reminder24hTemplate")}
                                    rows={3}
                                    placeholder={DEFAULT_REMINDER_24H_TEMPLATE}
                                    className="text-xs bg-white dark:bg-gray-900"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-gray-800 dark:text-gray-200 mb-1 block">
                                    {t("owner.form.reminder12hLabel") || "Mesaj automat cu 12 ore înainte de check-out:"}
                                </label>
                                <Textarea
                                    {...form.register("reminder12hTemplate")}
                                    rows={3}
                                    placeholder={DEFAULT_REMINDER_12H_TEMPLATE}
                                    className="text-xs bg-white dark:bg-gray-900"
                                />
                            </div>
                        </div>
                    </div>
                </>
            )}

            <div className="space-y-4">
                <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-medium">{t("owner.form.location")}</h3>
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--role-accent)] bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)] px-2.5 py-1 rounded-full">
                            {geocoding ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--role-accent)]" />
                            ) : (
                                <MapPin className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                            )}
                            <span>{mapFocusLabel}</span>
                        </div>
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-gray-400 leading-relaxed">
                        {t("owner.form.locationMapHint") ||
                            "Alege locația exactă a spațiului direct pe hartă (click sau trage pin-ul) și toate câmpurile — Oraș, Adresă, Sector / Cartier, Latitudine și Longitudine — se vor completa automat."}
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    {/* City field directly beneath Location header with live autocomplete */}
                    <div className="col-span-2 relative" ref={cityAutocompleteRef}>
                        <label className="text-sm font-medium mb-1 block">{t("owner.form.city")}</label>
                        <Input
                            name="city"
                            autoComplete="off"
                            value={watchedCity}
                            placeholder={
                                t("owner.form.cityAutocompletePlaceholder") ||
                                "Scrie primele litere ale localității (ex. București, Cluj, Brașov)..."
                            }
                            onFocus={() => setCityDropdownOpen(true)}
                            onChange={(e) => {
                                form.setValue("city", e.target.value, {
                                    shouldValidate: true,
                                    shouldDirty: true,
                                    shouldTouch: true,
                                });
                                setCityDropdownOpen(true);
                                setHighlightedCityIndex(-1);
                            }}
                            onKeyDown={(e) => {
                                if (!cityDropdownOpen || citySuggestions.length === 0) return;
                                if (e.key === "ArrowDown") {
                                    e.preventDefault();
                                    setHighlightedCityIndex((prev) => (prev + 1) % citySuggestions.length);
                                } else if (e.key === "ArrowUp") {
                                    e.preventDefault();
                                    setHighlightedCityIndex((prev) =>
                                        prev <= 0 ? citySuggestions.length - 1 : prev - 1
                                    );
                                } else if (e.key === "Enter") {
                                    e.preventDefault();
                                    const targetIdx = highlightedCityIndex >= 0 ? highlightedCityIndex : 0;
                                    if (citySuggestions[targetIdx]) {
                                        selectLocalitySuggestion(citySuggestions[targetIdx]);
                                    }
                                } else if (e.key === "Escape") {
                                    setCityDropdownOpen(false);
                                }
                            }}
                        />
                        {cityDropdownOpen && citySuggestions.length > 0 && (
                            <div
                                data-city-autocomplete="true"
                                className="absolute left-0 right-0 top-full mt-1 z-30 max-h-60 overflow-y-auto rounded-xl border border-[#CBD5E1] bg-white dark:bg-gray-900 shadow-lg divide-y divide-gray-100 dark:divide-gray-800"
                            >
                                {citySuggestions.map((item, idx) => (
                                    <button
                                        key={`${item.name}-${idx}`}
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            selectLocalitySuggestion(item);
                                        }}
                                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                                            idx === highlightedCityIndex
                                                ? "bg-[var(--role-accent-tint)] text-[#111827] font-bold"
                                                : "hover:bg-[#F8FAFC] text-[#111827] dark:text-gray-100"
                                        }`}
                                    >
                                        <span className="inline-flex items-center gap-2 font-semibold">
                                            <MapPin className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />
                                            <span>{item.name}</span>
                                        </span>
                                        {item.region && (
                                            <span className="text-[11px] text-gray-400 truncate">{item.region}</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                        <label className="text-sm font-medium mb-1 block">{t("owner.form.address")}</label>
                        <Input {...form.register("address")} placeholder="Calea Victoriei 120, București" />
                        {form.formState.errors.address && <p className="text-red-500 text-xs mt-1">{form.formState.errors.address.message}</p>}
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                        <label className="text-sm font-medium mb-1 block">{t("owner.form.district")}</label>
                        <Input {...form.register("district")} placeholder="Sector 1, Centru..." />
                    </div>
                    <div>
                        <label className="text-sm font-medium mb-1 block">{t("owner.form.latitude")}</label>
                        <Input
                            name="latitude"
                            type="number"
                            step="any"
                            value={(watchedLat as number | string | undefined) ?? ""}
                            onChange={(e) =>
                                form.setValue("latitude", parseFloat(e.target.value) || 0, {
                                    shouldValidate: true,
                                    shouldDirty: true,
                                })
                            }
                        />
                    </div>
                    <div>
                        <label className="text-sm font-medium mb-1 block">{t("owner.form.longitude")}</label>
                        <Input
                            name="longitude"
                            type="number"
                            step="any"
                            value={(watchedLng as number | string | undefined) ?? ""}
                            onChange={(e) =>
                                form.setValue("longitude", parseFloat(e.target.value) || 0, {
                                    shouldValidate: true,
                                    shouldDirty: true,
                                })
                            }
                        />
                    </div>
                    <div className="col-span-2 h-72 sm:h-80 rounded-md overflow-hidden border mt-1">
                        <MapComponent
                            lat={Number(watchedLat) || 44.4268}
                            lng={Number(watchedLng) || 26.1025}
                            zoom={mapZoom}
                            address={fullLocationLabel || watchedCity}
                            onLocationChange={handleMapLocationPick}
                        />
                    </div>
                </div>
            </div>

            {listingType === "SERVICE" ? (
                /* SERVICE MODE: Pricing, Time Interval & Availability */
                <div className="space-y-4 p-5 rounded-2xl border border-[var(--role-accent-border)] bg-[var(--role-accent-tint)]/35 dark:bg-gray-800 dark:border-gray-700 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <Clock className="w-5 h-5 text-[var(--role-accent)]" />
                        {t("service.priceDisplay") || "Tarif & Interval Disponibil pentru Rezervare"}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-semibold mb-1 block text-gray-800 dark:text-gray-200">
                                {t("owner.form.hourlyRate") || "Preț pe Oră"} (RON)
                            </label>
                            <Input type="number" {...form.register("hourlyRate")} placeholder="150" />
                            {form.formState.errors.hourlyRate && (
                                <p className="text-red-500 text-xs mt-1">{form.formState.errors.hourlyRate.message}</p>
                            )}
                        </div>

                        <div>
                            <label className="text-sm font-semibold mb-1 block text-gray-800 dark:text-gray-200">
                                {t("service.availableHours") || "Interval Orar Disponibil"}
                            </label>
                            <Input
                                value={availableHours}
                                onChange={(e) => setAvailableHours(e.target.value)}
                                placeholder={t("service.availableHoursPlaceholder") || "09:00 - 18:00"}
                            />
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                <span className="text-[10px] text-gray-500 font-semibold mr-0.5">
                                    {t("service.quickHours") || "Preseturi rapide"}:
                                </span>
                                {["09:00 - 18:00", "08:00 - 20:00", "10:00 - 22:00", "Flexibil / La cerere"].map((preset) => (
                                    <button
                                        type="button"
                                        key={preset}
                                        onClick={() => setAvailableHours(preset)}
                                        className={`text-[11px] px-2 py-0.5 rounded-full border role-transition ${
                                            availableHours === preset
                                                ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)] font-bold"
                                                : "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-[#CBD5E1] dark:border-gray-700 hover:border-[var(--role-accent)]"
                                        }`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="pt-2 flex items-center space-x-2.5">
                        <Checkbox
                            id="serviceActiveStatus"
                            checked={Boolean(form.watch("active"))}
                            onCheckedChange={(c) => form.setValue("active", Boolean(c))}
                        />
                        <label htmlFor="serviceActiveStatus" className="text-sm font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer">
                            {t("service.statusActive") || "Serviciu activ & disponibil pentru rezervare"}
                        </label>
                    </div>
                </div>
            ) : (
                /* SPACE MODE: Specs, Amenities & Rates */
                <>
                    {(() => {
                        const parsedCustomSpecs = parseFreeTextSpecifications(customSpecsText);
                        const parsedExtraCharge = parseFreeTextSpecifications(extraChargeText);
                        return (
                            <div
                                id="specs-amenities-window"
                                className="space-y-5 p-5 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] dark:bg-gray-800 dark:border-gray-700 shadow-sm"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-gray-700 pb-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-[#111827] dark:text-gray-100">
                                            {t("owner.form.specsAmenities")}
                                        </h3>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                            {t("owner.form.specsAmenitiesSubtitle")}
                                        </p>
                                    </div>
                                    <div className="flex items-center space-x-2 bg-white dark:bg-gray-900 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 shrink-0">
                                        <Checkbox
                                            id="activeStatus"
                                            checked={Boolean(form.watch("active"))}
                                            onCheckedChange={(c) => form.setValue("active", Boolean(c))}
                                        />
                                        <label
                                            htmlFor="activeStatus"
                                            className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer"
                                        >
                                            {t("owner.form.statusActive")}
                                        </label>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label className="text-sm font-medium mb-1 block">{t("owner.form.size")}</label>
                                        <Input type="number" className="bg-white dark:bg-gray-900" {...form.register("size")} />
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium mb-1 block">{t("owner.form.capacity")}</label>
                                        <Input type="number" className="bg-white dark:bg-gray-900" {...form.register("capacity")} />
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium mb-1 block">{t("owner.form.offices")}</label>
                                        <Input type="number" className="bg-white dark:bg-gray-900" {...form.register("officeCount")} />
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-slate-200 dark:border-gray-700">
                                    <label className="text-xs font-bold mb-3 block text-slate-600 dark:text-gray-300 uppercase tracking-wider">
                                        {t("owner.form.includedAmenitiesLabel")}
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-4">
                                        {AMENITIES_OPTIONS.map((amenity) => (
                                            <div key={amenity} className="flex items-center space-x-2">
                                                <Checkbox
                                                    id={`amenity-${amenity}`}
                                                    checked={watchedAmenities.includes(amenity)}
                                                    onCheckedChange={(checked) => {
                                                        const current = form.getValues("amenitiesList") || [];
                                                        const nextList = checked
                                                            ? Array.from(new Set([...current, amenity]))
                                                            : current.filter((a) => a !== amenity);
                                                        form.setValue("amenitiesList", nextList, { shouldDirty: true });
                                                        if (amenity === "High-Speed Wi-Fi") form.setValue("hasWifi", Boolean(checked));
                                                        if (amenity === "Whiteboards/Projectors") form.setValue("hasProjector", Boolean(checked));
                                                        if (amenity === "Kitchen Access") form.setValue("hasKitchen", Boolean(checked));
                                                        if (amenity === "Air Conditioning") form.setValue("hasAC", Boolean(checked));
                                                        if (amenity === "On-site Parking") form.setValue("hasParking", Boolean(checked));
                                                    }}
                                                />
                                                <label htmlFor={`amenity-${amenity}`} className="text-sm leading-snug cursor-pointer">
                                                    {translateAmenity(amenity)}
                                                </label>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Free-text custom specifications & amenities */}
                                <div className="pt-4 border-t border-slate-200 dark:border-gray-700 space-y-2.5">
                                    <div>
                                        <label
                                            htmlFor="customSpecsText"
                                            className="text-sm font-bold text-[#111827] dark:text-gray-100 block"
                                        >
                                            {t("owner.form.customSpecsLabel")}
                                        </label>
                                        <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                            {t("owner.form.customSpecsHint")}
                                        </p>
                                    </div>
                                    <Textarea
                                        id="customSpecsText"
                                        rows={3}
                                        value={customSpecsText}
                                        onChange={(e) => setCustomSpecsText(e.target.value)}
                                        placeholder={t("owner.form.customSpecsPlaceholder")}
                                        className="bg-white dark:bg-gray-900 border-slate-300 dark:border-gray-600 text-sm"
                                    />
                                    {parsedCustomSpecs.length > 0 && (
                                        <div className="space-y-1.5 pt-1">
                                            <span className="text-[11px] font-semibold text-slate-500 dark:text-gray-400 block">
                                                {t("owner.form.customSpecsPreview")} ({parsedCustomSpecs.length}):
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {parsedCustomSpecs.map((spec, idx) => (
                                                    <span
                                                        key={`${spec}-${idx}`}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-gray-900 text-slate-700 dark:text-gray-200 border border-slate-300 dark:border-gray-600"
                                                    >
                                                        ✓ {spec}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Extra-charge amenities (if solicited/requested) */}
                                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/20 dark:border-amber-800 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label
                                            htmlFor="extraChargeText"
                                            className="text-sm font-bold text-amber-950 dark:text-amber-200"
                                        >
                                            {t("owner.form.extraChargeLabel")}
                                        </label>
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-200/80 text-amber-950 dark:bg-amber-900 dark:text-amber-100">
                                            {t("space.extraChargeBadge")}
                                        </span>
                                    </div>
                                    <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
                                        {t("owner.form.extraChargeHint")}
                                    </p>
                                    <Textarea
                                        id="extraChargeText"
                                        rows={3}
                                        value={extraChargeText}
                                        onChange={(e) => setExtraChargeText(e.target.value)}
                                        placeholder={t("owner.form.extraChargePlaceholder")}
                                        className="bg-white dark:bg-gray-900 border-amber-300 dark:border-amber-700 text-sm"
                                    />
                                    {parsedExtraCharge.length > 0 && (
                                        <div className="space-y-1.5 pt-1">
                                            <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-300 block">
                                                {t("owner.form.extraChargePreview")} ({parsedExtraCharge.length}):
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {parsedExtraCharge.map((item, idx) => (
                                                    <span
                                                        key={`${item}-${idx}`}
                                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-white dark:bg-gray-900 text-amber-950 dark:text-amber-100 border border-amber-300 dark:border-amber-700"
                                                    >
                                                        <span>{item}</span>
                                                        <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/70 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                                                            {t("space.extraChargeBadge")}
                                                        </span>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })()}

                    {/* 3 Pricing Options & Cancellation Policies for Spaces (Not applicable to Services) */}
                    <div className="space-y-5 p-5 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] dark:bg-gray-800 dark:border-gray-700 shadow-sm">
                        <div>
                            <h3 className="text-lg font-black text-[#111827] dark:text-gray-100 flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-[var(--role-accent)]" />
                                {t("policy.owner.sectionTitle") || "Opțiuni de Preț și Politici de Anulare"}
                            </h3>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                {t("policy.owner.sectionDesc") || "Alege oricare dintre cele 3 opțiuni (sau pe toate) și setează prețul/oră pentru fiecare. Clientul va putea alege una dintre opțiunile active. Nu se aplică pentru servicii."}
                            </p>
                        </div>

                        {/* Option 1: Flexible Policy */}
                        <div className={`p-4 rounded-xl border-2 transition-all ${
                            form.watch("hasFlexiblePolicy")
                                ? "bg-emerald-50/70 border-emerald-400 dark:bg-emerald-950/30 dark:border-emerald-700 shadow-sm"
                                : "bg-gray-50/50 border-gray-200 dark:bg-gray-800/40 opacity-70"
                        }`}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <Checkbox
                                        id="policyFlex"
                                        checked={Boolean(form.watch("hasFlexiblePolicy"))}
                                        onCheckedChange={(c) => form.setValue("hasFlexiblePolicy", Boolean(c))}
                                        className="mt-1 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                                    />
                                    <div>
                                        <label htmlFor="policyFlex" className="font-black text-sm text-emerald-950 dark:text-emerald-300 flex items-center gap-2 cursor-pointer">
                                            <span>🟢</span>
                                            <span>{t("policy.flexible.title") || "1. Politică Flexibilă"}</span>
                                        </label>
                                        <p className="text-xs text-emerald-800 dark:text-emerald-400 font-medium mt-0.5">
                                            <span className="font-bold">{t("policy.common.whatYouGet")}:</span> {t("policy.flexible.bestFor") || "Clienți care doresc flexibilitate maximă."}
                                        </p>
                                    </div>
                                </div>

                                <div className="w-full sm:w-44 shrink-0">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block mb-1">
                                        {t("policy.owner.pricePerHour") || "Preț pe Oră (RON)"}
                                    </label>
                                    <Input
                                        type="number"
                                        disabled={!form.watch("hasFlexiblePolicy")}
                                        value={(form.watch("priceFlexible") as number | string | null | undefined) ?? ""}
                                        onChange={(e) => {
                                            const val = e.target.value ? parseFloat(e.target.value) : null;
                                            form.setValue("priceFlexible", val);
                                            if (val && val > 0) form.setValue("hourlyRate", val);
                                        }}
                                        placeholder="120"
                                        className="h-10 bg-white font-bold"
                                    />
                                </div>
                            </div>

                            {form.watch("hasFlexiblePolicy") && (
                                <div className="mt-3 pt-3 border-t border-emerald-200/80 dark:border-emerald-800/60 text-xs space-y-1.5 text-emerald-900 dark:text-emerald-200">
                                    <div className="flex items-center gap-1.5 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                        <span>{t("policy.flexible.whatYouGet1")}</span>
                                    </div>
                                    <div className="text-[11px] text-gray-500 dark:text-gray-400 pl-5">
                                        ❌ {t("policy.common.notRefundedPlatform")} • ❌ {t("policy.common.notRefundedProcessing")}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Option 2: Moderate Policy */}
                        <div className={`p-4 rounded-xl border-2 transition-all ${
                            form.watch("hasModeratePolicy")
                                ? "bg-amber-50/70 border-amber-400 dark:bg-amber-950/30 dark:border-amber-700 shadow-sm"
                                : "bg-gray-50/50 border-gray-200 dark:bg-gray-800/40 opacity-70"
                        }`}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <Checkbox
                                        id="policyMod"
                                        checked={Boolean(form.watch("hasModeratePolicy"))}
                                        onCheckedChange={(c) => form.setValue("hasModeratePolicy", Boolean(c))}
                                        className="mt-1 data-[state=checked]:bg-amber-600 data-[state=checked]:border-amber-600"
                                    />
                                    <div>
                                        <label htmlFor="policyMod" className="font-black text-sm text-amber-950 dark:text-amber-300 flex items-center gap-2 cursor-pointer">
                                            <span>🟡</span>
                                            <span>{t("policy.moderate.title") || "2. Politică Moderată"}</span>
                                        </label>
                                        <p className="text-xs text-amber-800 dark:text-amber-400 font-medium mt-0.5">
                                            <span className="font-bold">{t("policy.common.whatYouGet")}:</span> {t("policy.moderate.bestFor") || "Clienți care caută o rezervare cu risc redus și protecție parțială."}
                                        </p>
                                    </div>
                                </div>

                                <div className="w-full sm:w-44 shrink-0">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block mb-1">
                                        {t("policy.owner.pricePerHour") || "Preț pe Oră (RON)"}
                                    </label>
                                    <Input
                                        type="number"
                                        disabled={!form.watch("hasModeratePolicy")}
                                        value={(form.watch("priceModerate") as number | string | null | undefined) ?? ""}
                                        onChange={(e) => {
                                            const val = e.target.value ? parseFloat(e.target.value) : null;
                                            form.setValue("priceModerate", val);
                                        }}
                                        placeholder="100"
                                        className="h-10 bg-white font-bold"
                                    />
                                </div>
                            </div>

                            {form.watch("hasModeratePolicy") && (
                                <div className="mt-3 pt-3 border-t border-amber-200/80 dark:border-amber-800/60 text-xs space-y-1 text-amber-900 dark:text-amber-200">
                                    <div className="flex items-center gap-1.5 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                        <span>{t("policy.moderate.whatYouGet1")}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                        <span>{t("policy.moderate.whatYouGet2")}</span>
                                    </div>
                                    <div className="text-[11px] text-gray-500 dark:text-gray-400 pl-5">
                                        ❌ {t("policy.common.notRefundedPlatform")} • ❌ {t("policy.common.notRefundedProcessing")}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Option 3: Special Price (Non-Refundable) */}
                        <div className={`p-4 rounded-xl border-2 transition-all ${
                            form.watch("hasNonRefundablePolicy")
                                ? "bg-rose-50/70 border-rose-400 dark:bg-rose-950/30 dark:border-rose-700 shadow-sm"
                                : "bg-gray-50/50 border-gray-200 dark:bg-gray-800/40 opacity-70"
                        }`}>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <Checkbox
                                        id="policyNonRef"
                                        checked={Boolean(form.watch("hasNonRefundablePolicy"))}
                                        onCheckedChange={(c) => form.setValue("hasNonRefundablePolicy", Boolean(c))}
                                        className="mt-1 data-[state=checked]:bg-rose-600 data-[state=checked]:border-rose-600"
                                    />
                                    <div>
                                        <label htmlFor="policyNonRef" className="font-black text-sm text-rose-950 dark:text-rose-300 flex items-center gap-2 cursor-pointer">
                                            <span>🔴</span>
                                            <span>{t("policy.nonRefundable.title") || "3. Preț Special (Nerambursabil)"}</span>
                                        </label>
                                        <p className="text-xs text-rose-800 dark:text-rose-400 font-medium mt-0.5">
                                            <span className="font-bold">{t("policy.common.whatYouGet")}:</span> {t("policy.nonRefundable.bestFor") || "Clienți care caută cel mai mic preț disponibil."}
                                        </p>
                                    </div>
                                </div>

                                <div className="w-full sm:w-44 shrink-0">
                                    <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block mb-1">
                                        {t("policy.owner.pricePerHour") || "Preț pe Oră (RON)"}
                                    </label>
                                    <Input
                                        type="number"
                                        disabled={!form.watch("hasNonRefundablePolicy")}
                                        value={(form.watch("priceNonRefundable") as number | string | null | undefined) ?? ""}
                                        onChange={(e) => {
                                            const val = e.target.value ? parseFloat(e.target.value) : null;
                                            form.setValue("priceNonRefundable", val);
                                        }}
                                        placeholder="80"
                                        className="h-10 bg-white font-bold"
                                    />
                                </div>
                            </div>

                            {form.watch("hasNonRefundablePolicy") && (
                                <div className="mt-3 pt-3 border-t border-rose-200/80 dark:border-rose-800/60 text-xs space-y-1 text-rose-900 dark:text-rose-200">
                                    <div className="flex items-center gap-1.5 font-semibold">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                        <span>{t("policy.nonRefundable.whatYouGet1")}</span>
                                    </div>
                                    <div className="text-[11px] text-gray-500 dark:text-gray-400 pl-5">
                                        ❌ {t("policy.nonRefundable.notRefundedAll")}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Optional full-day / weekend rate shortcuts */}
                        <div className="pt-2 grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">{t("owner.form.dailyRate")} ({t("space.perFullDay")})</label>
                                <Input type="number" {...form.register("dailyRate")} placeholder="600" className="h-9" />
                            </div>
                            <div>
                                <label className="text-xs font-medium text-gray-500 mb-1 block">{t("owner.form.weekendRate")}</label>
                                <Input type="number" {...form.register("weekendRate")} placeholder="1100" className="h-9" />
                            </div>
                        </div>
                    </div>

                        <div className="pt-6 mt-4 border-t-2 border-dashed border-[#CBD5E1] dark:border-gray-700">
                            <div className="flex items-start space-x-3 p-4 bg-[var(--role-accent-tint)]/45 dark:bg-gray-800 rounded-2xl border border-[var(--role-accent-border)] dark:border-gray-700">
                                <Checkbox
                                    id="selfCleaning"
                                    checked={Boolean(form.watch("selfCleaning"))}
                                    onCheckedChange={c => form.setValue("selfCleaning", Boolean(c))}
                                />
                                <div className="grid gap-1.5 leading-none">
                                    <label
                                        htmlFor="selfCleaning"
                                        className="text-sm font-black leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-[#111827] dark:text-gray-100"
                                    >
                                        {t("owner.form.selfCleaningTitle")}
                                    </label>
                                    <p className="text-[11px] text-[var(--role-accent)] font-bold uppercase tracking-wider">
                                        {t("owner.form.selfCleaningLaw")}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {t("owner.form.selfCleaningDesc")}
                                    </p>
                                </div>
                            </div>
                        </div>
                </>
            )}

            <div className="space-y-4">
                <div className="flex justify-between items-center">
                    <h3 className="text-lg font-medium">{t("owner.form.photos")}</h3>
                    <span className="text-xs text-muted-foreground">{photos.length} {t("owner.form.photosAdded")}</span>
                </div>
                <div className="flex gap-2">
                    <Input
                        placeholder={t("owner.form.photoUrlPlaceholder")}
                        value={photoUrl}
                        onChange={e => setPhotoUrl(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addPhoto())}
                        className="flex-1"
                    />
                    <input
                        type="file"
                        id="photo-upload"
                        className="hidden"
                        accept="image/*"
                        multiple
                        onChange={async (e) => {
                            const files = Array.from(e.target.files || []);
                            e.target.value = "";
                            if (files.length === 0) return;

                            setUploadingPhotosCount((c) => c + files.length);
                            try {
                                await Promise.all(
                                    files.map(async (file) => {
                                        try {
                                            const compressed = await compressImageFile(file);
                                            const formData = new FormData();
                                            formData.append(
                                                "file",
                                                compressed.blob,
                                                compressed.fileName
                                            );
                                            const res = await fetch("/api/uploads/space-photo", {
                                                method: "POST",
                                                body: formData,
                                            });
                                            const data = await res.json().catch(() => ({}));

                                            if (res.ok && data?.url) {
                                                setPhotos((prev) => [...prev, data.url]);
                                                return;
                                            }

                                            if (
                                                res.status === 503 &&
                                                data?.code === "R2_NOT_CONFIGURED"
                                            ) {
                                                setPhotos((prev) => [...prev, compressed.dataUrl]);
                                                if (!r2FallbackNotifiedRef.current) {
                                                    r2FallbackNotifiedRef.current = true;
                                                    toast.info(
                                                        "Imaginea a fost comprimată automat. Conectează cheile Cloudflare R2 în .env pentru încărcare directă în CDN."
                                                    );
                                                }
                                                return;
                                            }

                                            toast.error(
                                                data?.message ||
                                                    "Nu s-a putut încărca fotografia."
                                            );
                                        } catch {
                                            toast.error("Eroare la procesarea fotografiei.");
                                        } finally {
                                            setUploadingPhotosCount((c) => Math.max(0, c - 1));
                                        }
                                    })
                                );
                            } catch {
                                setUploadingPhotosCount(0);
                            }
                        }}
                    />
                    <Button
                        type="button"
                        disabled={uploadingPhotosCount > 0}
                        onClick={() => {
                            if (photoUrl) {
                                addPhoto();
                            } else {
                                document.getElementById('photo-upload')?.click();
                            }
                        }}
                        variant="secondary"
                        className="bg-[var(--role-accent-tint)] text-[var(--role-accent)] hover:bg-[var(--role-accent)] hover:text-white role-transition"
                    >
                        {uploadingPhotosCount > 0 ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        ) : (
                            <Plus className="w-4 h-4 mr-1" />
                        )}
                        {photoUrl ? t("owner.form.add") : t("owner.form.browse")}
                    </Button>
                </div>

                {uploadingPhotosCount > 0 && (
                    <div
                        data-photo-uploading="true"
                        className="mt-3 flex items-center gap-2 text-xs font-semibold text-[var(--role-accent)] bg-[var(--role-accent-tint)]/50 border border-[var(--role-accent-border)] rounded-xl px-3 py-2"
                    >
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Se comprimă și se încarcă {uploadingPhotosCount} foto...</span>
                    </div>
                )}

                {photos.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4">
                        {photos.map((url, i) => (
                            <div key={i} className="relative group aspect-video border border-[#CBD5E1] dark:border-gray-700 rounded-xl overflow-hidden shadow-sm">
                                <OptimizedListingImage
                                    src={url}
                                    alt={`Preview ${i}`}
                                    sizes="(max-width: 640px) 50vw, 33vw"
                                    className="object-cover transition-transform duration-300 group-hover:scale-110"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <button
                                        type="button"
                                        onClick={() => removePhoto(i)}
                                        className="bg-red-500 text-white rounded-full p-2 hover:bg-red-600 transform hover:scale-110 transition-all shadow-lg"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-md text-white text-[10px] px-2 py-0.5 rounded-full">
                                    {i + 1}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div
                        onClick={() => document.getElementById('photo-upload')?.click()}
                        className="text-center py-12 text-gray-400 border-2 border-dashed border-[#CBD5E1] dark:border-gray-700 rounded-xl bg-[#F8FAFC] dark:bg-gray-800/40 cursor-pointer hover:border-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/25 role-transition group"
                    >
                        <div className="flex flex-col items-center gap-2">
                            <Plus className="w-8 h-8 text-slate-400 group-hover:text-[var(--role-accent)] transition-colors" />
                            <p className="text-sm">{t("owner.form.uploadClick")}</p>
                            <p className="text-xs text-muted-foreground">{t("owner.form.supportedFormats")}</p>
                        </div>
                    </div>
                )}
            </div>

            <div className="pt-4 border-t flex gap-3">
                {onCancel && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        className="h-12 px-6 font-bold"
                        disabled={loading}
                    >
                        {t("common.cancel")}
                    </Button>
                )}
                <Button type="submit" className="flex-1 h-12 text-lg bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl role-transition" disabled={loading || uploadingPhotosCount > 0}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {loading
                        ? isEditMode
                            ? t("owner.form.savingChangesBtn")
                            : t("owner.form.creatingBtn")
                        : isEditMode
                        ? t("owner.form.saveChangesBtn")
                        : t("owner.form.createBtn")}
                </Button>
            </div>
        </form>
    );
}
