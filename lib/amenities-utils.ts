import { AMENITIES_OPTIONS } from "@/lib/constants/amenities";

export const EXTRA_CHARGE_PREFIX = "EXTRA::";

export interface LegacyAmenityFlags {
    hasWifi?: boolean;
    hasProjector?: boolean;
    hasKitchen?: boolean;
    hasAC?: boolean;
    hasParking?: boolean;
}

export const LEGACY_AMENITY_FLAG_MAP: Array<{
    flag: keyof LegacyAmenityFlags;
    preset: string;
}> = [
    { flag: "hasWifi", preset: "High-Speed Wi-Fi" },
    { flag: "hasProjector", preset: "Whiteboards/Projectors" },
    { flag: "hasKitchen", preset: "Kitchen Access" },
    { flag: "hasAC", preset: "Air Conditioning" },
    { flag: "hasParking", preset: "On-site Parking" },
];

const PRESET_LOOKUP = new Map<string, string>(
    AMENITIES_OPTIONS.map((option) => [option.toLowerCase(), option])
);

export function isExtraChargeAmenity(item: string): boolean {
    return typeof item === "string" && item.startsWith(EXTRA_CHARGE_PREFIX);
}

export function stripExtraChargePrefix(item: string): string {
    if (!isExtraChargeAmenity(item)) return item.trim();
    return item.slice(EXTRA_CHARGE_PREFIX.length).trim();
}

export function toExtraChargeAmenity(label: string): string {
    const clean = stripExtraChargePrefix(label).trim();
    return clean ? `${EXTRA_CHARGE_PREFIX}${clean}` : "";
}

/**
 * Splits free-text or pasted specification/amenity lists into individual items.
 * Handles newlines, bullets, numbered lists, semicolons, and non-decimal commas
 * while preserving decimal numbers inside prices such as "25,50 RON".
 */
export function parseFreeTextSpecifications(raw: string): string[] {
    if (!raw || !raw.trim()) return [];

    const chunks = raw
        .split(/\r?\n|;|•|,(?!\d)/g)
        .map((part) =>
            part
                .trim()
                .replace(/^[-–—*•●▪✓✔+]+\s*/, "")
                .replace(/^\d+[.)]\s+/, "")
                .trim()
        )
        .filter(Boolean);

    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of chunks) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            result.push(item);
        }
    }
    return result;
}

export function parseRawAmenitiesList(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw.filter((item): item is string => typeof item === "string").map((s) => s.trim()).filter(Boolean);
    }
    if (typeof raw === "string" && raw.trim()) {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed
                    .filter((item): item is string => typeof item === "string")
                    .map((s) => s.trim())
                    .filter(Boolean);
            }
        } catch {
            return parseFreeTextSpecifications(raw);
        }
    }
    return [];
}

/**
 * Hydrates saved DB amenities + legacy booleans back into the unified form controls:
 * preset checkboxes, custom included free-text specifications, and extra-charge amenities.
 */
export function hydrateSpaceAmenitiesForForm(
    rawAmenitiesList: unknown,
    legacyFlags?: LegacyAmenityFlags,
    isNewSpace?: boolean
): {
    presetAmenities: string[];
    customSpecsText: string;
    extraChargeText: string;
} {
    const rawItems = parseRawAmenitiesList(rawAmenitiesList);
    const presetSet = new Set<string>();
    const customIncluded: string[] = [];
    const customSeen = new Set<string>();
    const extraCharge: string[] = [];
    const extraSeen = new Set<string>();

    for (const item of rawItems) {
        if (isExtraChargeAmenity(item)) {
            const cleanExtra = stripExtraChargePrefix(item);
            if (cleanExtra) {
                const key = cleanExtra.toLowerCase();
                if (!extraSeen.has(key)) {
                    extraSeen.add(key);
                    extraCharge.push(cleanExtra);
                }
            }
            continue;
        }

        const matchedPreset = PRESET_LOOKUP.get(item.toLowerCase());
        if (matchedPreset) {
            presetSet.add(matchedPreset);
        } else {
            const key = item.toLowerCase();
            if (!customSeen.has(key)) {
                customSeen.add(key);
                customIncluded.push(item);
            }
        }
    }

    if (legacyFlags) {
        for (const { flag, preset } of LEGACY_AMENITY_FLAG_MAP) {
            if (legacyFlags[flag] && !extraSeen.has(preset.toLowerCase())) {
                if (!isNewSpace || rawItems.length === 0) {
                    presetSet.add(preset);
                }
            }
        }
    }

    return {
        presetAmenities: AMENITIES_OPTIONS.filter((opt) => presetSet.has(opt)),
        customSpecsText: customIncluded.join("\n"),
        extraChargeText: extraCharge.join("\n"),
    };
}

