import { prisma } from "@/lib/prisma";

export interface SafeSpacePhoto {
    id: string;
    spaceId: string;
    url: string;
    createdAt: Date;
}

const PROXY_PHOTO_RE = /^\/api\/photos\/([a-zA-Z0-9_-]+)$/;

export function getSafePhotoUrl(id: string, url: string): string {
    if (!url) return url;
    if (url.startsWith("data:")) {
        return `/api/photos/${id}`;
    }
    return url;
}

export function extractProxyPhotoId(url: string): string | null {
    const match = url.trim().match(PROXY_PHOTO_RE);
    return match ? match[1] : null;
}

/**
 * Fetches space photos from PostgreSQL without pulling multi-megabyte Base64
 * data URIs over the wire; legacy inline `data:` URLs are rewritten in SQL to
 * `/api/photos/<id>` so SSR HTML, RSC payloads, and JSON stay under a few KB.
 */
export async function fetchSafePhotosBySpaceIds(
    spaceIds: string[],
    options?: { firstOnly?: boolean }
): Promise<Map<string, SafeSpacePhoto[]>> {
    const result = new Map<string, SafeSpacePhoto[]>();
    const uniqueIds = Array.from(new Set(spaceIds.filter(Boolean)));
    if (uniqueIds.length === 0) return result;

    const rows = options?.firstOnly
        ? await prisma.$queryRaw<SafeSpacePhoto[]>`
              SELECT DISTINCT ON ("spaceId")
                  id,
                  "spaceId",
                  CASE WHEN url LIKE 'data:%' THEN '/api/photos/' || id ELSE url END AS url,
                  "createdAt"
              FROM "hours"."space_photos"
              WHERE "spaceId" = ANY(${uniqueIds}::text[])
              ORDER BY "spaceId", "createdAt" ASC
          `
        : await prisma.$queryRaw<SafeSpacePhoto[]>`
              SELECT
                  id,
                  "spaceId",
                  CASE WHEN url LIKE 'data:%' THEN '/api/photos/' || id ELSE url END AS url,
                  "createdAt"
              FROM "hours"."space_photos"
              WHERE "spaceId" = ANY(${uniqueIds}::text[])
              ORDER BY "createdAt" ASC
          `;

    for (const row of rows) {
        const list = result.get(row.spaceId);
        if (list) {
            list.push(row);
        } else {
            result.set(row.spaceId, [row]);
        }
    }

    return result;
}
