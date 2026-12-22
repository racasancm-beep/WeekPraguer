import { STRICT_VERIFIED_AND_REVIEWS_CUTOFF } from "@/lib/review-utils";

export interface SpaceTimeZoneLike {
    city?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    createdAt?: Date | string | null;
    timeZone?: string | null;
}

/**
 * Cutoff rule: applies IANA city-based timezone storage & formatting ONLY to
 * the last 2 created spaces ("Casa cea impunatoare" 2026-12-20, "Casa de placinte" 2026-12-21)
 * and every space & service created from now on. Legacy listings remain untouched.
 */
export const SPACE_TIMEZONE_CUTOFF = STRICT_VERIFIED_AND_REVIEWS_CUTOFF;

export function usesSpaceTimezoneRule(createdAt?: Date | string | null): boolean {
    if (!createdAt) return false;
    const d = createdAt instanceof Date ? createdAt : new Date(createdAt);
    if (Number.isNaN(d.getTime())) return false;
    return d.getTime() >= SPACE_TIMEZONE_CUTOFF.getTime();
}

function normalizeCityKey(raw?: string | null): string {
    if (!raw) return "";
    return raw
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

const CITY_TIMEZONE_ENTRIES: Array<[string, string]> = [
    // Romania (EET/EEST)
    ["bucuresti", "Europe/Bucharest"],
    ["bucharest", "Europe/Bucharest"],
    ["cluj", "Europe/Bucharest"],
    ["timisoara", "Europe/Bucharest"],
    ["iasi", "Europe/Bucharest"],
    ["brasov", "Europe/Bucharest"],
    ["constanta", "Europe/Bucharest"],
    ["sibiu", "Europe/Bucharest"],
    ["oradea", "Europe/Bucharest"],
    ["craiova", "Europe/Bucharest"],
    ["buzau", "Europe/Bucharest"],
    ["ploiesti", "Europe/Bucharest"],
    ["arad", "Europe/Bucharest"],
    ["pitesti", "Europe/Bucharest"],
    ["galati", "Europe/Bucharest"],
    ["bacau", "Europe/Bucharest"],
    ["targu mures", "Europe/Bucharest"],
    ["baia mare", "Europe/Bucharest"],
    ["suceava", "Europe/Bucharest"],
    ["braila", "Europe/Bucharest"],
    ["botosani", "Europe/Bucharest"],
    ["satu mare", "Europe/Bucharest"],
    ["ramnicu valcea", "Europe/Bucharest"],
    ["piatra neamt", "Europe/Bucharest"],
    ["drobeta", "Europe/Bucharest"],
    ["focsani", "Europe/Bucharest"],
    ["bistrita", "Europe/Bucharest"],
    ["alba iulia", "Europe/Bucharest"],
    ["deva", "Europe/Bucharest"],
    ["targu jiu", "Europe/Bucharest"],
    ["tulcea", "Europe/Bucharest"],
    ["ilfov", "Europe/Bucharest"],
    // Moldova & Eastern Europe (EET/EEST)
    ["chisinau", "Europe/Chisinau"],
    ["sofia", "Europe/Sofia"],
    ["plovdiv", "Europe/Sofia"],
    ["varna", "Europe/Sofia"],
    ["athens", "Europe/Athens"],
    ["atena", "Europe/Athens"],
    ["thessaloniki", "Europe/Athens"],
    ["helsinki", "Europe/Helsinki"],
    ["tallinn", "Europe/Tallinn"],
    ["riga", "Europe/Riga"],
    ["vilnius", "Europe/Vilnius"],
    ["kyiv", "Europe/Kyiv"],
    ["kiev", "Europe/Kyiv"],
    ["nicosia", "Asia/Nicosia"],
    ["limassol", "Asia/Nicosia"],
    ["istanbul", "Europe/Istanbul"],
    ["ankara", "Europe/Istanbul"],
    // Central Europe (CET/CEST)
    ["budapest", "Europe/Budapest"],
    ["budapesta", "Europe/Budapest"],
    ["debrecen", "Europe/Budapest"],
    ["szeged", "Europe/Budapest"],
    ["gyor", "Europe/Budapest"],
    ["pecs", "Europe/Budapest"],
    ["prague", "Europe/Prague"],
    ["praha", "Europe/Prague"],
    ["praga", "Europe/Prague"],
    ["brno", "Europe/Prague"],
    ["vienna", "Europe/Vienna"],
    ["wien", "Europe/Vienna"],
    ["viena", "Europe/Vienna"],
    ["graz", "Europe/Vienna"],
    ["salzburg", "Europe/Vienna"],
    ["berlin", "Europe/Berlin"],
    ["munich", "Europe/Berlin"],
    ["munchen", "Europe/Berlin"],
    ["frankfurt", "Europe/Berlin"],
    ["hamburg", "Europe/Berlin"],
    ["cologne", "Europe/Berlin"],
    ["koln", "Europe/Berlin"],
    ["stuttgart", "Europe/Berlin"],
    ["dusseldorf", "Europe/Berlin"],
    ["paris", "Europe/Paris"],
    ["lyon", "Europe/Paris"],
    ["marseille", "Europe/Paris"],
    ["nice", "Europe/Paris"],
    ["toulouse", "Europe/Paris"],
    ["bordeaux", "Europe/Paris"],
    ["rome", "Europe/Rome"],
    ["roma", "Europe/Rome"],
    ["milan", "Europe/Rome"],
    ["milano", "Europe/Rome"],
    ["florence", "Europe/Rome"],
    ["firenze", "Europe/Rome"],
    ["venice", "Europe/Rome"],
    ["venezia", "Europe/Rome"],
    ["naples", "Europe/Rome"],
    ["napoli", "Europe/Rome"],
    ["turin", "Europe/Rome"],
    ["bologna", "Europe/Rome"],
    ["madrid", "Europe/Madrid"],
    ["barcelona", "Europe/Madrid"],
    ["valencia", "Europe/Madrid"],
    ["seville", "Europe/Madrid"],
    ["sevilla", "Europe/Madrid"],
    ["malaga", "Europe/Madrid"],
    ["bilbao", "Europe/Madrid"],
    ["amsterdam", "Europe/Amsterdam"],
    ["rotterdam", "Europe/Amsterdam"],
    ["utrecht", "Europe/Amsterdam"],
    ["brussels", "Europe/Brussels"],
    ["bruxelles", "Europe/Brussels"],
    ["antwerp", "Europe/Brussels"],
    ["zurich", "Europe/Zurich"],
    ["geneva", "Europe/Zurich"],
    ["basel", "Europe/Zurich"],
    ["bern", "Europe/Zurich"],
    ["warsaw", "Europe/Warsaw"],
    ["varsovia", "Europe/Warsaw"],
    ["krakow", "Europe/Warsaw"],
    ["gdansk", "Europe/Warsaw"],
    ["wroclaw", "Europe/Warsaw"],
    ["bratislava", "Europe/Bratislava"],
    ["zagreb", "Europe/Zagreb"],
    ["split", "Europe/Zagreb"],
    ["ljubljana", "Europe/Ljubljana"],
    ["belgrade", "Europe/Belgrade"],
    ["beograd", "Europe/Belgrade"],
    ["stockholm", "Europe/Stockholm"],
    ["oslo", "Europe/Oslo"],
    ["copenhagen", "Europe/Copenhagen"],
    ["luxembourg", "Europe/Luxembourg"],
    // Western Europe (WET/WEST / GMT/BST)
    ["london", "Europe/London"],
    ["londra", "Europe/London"],
    ["manchester", "Europe/London"],
    ["edinburgh", "Europe/London"],
    ["birmingham", "Europe/London"],
    ["dublin", "Europe/Dublin"],
    ["lisbon", "Europe/Lisbon"],
    ["lisboa", "Europe/Lisbon"],
    ["lisabona", "Europe/Lisbon"],
    ["porto", "Europe/Lisbon"],
];

/**
 * Resolves the canonical IANA timezone for a space or service based on its city
 * (with geographic coordinate fallback for European regions).
 */
export function resolveSpaceTimeZone(space?: SpaceTimeZoneLike | null): string {
    if (space?.timeZone && space.timeZone.includes("/")) {
        return space.timeZone;
    }

    const norm = normalizeCityKey(space?.city);
    if (norm) {
        for (const [needle, tz] of CITY_TIMEZONE_ENTRIES) {
            if (norm === needle || norm.includes(needle)) {
                return tz;
            }
        }
    }

    // Coordinate fallback for Europe if city wasn't matched by name
    const lat = typeof space?.latitude === "number" ? space.latitude : null;
    const lng = typeof space?.longitude === "number" ? space.longitude : null;
    if (lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)) {
        // Romania / Bulgaria / Greece / Eastern EU (approx 20°E–30°E)
        if (lat >= 34 && lat <= 50 && lng >= 20 && lng <= 30.5) {
            return "Europe/Bucharest";
        }
        // UK / Ireland / Portugal (approx -11°W–1.8°E)
        if (lat >= 36 && lat <= 61 && lng >= -11 && lng <= 1.8) {
            return lat < 42.5 ? "Europe/Lisbon" : "Europe/London";
        }
        // Central Europe (approx 1.8°E–20°E)
        if (lat >= 36 && lat <= 60 && lng > 1.8 && lng < 20) {
            return "Europe/Berlin";
        }
    }

    return "Europe/Bucharest";
}

