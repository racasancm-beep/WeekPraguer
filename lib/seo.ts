export const PRIMARY_DOMAIN = "https://www.mygenieurope.com";

/**
 * Converts a city or listing name into a clean ASCII lowercase URL segment.
 */
export function slugifySegment(input: string, fallback: string = "space"): string {
    const normalized = String(input || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[șş]/gi, "s")
        .replace(/[țţ]/gi, "t")
        .replace(/ă/gi, "a")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    return normalized || fallback;
}

/**
 * Builds the SEO-friendly "<city>/<name>-<id>" slug stored for new spaces/services.
 */
export function buildSpaceSlug(city: string, name: string, id: string): string {
    const cityPart = slugifySegment(city, "romania");
    const namePart = slugifySegment(name, "space").slice(0, 60).replace(/-+$/g, "") || "space";
    return `${cityPart}/${namePart}-${id}`;
}

/**
 * Returns the canonical relative path for a space or service:
 * - New spaces with a stored slug -> /spaces/<city>/<name>-<id>
 * - Legacy spaces without a slug -> /spaces/<id> (unchanged)
 */
export function getSpacePath(space: { id: string; slug?: string | null }): string {
    if (space.slug && space.slug.trim()) {
        return `/spaces/${space.slug.replace(/^\/+/, "")}`;
    }
    return `/spaces/${space.id}`;
}

/**
 * Returns the canonical absolute URL strictly on the primary domain https://www.mygenieurope.com.
 */
export function getSpaceCanonicalUrl(space: { id: string; slug?: string | null }): string {
    return `${PRIMARY_DOMAIN}${getSpacePath(space)}`;
}

/**
 * Extracts the trailing space ID from "<name>-<id>".
 */
export function extractSpaceIdFromSlugSegment(slugSegment: string): string | null {
    const clean = String(slugSegment || "").trim();
    if (!clean) return null;
    const lastDash = clean.lastIndexOf("-");
    if (lastDash < 0 || lastDash === clean.length - 1) return null;
    return clean.slice(lastDash + 1);
}
