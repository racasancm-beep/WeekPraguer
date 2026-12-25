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
import { Loader2, MapPin, Plus, X, KeyRound, ShieldCheck, MessageSquare, Sparkles, Clock, CheckCircle2, Search, Zap } from "lucide-react";
import MapComponent from "@/components/ui/map-component";
import { getSpacePath } from "@/lib/seo";
import { OptimizedListingImage } from "@/components/ui/optimized-listing-image";
import { AMENITIES_OPTIONS } from "@/lib/constants/amenities";
import { compressImageFile } from "@/lib/image-compress";
import {
    hydrateSpaceAmenitiesForForm,
    buildAmenitiesPayload,
    parseFreeTextSpecifications,
} from "@/lib/amenities-utils";
import { useLanguage } from "@/lib/i18n/language-context";
import { PrepTimeWatchPicker } from "@/components/owner/prep-time-watch-picker";

interface VerifiedAddressSuggestion {
    id: string;
    name: string;
    address: string;
    formattedAddress?: string;
    streetAddress?: string;
    city?: string;
    district?: string;
    lat: number;
    lng: number;
}

const VERIFIED_LOCATION_COPY: Record<
    "ro" | "en" | "hu" | "de",
    {
        hint: string;
        searchLabel: string;
        searchPlaceholder: string;
        searching: string;
        noResults: string;
        verifiedBadge: string;
        unverifiedPrompt: string;
        previewLabel: string;
        cityChip: string;
        districtChip: string;
        streetChip: string;
        coordsChip: string;
        detailsLabel: string;
        detailsPlaceholder: string;
        requiredToast: string;
    }