/**
 * Returns the space's IANA timezone ONLY for listings on or after SPACE_TIMEZONE_CUTOFF.
 * Returns null for legacy listings so their behavior remains unchanged.
 */
export function getSpaceTimeZoneIfEnabled(space?: SpaceTimeZoneLike | null): string | null {
    if (!space || !usesSpaceTimezoneRule(space.createdAt)) {
        return null;
    }
    return resolveSpaceTimeZone(space);
}

/**
 * Extracts wall-clock date/time parts of a UTC Date in the target IANA timeZone.
 */
export function getZonedParts(date: Date, timeZone: string): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
} {
    const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    let hour = get("hour");
    if (hour === 24) hour = 0;
    return {
        year: get("year"),
        month: get("month"),
        day: get("day"),
        hour,
        minute: get("minute"),
        second: get("second"),
    };
}

/**
 * Converts a wall-clock date & time in a specific IANA timezone (e.g. "2026-12-22", "08:00",
 * "Europe/Bucharest") into the exact UTC Date instant (handles winter & summer DST accurately).
 */
export function wallClockToUtcDate(
    dateStr: string,
    timeStr: string,
    timeZone: string,
    seconds: number = 0,
    ms: number = 0
): Date {
    const datePart = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const [year, month, day] = datePart.split("-").map(Number);
    const [hour = 0, minute = 0] = (timeStr || "00:00").split(":").map(Number);

    const targetAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, seconds, ms);
    let guessMs = targetAsUtcMs;

    // 2 iterations converge cleanly even across DST transitions
    for (let i = 0; i < 2; i += 1) {
        const zoned = getZonedParts(new Date(guessMs), timeZone);
        const zonedAsUtcMs = Date.UTC(
            zoned.year,
            zoned.month - 1,
            zoned.day,
            zoned.hour,
            zoned.minute,
            zoned.second,
            ms
        );
        const diffMs = targetAsUtcMs - zonedAsUtcMs;
        if (diffMs === 0) break;
        guessMs += diffMs;
    }

    return new Date(guessMs);
}

