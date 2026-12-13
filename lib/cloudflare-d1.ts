/**
 * Cloudflare D1 REST API client for MyGenie Newsletter storage.
 * Uses server-side credentials:
 * - CLOUDFLARE_ACCOUNT_ID (falls back to R2_ACCOUNT_ID)
 * - CLOUDFLARE_API_TOKEN (D1:Edit permission)
 * - CLOUDFLARE_D1_DATABASE_ID
 */

const D1_FETCH_TIMEOUT_MS = 8000;

let schemaInitializedForDb: string | null = null;

export interface D1Config {
    accountId: string;
    apiToken: string;
    databaseId: string;
}

export function getCloudflareD1Config(): D1Config | null {
    const accountId =
        process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
        process.env.R2_ACCOUNT_ID?.trim();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
    const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim();

    if (!accountId || !apiToken || !databaseId) {
        return null;
    }

    return { accountId, apiToken, databaseId };
}

export function isCloudflareD1Configured(): boolean {
    return getCloudflareD1Config() !== null;
}

export async function queryD1<T = Record<string, unknown>>(
    sql: string,
    params: Array<string | number | null> = []
): Promise<T[]> {
    const cfg = getCloudflareD1Config();
    if (!cfg) {
        throw new Error(
            "Cloudflare D1 is not configured (missing CLOUDFLARE_API_TOKEN or CLOUDFLARE_D1_DATABASE_ID)."
        );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), D1_FETCH_TIMEOUT_MS);

    try {
        const res = await fetch(
            `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/d1/database/${encodeURIComponent(cfg.databaseId)}/query`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${cfg.apiToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ sql, params }),
                signal: controller.signal,
            }
        );

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
            const errMsg =
                data?.errors?.[0]?.message ||
                `Cloudflare D1 query failed (${res.status})`;
            throw new Error(errMsg);
        }

        const firstResult = Array.isArray(data.result) ? data.result[0] : data.result;
        return (firstResult?.results || []) as T[];
    } finally {
        clearTimeout(timer);
    }
}

export const NEWSLETTER_D1_SCHEMA_STATEMENTS = [
    `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        first_name TEXT,
        city TEXT,
        interests TEXT,
        interested_space_type TEXT,
        budget TEXT,
        usage_type TEXT,
        language TEXT NOT NULL DEFAULT 'ro',
        signup_date TEXT NOT NULL,
        confirmation_date TEXT,
        unsubscribe_date TEXT,
        ip_signup TEXT,
        ip_confirmation TEXT,
        consent_version TEXT NOT NULL DEFAULT 'Privacy Policy v1.2',
        consent_record TEXT,
        source TEXT NOT NULL DEFAULT 'Website Footer',
        status TEXT NOT NULL DEFAULT 'pending',
        confirm_token_hash TEXT,
        unsubscribe_token TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_newsletter_status ON newsletter_subscribers(status)`,
    `CREATE INDEX IF NOT EXISTS idx_newsletter_confirm_hash ON newsletter_subscribers(confirm_token_hash)`,
];

export async function ensureNewsletterD1Schema(): Promise<void> {
    const cfg = getCloudflareD1Config();
    if (!cfg) {
        throw new Error(
            "Cloudflare D1 is not configured (missing CLOUDFLARE_API_TOKEN or CLOUDFLARE_D1_DATABASE_ID)."
        );
    }

    if (schemaInitializedForDb === cfg.databaseId) {
        return;
    }

    for (const stmt of NEWSLETTER_D1_SCHEMA_STATEMENTS) {
        await queryD1(stmt);
    }

    schemaInitializedForDb = cfg.databaseId;
}