> = {
    ro: {
        hint: "Caută adresa exactă în bara de mai jos sau fixează pin-ul direct pe hartă. Orașul, sectorul/cartierul și strada sunt completate automat și blocate după poziția pin-ului, astfel încât titlul și harta să fie mereu identice.",
        searchLabel: "Caută adresa verificată (Google Maps)",
        searchPlaceholder: "Scrie strada, numărul și orașul (ex. Șoseaua Pantelimon 258, București)...",
        searching: "Se caută adrese verificate...",
        noResults: "Nicio adresă găsită. Încearcă alt nume de stradă sau dă click direct pe hartă.",
        verifiedBadge: "Pin & Adresă Verificate",
        unverifiedPrompt: "Selectează o adresă din lista de căutare sau dă click pe hartă pentru a fixa locația verificată.",
        previewLabel: "Afișat sub titlul anunțului:",
        cityChip: "Oraș (blocat după pin)",
        districtChip: "Sector / Zonă",
        streetChip: "Stradă & Număr",
        coordsChip: "Coordonate Pin",
        detailsLabel: "Detalii suplimentare clădire / etaj / apartament (opțional)",
        detailsPlaceholder: "ex. Bl. 13E, Sc. A, Et. 2, Ap. 5 sau reper intrare...",
        requiredToast: "Te rugăm să selectezi o adresă verificată din căutare sau direct pe hartă.",
    },
    en: {
        hint: "Search the exact address below or place the pin directly on the map. City, district, and street are automatically populated and locked to the map pin so the listing header and map always match.",
        searchLabel: "Search verified address (Google Maps)",
        searchPlaceholder: "Type street, number, and city (e.g. Calea Victoriei 120, Bucharest)...",
        searching: "Searching verified addresses...",
        noResults: "No matching address found. Try another street name or click directly on the map.",
        verifiedBadge: "Verified Pin & Address",
        unverifiedPrompt: "Pick an address from search suggestions or click on the map to lock the verified location.",
        previewLabel: "Shown under listing title:",
        cityChip: "City (locked to pin)",
        districtChip: "District / Area",
        streetChip: "Street & Number",
        coordsChip: "Pin Coordinates",
        detailsLabel: "Building / floor / apartment details (optional)",
        detailsPlaceholder: "e.g. Bldg B, 2nd Floor, Suite 5 or entrance note...",
        requiredToast: "Please select a verified address from search suggestions or directly on the map.",
    },
    hu: {
        hint: "Keresd meg a pontos címet alább, vagy helyezd el a tűt közvetlenül a térképen. A város, kerület és utca automatikusan a térképtűhöz igazodik és zárolva van.",
        searchLabel: "Ellenőrzött cím keresése (Google Maps)",
        searchPlaceholder: "Írd be az utcát, házszámot és várost...",
        searching: "Címek keresése...",
        noResults: "Nincs találat. Próbálj másik címet, vagy kattints a térképre.",
        verifiedBadge: "Ellenőrzött cím és térképtű",
        unverifiedPrompt: "Válassz egy címet a javaslatokból, vagy kattints a térképre a helyszín rögzítéséhez.",
        previewLabel: "A cím alatt megjelenő szöveg:",
        cityChip: "Város (tűhöz rögzítve)",
        districtChip: "Kerület / Környék",
        streetChip: "Utca és házszám",
        coordsChip: "Koordináták",
        detailsLabel: "Épület / emelet / ajtó részletek (opcionális)",
        detailsPlaceholder: "pl. B épület, 2. emelet, 5. ajtó...",
        requiredToast: "Kérjük, válassz egy ellenőrzött címet a keresőből vagy a térképről.",
    },
    de: {
        hint: "Suche unten nach der genauen Adresse oder setze den Pin direkt auf der Karte. Stadt, Bezirk und Straße werden automatisch mit dem Karten-Pin synchronisiert und gesperrt.",
        searchLabel: "Verifizierte Adresse suchen (Google Maps)",
        searchPlaceholder: "Straße, Hausnummer und Stadt eingeben...",
        searching: "Verifizierte Adressen werden gesucht...",
        noResults: "Keine Adresse gefunden. Versuche einen anderen Straßennamen oder klicke auf die Karte.",
        verifiedBadge: "Pin & Adresse verifiziert",
        unverifiedPrompt: "Wähle eine Adresse aus den Vorschlägen oder klicke auf die Karte, um den Standort festzulegen.",
        previewLabel: "Unter dem Titel angezeigt:",
        cityChip: "Stadt (an Pin gekoppelt)",
        districtChip: "Bezirk / Viertel",
        streetChip: "Straße & Hausnummer",
        coordsChip: "Pin-Koordinaten",
        detailsLabel: "Gebäude / Etage / Wohnung (optional)",
        detailsPlaceholder: "z. B. Haus B, 2. OG, Eingang Hof...",
        requiredToast: "Bitte wähle eine verifizierte Adresse über die Suche oder direkt auf der Karte aus.",
    },
};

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
    address: z.string().optional().default(""),
    city: z.string().optional().default(""),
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
    bookingMode: z.enum(["REQUEST_APPROVAL", "INSTANT_BOOK"]).default("REQUEST_APPROVAL"),
    prepBufferMinutes: z.coerce.number().int().min(0).max(720).default(0),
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
    const { t, language, translateAmenity } = useLanguage();
    const locCopy = VERIFIED_LOCATION_COPY[(language as "ro" | "en" | "hu" | "de") || "ro"] || VERIFIED_LOCATION_COPY.ro;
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

    const hasInitialVerifiedPin = Boolean(
        initialData?.city?.trim() &&
            typeof initialData?.latitude === "number" &&
            Number.isFinite(initialData.latitude) &&
            typeof initialData?.longitude === "number" &&
            Number.isFinite(initialData.longitude)
    );

    const [loading, setLoading] = useState(false);
    const [geocoding, setGeocoding] = useState(false);
    const [mapZoom, setMapZoom] = useState<number>(hasInitialVerifiedPin ? 15 : 13);
    const [mapFocusLabel, setMapFocusLabel] = useState<string>(
        initialData?.city
            ? initialData?.district
                ? `${initialData.city} · ${initialData.district}`
                : initialData.city
            : "București"
    );
    const [photos, setPhotos] = useState<string[]>(
        initialData?.photos?.map((p: any) => (typeof p === "string" ? p : p.url)).filter(Boolean) || []
    );
    const [photoUrl, setPhotoUrl] = useState("");
    const [uploadingPhotosCount, setUploadingPhotosCount] = useState(0);
    const r2FallbackNotifiedRef = useRef(false);
    const placeSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const reverseAbortRef = useRef<AbortController | null>(null);
    const addressAutocompleteRef = useRef<HTMLDivElement | null>(null);

    const [locationVerified, setLocationVerified] = useState<boolean>(hasInitialVerifiedPin);
    const [addressSearchQuery, setAddressSearchQuery] = useState<string>(
        hasInitialVerifiedPin
            ? [initialData?.address, initialData?.district, initialData?.city].filter(Boolean).join(", ")
            : ""
    );
    const [addressDetails, setAddressDetails] = useState<string>("");
    const [addressDropdownOpen, setAddressDropdownOpen] = useState(false);
    const [addressSuggestions, setAddressSuggestions] = useState<VerifiedAddressSuggestion[]>([]);
    const [searchingPlaces, setSearchingPlaces] = useState(false);
    const [highlightedPlaceIndex, setHighlightedPlaceIndex] = useState(-1);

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
            bookingMode:
                initialData?.bookingMode === "INSTANT_BOOK"
                    ? "INSTANT_BOOK"
                    : "REQUEST_APPROVAL",
            prepBufferMinutes:
                initialData?.bookingMode === "INSTANT_BOOK"
                    ? Math.min(720, Math.max(0, Number(initialData?.prepBufferMinutes) || 0))
                    : 0,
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

    // Close verified address dropdown on outside click
    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (addressAutocompleteRef.current && !addressAutocompleteRef.current.contains(e.target as Node)) {
                setAddressDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);

    // Live Google Places address autocomplete search
    useEffect(() => {
        if (placeSearchTimerRef.current) clearTimeout(placeSearchTimerRef.current);

        const q = addressSearchQuery.trim();
        if (!addressDropdownOpen || q.length < 2) {
            if (q.length < 2) {
                setAddressSuggestions([]);
                setSearchingPlaces(false);
            }
            return;
        }

        let cancelled = false;
        setSearchingPlaces(true);
        placeSearchTimerRef.current = setTimeout(async () => {
            try {
                const res = await fetch(`/api/maps/search?q=${encodeURIComponent(q)}`);
                if (!res.ok || cancelled) return;
                const data = await res.json();
                if (!cancelled) {
                    setAddressSuggestions(Array.isArray(data?.places) ? data.places : []);
                }
            } catch {
                if (!cancelled) {
                    setAddressSuggestions([]);
                }
            } finally {
                if (!cancelled) {
                    setSearchingPlaces(false);
                }
            }
        }, 250);

        return () => {
            cancelled = true;
            if (placeSearchTimerRef.current) clearTimeout(placeSearchTimerRef.current);
        };
    }, [addressSearchQuery, addressDropdownOpen]);

    // Authoritative pin resolver: reverse-geocodes (lat, lng) so city, district, and street ALWAYS match the pin
    const resolveAndLockPin = useCallback(
        async (
            newLat: number,
            newLng: number,
            targetZoom = 16,
            prefill?: { city?: string; district?: string; streetAddress?: string; displayQuery?: string }
        ) => {
            updateCoordinates(newLat, newLng, targetZoom);
            setAddressDropdownOpen(false);
            setHighlightedPlaceIndex(-1);

            if (prefill?.city && prefill?.streetAddress) {
                form.setValue("city", prefill.city, { shouldValidate: true, shouldDirty: true });
                form.setValue("district", prefill.district || "", { shouldValidate: true, shouldDirty: true });
                form.setValue("address", prefill.streetAddress, { shouldValidate: true, shouldDirty: true });
                setLocationVerified(true);
                setMapFocusLabel([prefill.city, prefill.district].filter(Boolean).join(" · "));
                if (prefill.displayQuery) {
                    setAddressSearchQuery(prefill.displayQuery);
                }
            }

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

                const resolvedCity = String(data.city || prefill?.city || "").trim();
                const resolvedDistrict = String(data.district || prefill?.district || "").trim();
                const resolvedStreet = String(
                    data.address || prefill?.streetAddress || data.formattedAddress || resolvedCity
                ).trim();

                if (resolvedCity) {
                    form.setValue("city", resolvedCity, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                    form.setValue("district", resolvedDistrict, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                    form.setValue("address", resolvedStreet, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                    setLocationVerified(true);

                    const fullSummary = [resolvedStreet, resolvedDistrict, resolvedCity].filter(Boolean).join(", ");
                    setAddressSearchQuery(fullSummary);
                    setMapFocusLabel([resolvedCity, resolvedDistrict].filter(Boolean).join(" · "));
                }
            } catch {
                // Keep prefill if offline
            } finally {
                if (!controller.signal.aborted) {
                    setGeocoding(false);
                }
            }
        },
        [form, updateCoordinates]
    );

    const selectAddressSuggestion = useCallback(
        (item: VerifiedAddressSuggestion) => {
            void resolveAndLockPin(item.lat, item.lng, 16, {
                city: item.city,
                district: item.district,
                streetAddress: item.streetAddress || item.name,
                displayQuery: item.formattedAddress || item.address || item.name,
            });
        },
        [resolveAndLockPin]
    );

    const handleMapLocationPick = useCallback(
        async (newLat: number, newLng: number, currentZoom?: number) => {
            const targetZoom = typeof currentZoom === "number" ? Math.max(currentZoom, 15) : Math.max(mapZoom, 15);
            await resolveAndLockPin(newLat, newLng, targetZoom);
        },
        [mapZoom, resolveAndLockPin]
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
            const finalLat = Number(values.latitude);
            const finalLng = Number(values.longitude);

            if (
                !locationVerified ||
                !values.city?.trim() ||
                !values.address?.trim() ||
                !Number.isFinite(finalLat) ||
                !Number.isFinite(finalLng)
            ) {
                toast.error(locCopy.requiredToast);
                setLoading(false);
                return;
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
                    addressDetails: addressDetails.trim() || null,
                    hourlyRate: effectiveHourlyRate,
                    listingType,
                    isService: isServiceListing,
                    serviceCategory: isServiceListing ? (resolvedServiceCategory || "General") : null,
                    availableHours: isServiceListing ? (availableHours.trim() || "09:00 - 18:00") : null,
                    bookingMode:
                        values.bookingMode === "INSTANT_BOOK"
                            ? "INSTANT_BOOK"
                            : "REQUEST_APPROVAL",
                    prepBufferMinutes:
                        values.bookingMode === "INSTANT_BOOK"
                            ? Math.min(720, Math.max(0, Math.round(Number(values.prepBufferMinutes) || 0)))
                            : 0,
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
                    const nextPath = data?.space
                        ? getSpacePath({ id: data.space.id, slug: data.space.slug })
                        : `/spaces/${targetSpaceId}`;
                    router.push(nextPath);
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

            <div className="space-y-4 p-5 rounded-2xl border border-[#E2E8F0] dark:border-gray-700 bg-[#F8FAFC] dark:bg-gray-800/40 shadow-sm">
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-[#111827] dark:text-gray-100 flex items-center gap-2">
                            <MapPin className="w-5 h-5 text-[var(--role-accent)]" />
                            <span>{t("owner.form.location")}</span>
                        </h3>
                        {locationVerified && watchedCity ? (
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-3 py-1 rounded-full">
                                {geocoding ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                                ) : (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                )}
                                <span>{locCopy.verifiedBadge}</span>
                            </div>
                        ) : (
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 bg-amber-100/80 border border-amber-300 px-3 py-1 rounded-full">
                                {geocoding ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                                ) : (
                                    <MapPin className="w-3.5 h-3.5 text-amber-700" />
                                )}
                                <span>{mapFocusLabel}</span>
                            </div>
                        )}
                    </div>
                    <p className="text-xs text-[#4B5563] dark:text-gray-400 leading-relaxed">
                        {locCopy.hint}
                    </p>
                </div>

                {/* Single Verified Google Places Address Search Bar */}
                <div className="relative" ref={addressAutocompleteRef}>
                    <label className="text-sm font-semibold mb-1.5 block text-[#111827] dark:text-gray-100">
                        {locCopy.searchLabel} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                            name="verifiedAddressSearch"
                            autoComplete="off"
                            value={addressSearchQuery}
                            placeholder={locCopy.searchPlaceholder}
                            className="pl-10 pr-9 h-11 bg-white dark:bg-gray-900 border-[#CBD5E1] rounded-xl font-medium"
                            onFocus={() => setAddressDropdownOpen(true)}
                            onChange={(e) => {
                                setAddressSearchQuery(e.target.value);
                                setAddressDropdownOpen(true);
                                setHighlightedPlaceIndex(-1);
                            }}
                            onKeyDown={(e) => {
                                if (!addressDropdownOpen || addressSuggestions.length === 0) return;
                                if (e.key === "ArrowDown") {
                                    e.preventDefault();
                                    setHighlightedPlaceIndex((prev) => (prev + 1) % addressSuggestions.length);
                                } else if (e.key === "ArrowUp") {
                                    e.preventDefault();
                                    setHighlightedPlaceIndex((prev) =>
                                        prev <= 0 ? addressSuggestions.length - 1 : prev - 1
                                    );
                                } else if (e.key === "Enter") {
                                    e.preventDefault();
                                    const targetIdx = highlightedPlaceIndex >= 0 ? highlightedPlaceIndex : 0;
                                    if (addressSuggestions[targetIdx]) {
                                        selectAddressSuggestion(addressSuggestions[targetIdx]);
                                    }
                                } else if (e.key === "Escape") {
                                    setAddressDropdownOpen(false);
                                }
                            }}
                        />
                        {addressSearchQuery && (
                            <button
                                type="button"
                                aria-label="Clear search"
                                onClick={() => {
                                    setAddressSearchQuery("");
                                    setAddressSuggestions([]);
                                    setAddressDropdownOpen(true);
                                }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>

                    {addressDropdownOpen && addressSearchQuery.trim().length >= 2 && (
                        <div
                            data-verified-address-autocomplete="true"
                            className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-64 overflow-y-auto rounded-xl border border-[#CBD5E1] bg-white dark:bg-gray-900 shadow-xl divide-y divide-gray-100 dark:divide-gray-800"
                        >
                            {searchingPlaces ? (
                                <div className="px-4 py-3 text-xs text-gray-500 flex items-center gap-2">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--role-accent)]" />
                                    <span>{locCopy.searching}</span>
                                </div>
                            ) : addressSuggestions.length === 0 ? (
                                <div className="px-4 py-3 text-xs text-gray-500">{locCopy.noResults}</div>
                            ) : (
                                addressSuggestions.map((item, idx) => (
                                    <button
                                        key={`${item.id}-${idx}`}
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            selectAddressSuggestion(item);
                                        }}
                                        className={`w-full px-3.5 py-2.5 text-left flex items-start justify-between gap-3 text-xs transition-colors ${
                                            idx === highlightedPlaceIndex
                                                ? "bg-[var(--role-accent-tint)] text-[#111827]"
                                                : "hover:bg-[#F8FAFC] text-[#111827] dark:text-gray-100"
                                        }`}
                                    >
                                        <div className="flex items-start gap-2.5 min-w-0">
                                            <MapPin className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                            <div className="min-w-0">
                                                <div className="font-bold truncate">{item.name}</div>
                                                <div className="text-[11px] text-gray-500 truncate">
                                                    {item.formattedAddress || item.address}
                                                </div>
                                            </div>
                                        </div>
                                        {item.city && (
                                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                                                {item.city}
                                            </span>
                                        )}
                                    </button>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {/* Interactive Map Pin */}
                <div className="h-72 sm:h-80 rounded-xl overflow-hidden border border-[#CBD5E1] shadow-inner bg-white">
                    <MapComponent
                        lat={Number(watchedLat) || 44.4268}
                        lng={Number(watchedLng) || 26.1025}
                        zoom={mapZoom}
                        address={fullLocationLabel || watchedCity}
                        onLocationChange={handleMapLocationPick}
                    />
                </div>

                {/* Read-Only Verified Location Chips (Locked to Map Pin) */}
                {locationVerified && watchedCity ? (
                    <div className="rounded-xl bg-white dark:bg-gray-900 border border-emerald-200 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                            <span className="text-gray-500 font-medium">{locCopy.previewLabel}</span>
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#111827] dark:text-gray-100 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                <span>
                                    {watchedAddress}
                                    {addressDetails.trim() ? `, ${addressDetails.trim()}` : ""}
                                </span>
                                <span>•</span>
                                <span className="text-emerald-900">{watchedCity}</span>
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            <div className="rounded-lg bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 px-2.5 py-2">
                                <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                                    {locCopy.cityChip}
                                </div>
                                <div className="font-bold text-[#111827] dark:text-gray-100 truncate mt-0.5">
                                    {watchedCity}
                                </div>
                            </div>
                            <div className="rounded-lg bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 px-2.5 py-2">
                                <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                                    {locCopy.districtChip}
                                </div>
                                <div className="font-semibold text-[#111827] dark:text-gray-100 truncate mt-0.5">
                                    {watchedDistrict || "—"}
                                </div>
                            </div>
                            <div className="rounded-lg bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 px-2.5 py-2">
                                <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                                    {locCopy.streetChip}
                                </div>
                                <div className="font-semibold text-[#111827] dark:text-gray-100 truncate mt-0.5">
                                    {watchedAddress}
                                </div>
                            </div>
                            <div className="rounded-lg bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 px-2.5 py-2">
                                <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
                                    {locCopy.coordsChip}
                                </div>
                                <div className="font-mono text-[11px] text-gray-600 dark:text-gray-300 truncate mt-0.5">
                                    {Number(watchedLat).toFixed(5)}, {Number(watchedLng).toFixed(5)}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 text-xs font-medium text-amber-900 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>{locCopy.unverifiedPrompt}</span>
                    </div>
                )}

                {/* Optional Building / Floor / Apartment Details */}
                <div>
                    <label className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1 block">
                        {locCopy.detailsLabel}
                    </label>
                    <Input
                        name="addressDetails"
                        maxLength={80}
                        value={addressDetails}
                        onChange={(e) => setAddressDetails(e.target.value)}
                        placeholder={locCopy.detailsPlaceholder}
                        className="bg-white dark:bg-gray-900 border-[#CBD5E1] rounded-xl text-xs h-10"
                    />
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

            {/* Booking Mode Selector (Applies to BOTH Spaces & Services — Single Choice Only) */}
            <div className="space-y-4 p-5 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] dark:bg-gray-800 dark:border-gray-700 shadow-sm">
                <div>
                    <h3 className="text-lg font-black text-[#111827] dark:text-gray-100 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-[var(--role-accent)]" />
                        {t("bookingMode.sectionTitle") || "Mod de Rezervare"}
                    </h3>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                        {t("bookingMode.sectionDesc") || "Alege o singură opțiune pentru modul în care clienții pot rezerva acest spațiu sau serviciu."}
                    </p>
                </div>

                <div
                    role="radiogroup"
                    aria-label={t("bookingMode.sectionTitle") || "Mod de Rezervare"}
                    className="grid sm:grid-cols-2 gap-3"
                >
                    <button
                        type="button"
                        role="radio"
                        aria-checked={form.watch("bookingMode") === "REQUEST_APPROVAL"}
                        onClick={() => form.setValue("bookingMode", "REQUEST_APPROVAL")}
                        className={`text-left p-4 rounded-xl border-2 transition-all ${
                            form.watch("bookingMode") === "REQUEST_APPROVAL"
                                ? "bg-white border-[var(--role-accent)] ring-2 ring-[var(--role-accent-tint)] shadow-sm"
                                : "bg-white/60 border-gray-200 hover:border-gray-300 opacity-80"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="inline-flex items-center gap-1.5 font-black text-sm text-[#111827]">
                                <Clock className="w-4 h-4 text-[var(--role-accent)]" />
                                {t("bookingMode.requestTitle") || "Cu aprobare proprietar"}
                            </span>
                            {form.watch("bookingMode") === "REQUEST_APPROVAL" && (
                                <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0" />
                            )}
                        </div>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            {t("bookingMode.requestDesc") || "Primești cererea de rezervare și o aprobi manual înainte ca clientul să efectueze plata."}
                        </p>
                    </button>

                    <button
                        type="button"
                        role="radio"
                        aria-checked={form.watch("bookingMode") === "INSTANT_BOOK"}
                        onClick={() => form.setValue("bookingMode", "INSTANT_BOOK")}
                        className={`text-left p-4 rounded-xl border-2 transition-all ${
                            form.watch("bookingMode") === "INSTANT_BOOK"
                                ? "bg-amber-50/70 border-amber-500 ring-2 ring-amber-200/70 shadow-sm"
                                : "bg-white/60 border-gray-200 hover:border-gray-300 opacity-80"
                        }`}
                    >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="inline-flex items-center gap-1.5 font-black text-sm text-[#111827]">
                                <Zap className="w-4 h-4 text-amber-500 fill-amber-400" />
                                {t("bookingMode.instantTitle") || "Rezervare Instant (Directă)"}
                            </span>
                            {form.watch("bookingMode") === "INSTANT_BOOK" && (
                                <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                            )}
                        </div>
                        <p className="text-xs text-gray-600 leading-relaxed">
                            {t("bookingMode.instantDesc") || "Clientul trece direct la plată și confirmare imediată, fără aprobare prealabilă. Primești notificare imediată și poți anula dacă este necesar."}
                        </p>
                    </button>
                </div>

                {form.watch("bookingMode") === "INSTANT_BOOK" && (
                    <PrepTimeWatchPicker
                        value={Number(form.watch("prepBufferMinutes")) || 0}
                        onChange={(mins) =>
                            form.setValue("prepBufferMinutes", mins, { shouldDirty: true })
                        }
                    />
                )}
            </div>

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