/**
 * Converts an HTML `<input type="datetime-local">` value ("YYYY-MM-DDTHH:mm")
 * interpreted in the space's IANA timezone into a true UTC Date.
 */
export function localDateTimeInputToUtcDate(dateTimeLocalStr: string, timeZone: string): Date {
    const trimmed = String(dateTimeLocalStr || "").trim();
    const [datePart, rawTime = "00:00"] = trimmed.split("T");
    const timePart = rawTime.slice(0, 5);
    return wallClockToUtcDate(datePart, timePart, timeZone);
}

/**
 * Formats a UTC Date into an HTML `<input type="datetime-local">` value ("YYYY-MM-DDTHH:mm")
 * in the space's IANA timezone (or browser local time if timeZone is null/legacy).
 */
export function utcDateToLocalDateTimeInput(
    dateInput: Date | string | null | undefined,
    timeZone?: string | null
): string {
    if (!dateInput) return "";
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return "";

    if (timeZone) {
        const p = getZonedParts(d, timeZone);
        return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}T${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
    }

    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function formatBookingDateForSpace(
    dateInput: Date | string,
    space?: SpaceTimeZoneLike | null,
    locale?: string
): string {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return "";
    const tz = getSpaceTimeZoneIfEnabled(space);
    return d.toLocaleDateString(locale, tz ? { timeZone: tz } : undefined);
}

export function formatBookingTimeForSpace(
    dateInput: Date | string,
    space?: SpaceTimeZoneLike | null,
    locale?: string
): string {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return "";
    const tz = getSpaceTimeZoneIfEnabled(space);
    return d.toLocaleTimeString(locale || [], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        ...(tz ? { timeZone: tz } : {}),
    });
}

export function formatBookingDateTimeForSpace(
    dateInput: Date | string,
    space?: SpaceTimeZoneLike | null,
    locale?: string
): string {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return "";
    const tz = getSpaceTimeZoneIfEnabled(space);
    return d.toLocaleString(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        ...(tz ? { timeZone: tz } : {}),
    });
}
