import { PRIMARY_DOMAIN } from "@/lib/seo";

/**
 * Public IndexNow verification key (not a secret — IndexNow protocol requires
 * publishing this exact key at https://www.mygenieurope.com/mygenie-indexnow-key.txt).
 */
export const INDEXNOW_PUBLIC_KEY = "mygenieurope2026indexnowpublickey01";
export const INDEXNOW_KEY_LOCATION = `${PRIMARY_DOMAIN}/mygenie-indexnow-key.txt`;

/**
 * Notifies IndexNow (Bing / ChatGPT Search / Perplexity / Yandex) about newly created
 * or updated URLs so AI search engines re-crawl them within minutes instead of weeks.
 */
export async function notifyIndexNowUrls(urls: string[]): Promise<void> {
    if (process.env.NODE_ENV !== "production") return;
    const cleanUrls = Array.from(
        new Set(
            urls
                .map((u) => u.trim())
                .filter((u) => u.startsWith(PRIMARY_DOMAIN))
        )
    );
    if (cleanUrls.length === 0) return;

    const host = new URL(PRIMARY_DOMAIN).host;
    try {
        await fetch("https://api.indexnow.org/indexnow", {
            method: "POST",
            headers: { "Content-Type": "application/json; charset=utf-8" },
            body: JSON.stringify({
                host,
                key: INDEXNOW_PUBLIC_KEY,
                keyLocation: INDEXNOW_KEY_LOCATION,
                urlList: cleanUrls,
            }),
            signal: AbortSignal.timeout(4500),
        });
    } catch (err) {
        console.warn("[INDEXNOW PING SKIPPED]:", err instanceof Error ? err.message : err);
    }
}