/**
 * Combines preset checkboxes, custom included free-text specs, and extra-charge amenities
 * into the persisted `amenitiesList` string array plus synced legacy booleans.
 */
export function buildAmenitiesPayload(
    presetAmenities: string[],
    customSpecsText: string,
    extraChargeText: string
): {
    amenitiesList: string[];
    hasWifi: boolean;
    hasProjector: boolean;
    hasKitchen: boolean;
    hasAC: boolean;
    hasParking: boolean;
} {
    const includedSeen = new Set<string>();
    const combined: string[] = [];

    for (const item of presetAmenities || []) {
        const clean = item.trim();
        if (!clean || isExtraChargeAmenity(clean)) continue;
        const key = clean.toLowerCase();
        if (!includedSeen.has(key)) {
            includedSeen.add(key);
            combined.push(clean);
        }
    }

    for (const spec of parseFreeTextSpecifications(customSpecsText)) {
        const key = spec.toLowerCase();
        if (!includedSeen.has(key)) {
            includedSeen.add(key);
            combined.push(spec);
        }
    }

    const extraSeen = new Set<string>();
    for (const extra of parseFreeTextSpecifications(extraChargeText)) {
        const cleanExtra = stripExtraChargePrefix(extra);
        const key = cleanExtra.toLowerCase();
        if (cleanExtra && !extraSeen.has(key)) {
            extraSeen.add(key);
            combined.push(toExtraChargeAmenity(cleanExtra));
        }
    }

    const presetSelectedLower = new Set(
        (presetAmenities || []).map((a) => a.trim().toLowerCase())
    );

    return {
        amenitiesList: combined,
        hasWifi: presetSelectedLower.has("high-speed wi-fi"),
        hasProjector: presetSelectedLower.has("whiteboards/projectors"),
        hasKitchen: presetSelectedLower.has("kitchen access"),
        hasAC: presetSelectedLower.has("air conditioning"),
        hasParking: presetSelectedLower.has("on-site parking"),
    };
}

/**
 * Separates saved amenitiesList + legacy booleans into included items and extra-charge items
 * for display on the published space page.
 */
export function parseSpaceAmenitiesForDisplay(
    rawAmenitiesList: unknown,
    legacyFlags?: LegacyAmenityFlags
): {
    included: string[];
    extraCharge: string[];
} {
    const rawItems = parseRawAmenitiesList(rawAmenitiesList);
    const included: string[] = [];
    const extraCharge: string[] = [];
    const includedSeen = new Set<string>();
    const extraSeen = new Set<string>();

    for (const item of rawItems) {
        if (isExtraChargeAmenity(item)) {
            const clean = stripExtraChargePrefix(item);
            if (clean) {
                const key = clean.toLowerCase();
                if (!extraSeen.has(key)) {
                    extraSeen.add(key);
                    extraCharge.push(clean);
                }
            }
        } else {
            const clean = item.trim();
            if (clean) {
                const key = clean.toLowerCase();
                if (!includedSeen.has(key)) {
                    includedSeen.add(key);
                    included.push(clean);
                }
            }
        }
    }

    if (legacyFlags) {
        for (const { flag, preset } of LEGACY_AMENITY_FLAG_MAP) {
            const key = preset.toLowerCase();
            if (legacyFlags[flag] && !includedSeen.has(key) && !extraSeen.has(key)) {
                includedSeen.add(key);
                included.push(preset);
            }
        }
    }

    return { included, extraCharge };
}

export type AmenityCategoryId =
    | "connectivity_tech"
    | "workspace_comfort"
    | "kitchen_hospitality"
    | "access_parking_security"
    | "custom_specs"
    | "extra_charge";

export interface AmenityFilterItem {
    value: string;
    label: string;
    isExtraCharge?: boolean;
}

export interface AmenityCategoryGroup {
    id: AmenityCategoryId;
    titleKey: string;
    defaultTitle: string;
    items: AmenityFilterItem[];
}

export const AMENITY_CATEGORY_PRESETS: Array<{
    id: Exclude<AmenityCategoryId, "custom_specs" | "extra_charge">;
    titleKey: string;
    defaultTitle: string;
    items: string[];
}> = [
    {
        id: "connectivity_tech",
        titleKey: "filters.amenityCat.connectivityTech",
        defaultTitle: "Connectivity & Tech",
        items: ["High-Speed Wi-Fi", "Whiteboards/Projectors", "Print/Scan Facilities"],
    },
    {
        id: "workspace_comfort",
        titleKey: "filters.amenityCat.workspaceComfort",
        defaultTitle: "Workspace & Comfort",
        items: [
            "Professional Meeting Rooms",
            "Ergonomic Furniture",
            "Natural Lighting",
            "Air Conditioning",
            "Quiet Zones",
            "Breakout Areas",
            "Soundproofing",
            "Outdoor Terrace",
        ],
    },
    {
        id: "kitchen_hospitality",
        titleKey: "filters.amenityCat.kitchenHospitality",
        defaultTitle: "Kitchen & Hospitality",
        items: ["Kitchen Access", "Free Coffee/Tea", "Reception Services", "On-site Showers"],
    },
    {
        id: "access_parking_security",
        titleKey: "filters.amenityCat.accessSecurity",
        defaultTitle: "Access, Parking & Security",
        items: [
            "On-site Parking",
            "Secure Bike Storage",
            "24/7 Access",
            "Advanced Security",
            "ADA Accessibility",
        ],
    },
];

/**
 * Builds the complete categorized list of amenities for Explore filters:
 * starts with all standard preset categories and dynamically merges all custom
 * specifications and extra-charge amenities found on active spaces on the platform.
 */
export function buildCategorizedAmenities(
    spaces: Array<{
        amenitiesList?: string | null;
        hasWifi?: boolean;
        hasProjector?: boolean;
        hasKitchen?: boolean;
        hasAC?: boolean;
        hasParking?: boolean;
    }>
): AmenityCategoryGroup[] {
    const customMap = new Map<string, string>();
    const extraMap = new Map<string, string>();

    for (const sp of spaces) {
        const parsed = parseSpaceAmenitiesForDisplay(sp.amenitiesList, {
            hasWifi: sp.hasWifi,
            hasProjector: sp.hasProjector,
            hasKitchen: sp.hasKitchen,
            hasAC: sp.hasAC,
            hasParking: sp.hasParking,
        });

        for (const inc of parsed.included) {
            const lower = inc.trim().toLowerCase();
            if (!lower || PRESET_LOOKUP.has(lower)) continue;
            if (!customMap.has(lower)) {
                customMap.set(lower, inc.trim());
            }
        }

        for (const ext of parsed.extraCharge) {
            const lower = ext.trim().toLowerCase();
            if (!lower) continue;
            if (!extraMap.has(lower)) {
                extraMap.set(lower, ext.trim());
            }
        }
    }

    const groups: AmenityCategoryGroup[] = AMENITY_CATEGORY_PRESETS.map((cat) => ({
        id: cat.id,
        titleKey: cat.titleKey,
        defaultTitle: cat.defaultTitle,
        items: cat.items.map((preset) => ({
            value: preset,
            label: preset,
            isExtraCharge: false,
        })),
    }));

    const customItems = Array.from(customMap.values())
        .sort((a, b) => a.localeCompare(b))
        .map((label) => ({
            value: label,
            label,
            isExtraCharge: false,
        }));

    if (customItems.length > 0) {
        groups.push({
            id: "custom_specs",
            titleKey: "filters.amenityCat.customSpecs",
            defaultTitle: "Custom Space Specifications",
            items: customItems,
        });
    }

    const extraItems = Array.from(extraMap.values())
        .sort((a, b) => a.localeCompare(b))
        .map((label) => ({
            value: toExtraChargeAmenity(label),
            label,
            isExtraCharge: true,
        }));

    if (extraItems.length > 0) {
        groups.push({
            id: "extra_charge",
            titleKey: "filters.amenityCat.extraCharge",
            defaultTitle: "Extra-Charge Amenities",
            items: extraItems,
        });
    }

    return groups;
}
