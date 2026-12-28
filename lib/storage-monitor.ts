import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { prisma } from "@/lib/prisma";
import { isCloudflareD1Configured, queryD1 } from "@/lib/cloudflare-d1";
import { sendEmail } from "@/lib/email-service";

export const STORAGE_ALERT_EMAIL = "weekpraguer@gmail.com";
export const STORAGE_ALERT_THRESHOLD_PERCENT = 90;
const ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24h anti-spam cooldown

export type StoragePoolId =
    | "cloudflare_r2"
    | "cloudflare_d1"
    | "neon_postgres"
    | "db_inline_media";

export interface StoragePoolMetric {
    id: StoragePoolId;
    name: string;
    shortName: string;
    provider: "Cloudflare R2" | "Cloudflare D1" | "Neon PostgreSQL" | "PostgreSQL Inline";
    configured: boolean;
    error?: string | null;
    usedBytes: number;
    limitBytes: number;
    percent: number;
    itemCount: number;
    itemUnit: "files" | "rows" | "tables" | "images";
    bytesLast30d: number;
    estimatedDaysTo90: number | null; // 0 = already >=90%, null = stable / no growth
    status: "ok" | "warning" | "critical" | "unconfigured";
    dataStoredRo: string;
    dataStoredEn: string;
    dataStoredHu: string;
    dataStoredDe: string;
}

export interface StorageMonitorReport {
    checkedAt: string;
    thresholdPercent: number;
    alertRecipient: string;
    activeAlertsCount: number;
    overallStatus: "ok" | "warning" | "critical";
    pools: StoragePoolMetric[];
    lastAlertSentAt: string | null;
    alertTriggeredNow: boolean;
    alertEmailError?: string | null;
}

export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    const value = bytes / Math.pow(1024, i);
    return `${value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} ${units[i]}`;
}

function computePoolStatus(
    configured: boolean,
    percent: number
): "ok" | "warning" | "critical" | "unconfigured" {
    if (!configured) return "unconfigured";
    if (percent >= STORAGE_ALERT_THRESHOLD_PERCENT) return "critical";
    if (percent >= 70) return "warning";
    return "ok";
}

function computeEstimatedDaysTo90(
    usedBytes: number,
    limitBytes: number,
    bytesLast30d: number
): number | null {
    if (limitBytes <= 0) return null;
    const thresholdBytes = limitBytes * (STORAGE_ALERT_THRESHOLD_PERCENT / 100);
    if (usedBytes >= thresholdBytes) return 0;
    if (!Number.isFinite(bytesLast30d) || bytesLast30d <= 0) return null;
    const dailyRate = bytesLast30d / 30;
    if (dailyRate <= 0) return null;
    const days = Math.ceil((thresholdBytes - usedBytes) / dailyRate);
    return Number.isFinite(days) ? Math.max(1, days) : null;
}

async function measureCloudflareR2(): Promise<StoragePoolMetric> {
    const limitGb = Math.max(1, Number(process.env.R2_STORAGE_LIMIT_GB || 10));
    const limitBytes = limitGb * 1024 * 1024 * 1024;

    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    const bucketName = process.env.R2_BUCKET_NAME?.trim();

    const baseMeta = {
        id: "cloudflare_r2" as const,
        name: "Cloudflare R2 — Stocare Media (Obiecte)",
        shortName: "Cloudflare R2 (Media)",
        provider: "Cloudflare R2" as const,
        limitBytes,
        itemUnit: "files" as const,
        dataStoredRo:
            "Fotografii optimizate (WebP/JPG/PNG) ale spațiilor și serviciilor listate pe platformă.",
        dataStoredEn:
            "Optimized photos (WebP/JPG/PNG) of spaces and services listed on the platform.",
        dataStoredHu:
            "A platformon listázott helyszínek és szolgáltatások optimalizált fotói (WebP/JPG/PNG).",
        dataStoredDe:
            "Optimierte Fotos (WebP/JPG/PNG) der auf der Plattform gelisteten Räume und Services.",
    };

    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
        return {
            ...baseMeta,
            configured: false,
            error: "R2 credentials not configured",
            usedBytes: 0,
            percent: 0,
            itemCount: 0,
            bytesLast30d: 0,
            estimatedDaysTo90: null,
            status: "unconfigured",
        };
    }

    try {
        const client = new S3Client({
            region: "auto",
            endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
            credentials: { accessKeyId, secretAccessKey },
        });

        const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
        let usedBytes = 0;
        let itemCount = 0;
        let bytesLast30d = 0;
        let continuationToken: string | undefined;
        let pages = 0;

        do {
            const resp = await client.send(
                new ListObjectsV2Command({
                    Bucket: bucketName,
                    MaxKeys: 1000,
                    ContinuationToken: continuationToken,
                })
            );
            for (const obj of resp.Contents || []) {
                const sz = Number(obj.Size || 0);
                usedBytes += sz;
                itemCount += 1;
                if (obj.LastModified && obj.LastModified.getTime() >= thirtyDaysAgo) {
                    bytesLast30d += sz;
                }
            }
            continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
            pages += 1;
        } while (continuationToken && pages < 25);

        const percent = Math.min(100, Math.round((usedBytes / limitBytes) * 1000) / 10);
        return {
            ...baseMeta,
            configured: true,
            error: null,
            usedBytes,
            percent,
            itemCount,
            bytesLast30d,
            estimatedDaysTo90: computeEstimatedDaysTo90(usedBytes, limitBytes, bytesLast30d),
            status: computePoolStatus(true, percent),
        };
    } catch (err: any) {
        console.error("[STORAGE MONITOR] R2 check failed:", err);
        return {
            ...baseMeta,
            configured: true,
            error: err?.message || "Failed to query Cloudflare R2",
            usedBytes: 0,
            percent: 0,
            itemCount: 0,
            bytesLast30d: 0,
            estimatedDaysTo90: null,
            status: "ok",
        };
    }
}

async function measureCloudflareD1(): Promise<StoragePoolMetric> {
    const limitMb = Math.max(10, Number(process.env.D1_STORAGE_LIMIT_MB || 500));
    const limitBytes = limitMb * 1024 * 1024;

    const baseMeta = {
        id: "cloudflare_d1" as const,
        name: "Cloudflare D1 — Bază de Date SQLite (Edge)",
        shortName: "Cloudflare D1 (Newsletter)",
        provider: "Cloudflare D1" as const,
        limitBytes,
        itemUnit: "rows" as const,
        dataStoredRo:
            "Abonați newsletter, preferințe de comunicare, confirmări double opt-in și audit GDPR.",
        dataStoredEn:
            "Newsletter subscribers, communication preferences, double opt-in confirmations, and GDPR consent audit.",
        dataStoredHu:
            "Hírlevél-feliratkozók, kommunikációs beállítások, kettős megerősítések és GDPR-napló.",
        dataStoredDe:
            "Newsletter-Abonnenten, Kommunikationspräferenzen, Double-Opt-In-Bestätigungen und DSGVO-Audit.",
    };

    if (!isCloudflareD1Configured()) {
        return {
            ...baseMeta,
            configured: false,
            error: "Cloudflare D1 credentials not configured",
            usedBytes: 0,
            percent: 0,
            itemCount: 0,
            bytesLast30d: 0,
            estimatedDaysTo90: null,
            status: "unconfigured",
        };
    }

    try {
        const [pageCountRows, pageSizeRows] = await Promise.all([
            queryD1<{ page_count?: number }>("PRAGMA page_count;"),
            queryD1<{ page_size?: number }>("PRAGMA page_size;"),
        ]);

        const pageCount = Number(pageCountRows?.[0]?.page_count || 0);
        const pageSize = Number(pageSizeRows?.[0]?.page_size || 4096);
        const usedBytes = pageCount * pageSize;

        let itemCount = 0;
        let rowsLast30d = 0;
        try {
            const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
            const countRows = await queryD1<{ total?: number; recent?: number }>(
                `SELECT COUNT(*) AS total, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS recent FROM newsletter_subscribers`,
                [cutoffIso]
            );
            itemCount = Number(countRows?.[0]?.total || 0);
            rowsLast30d = Number(countRows?.[0]?.recent || 0);
        } catch {
            // Table may not be initialized yet
        }

        // Estimate 30-day growth in bytes proportionally from recent rows (~1.5 KB/row fallback)
        const avgBytesPerRow = itemCount > 0 ? Math.max(512, usedBytes / itemCount) : 1536;
        const bytesLast30d = Math.round(rowsLast30d * avgBytesPerRow);
        const percent = Math.min(100, Math.round((usedBytes / limitBytes) * 1000) / 10);

        return {
            ...baseMeta,
            configured: true,
            error: null,
            usedBytes,
            percent,
            itemCount,
            bytesLast30d,
            estimatedDaysTo90: computeEstimatedDaysTo90(usedBytes, limitBytes, bytesLast30d),
            status: computePoolStatus(true, percent),
        };
    } catch (err: any) {
        console.error("[STORAGE MONITOR] D1 check failed:", err);
        return {
            ...baseMeta,
            configured: true,
            error: err?.message || "Failed to query Cloudflare D1",
            usedBytes: 0,
            percent: 0,
            itemCount: 0,
            bytesLast30d: 0,
            estimatedDaysTo90: null,
            status: "ok",
        };
    }
}

async function measureNeonPostgresAndInlineMedia(): Promise<{
    neonPool: StoragePoolMetric;
    inlineMediaPool: StoragePoolMetric;
}> {
    const limitMb = Math.max(50, Number(process.env.NEON_STORAGE_LIMIT_MB || 512));
    const limitBytes = limitMb * 1024 * 1024;

    const neonMeta = {
        id: "neon_postgres" as const,
        name: "Neon PostgreSQL — Baza de Date Principală",
        shortName: "Neon PostgreSQL (DB)",
        provider: "Neon PostgreSQL" as const,
        limitBytes,
        itemUnit: "tables" as const,
        dataStoredRo:
            "Profiluri utilizatori, spații și servicii, rezervări, plăți, mesaje chat, recenzii, trafic site (PageViews) și profiluri arhivate.",
        dataStoredEn:
            "User profiles, spaces & services, bookings, payments, chat messages, reviews, site traffic (PageViews), and archived profiles.",
        dataStoredHu:
            "Felhasználói profilok, helyszínek és szolgáltatások, foglalások, fizetések, chat üzenetek, értékelések, oldalforgalom és archivált profilok.",
        dataStoredDe:
            "Nutzerprofile, Räume & Services, Buchungen, Zahlungen, Chat-Nachrichten, Bewertungen, Seitenaufrufe und archivierte Profile.",
    };

    const inlineMeta = {
        id: "db_inline_media" as const,
        name: "Media Inline în Baza de Date (Fallback DB)",
        shortName: "Media Inline DB",
        provider: "PostgreSQL Inline" as const,
        limitBytes,
        itemUnit: "images" as const,
        dataStoredRo:
            "Fotografii salvate direct ca text Base64 în tabela SpacePhoto (fallback când R2 nu era activ) — ocupă din cota Neon PostgreSQL.",
        dataStoredEn:
            "Photos stored directly as Base64 text in SpacePhoto (fallback when R2 was inactive) — consumes Neon PostgreSQL quota.",
        dataStoredHu:
            "Közvetlenül Base64 szövegként mentett fotók a SpacePhoto táblában (R2 tartalék) — a Neon PostgreSQL kvótát fogyasztja.",
        dataStoredDe:
            "Direkt als Base64-Text in SpacePhoto gespeicherte Fotos (R2-Fallback) — verbraucht Neon-PostgreSQL-Speicher.",
    };

    try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

        const [dbSizeRows, tableCountRows, inlineStatsRows, recentCounts] = await Promise.all([
            prisma.$queryRaw<Array<{ size_bytes: bigint | number }>>`
                SELECT pg_database_size(current_database())::bigint AS size_bytes
            `,
            prisma.$queryRaw<Array<{ table_count: bigint | number }>>`
                SELECT COUNT(*)::bigint AS table_count
                FROM information_schema.tables
                WHERE table_schema = current_schema()
            `,
            prisma.$queryRaw<
                Array<{
                    total_bytes: bigint | number | null;
                    total_count: bigint | number | null;
                    recent_bytes: bigint | number | null;
                }>
            >`
                SELECT
                    COALESCE(SUM(octet_length(url)), 0)::bigint AS total_bytes,
                    COUNT(*)::bigint AS total_count,
                    COALESCE(SUM(CASE WHEN "createdAt" >= ${thirtyDaysAgo} THEN octet_length(url) ELSE 0 END), 0)::bigint AS recent_bytes
                FROM space_photos
                WHERE url LIKE 'data:%'
            `.catch(() => [{ total_bytes: 0, total_count: 0, recent_bytes: 0 }]),
            Promise.all([
                prisma.pageView.count({ where: { createdAt: { gte: thirtyDaysAgo } } }).catch(() => 0),
                prisma.booking.count({ where: { createdAt: { gte: thirtyDaysAgo } } }).catch(() => 0),
                prisma.user.count({ where: { createdAt: { gte: thirtyDaysAgo } } }).catch(() => 0),
                prisma.space.count({ where: { createdAt: { gte: thirtyDaysAgo } } }).catch(() => 0),
                (prisma as any).chatMessage
                    ? (prisma as any).chatMessage
                          .count({ where: { createdAt: { gte: thirtyDaysAgo } } })
                          .catch(() => 0)
                    : Promise.resolve(0),
            ]),
        ]);

        const neonUsedBytes = Number(dbSizeRows?.[0]?.size_bytes || 0);
        const tableCount = Number(tableCountRows?.[0]?.table_count || 0);

        const inlineUsedBytes = Number(inlineStatsRows?.[0]?.total_bytes || 0);
        const inlineCount = Number(inlineStatsRows?.[0]?.total_count || 0);
        const inlineRecentBytes = Number(inlineStatsRows?.[0]?.recent_bytes || 0);

        const [pv30, bk30, usr30, sp30, msg30] = recentCounts;
        // Conservative real-world row+index footprint estimate for 30-day relational growth + inline media growth
        const relationalBytes30d =
            pv30 * 650 + bk30 * 2400 + usr30 * 2200 + sp30 * 6500 + msg30 * 1100;
        const neonBytesLast30d = relationalBytes30d + inlineRecentBytes;

        const neonPercent = Math.min(100, Math.round((neonUsedBytes / limitBytes) * 1000) / 10);
        const inlinePercent = Math.min(100, Math.round((inlineUsedBytes / limitBytes) * 1000) / 10);

        return {
            neonPool: {
                ...neonMeta,
                configured: true,
                error: null,
                usedBytes: neonUsedBytes,
                percent: neonPercent,
                itemCount: tableCount,
                bytesLast30d: neonBytesLast30d,
                estimatedDaysTo90: computeEstimatedDaysTo90(
                    neonUsedBytes,
                    limitBytes,
                    neonBytesLast30d
                ),
                status: computePoolStatus(true, neonPercent),
            },
            inlineMediaPool: {
                ...inlineMeta,
                configured: true,
                error: null,
                usedBytes: inlineUsedBytes,
                percent: inlinePercent,
                itemCount: inlineCount,
                bytesLast30d: inlineRecentBytes,
                estimatedDaysTo90: computeEstimatedDaysTo90(
                    inlineUsedBytes,
                    limitBytes,
                    inlineRecentBytes
                ),
                status: computePoolStatus(true, inlinePercent),
            },
        };
    } catch (err: any) {
        console.error("[STORAGE MONITOR] Neon DB check failed:", err);
        return {
            neonPool: {
                ...neonMeta,
                configured: true,
                error: err?.message || "Failed to query Neon PostgreSQL",
                usedBytes: 0,
                percent: 0,
                itemCount: 0,
                bytesLast30d: 0,
                estimatedDaysTo90: null,
                status: "ok",
            },
            inlineMediaPool: {
                ...inlineMeta,
                configured: true,
                error: err?.message || "Failed to query SpacePhoto inline media",
                usedBytes: 0,
                percent: 0,
                itemCount: 0,
                bytesLast30d: 0,
                estimatedDaysTo90: null,
                status: "ok",
            },
        };
    }
}

function buildStorageAlertEmailHtml(
    pools: StoragePoolMetric[],
    criticalPools: StoragePoolMetric[],
    isTest: boolean
): string {
    const rowsHtml = pools
        .map((p) => {
            const badgeColor =
                p.percent >= STORAGE_ALERT_THRESHOLD_PERCENT
                    ? "#DC2626"
                    : p.percent >= 70
                    ? "#D97706"
                    : "#059669";
            return `
            <tr>
                <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#111827;">${p.name}<br/><span style="font-weight:400;font-size:12px;color:#64748B;">${p.dataStoredRo}</span></td>
                <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;color:#334155;white-space:nowrap;">${formatBytes(p.usedBytes)} / ${formatBytes(p.limitBytes)}</td>
                <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:800;color:${badgeColor};white-space:nowrap;">${p.percent.toFixed(1)}%</td>
            </tr>`;
        })
        .join("");

    const headline = isTest
        ? "TEST Alertă Memorie & Stocare MyGenie (Prag 90%)"
        : `ALERTĂ CRITICĂ: ${criticalPools.map((p) => p.shortName).join(", ")} a atins ≥ ${STORAGE_ALERT_THRESHOLD_PERCENT}% din capacitate!`;

    const intro = isTest
        ? `Acesta este un mesaj de test trimis din Panoul Admin MyGenie pentru a confirma că alertele automate de memorie (prag ${STORAGE_ALERT_THRESHOLD_PERCENT}%) ajung corect la adresa ${STORAGE_ALERT_EMAIL}.`
        : `Una sau mai multe baze de date / servicii de stocare MyGenie au depășit pragul de alertă de ${STORAGE_ALERT_THRESHOLD_PERCENT}% și se apropie de limita de 100%. Vă recomandăm verificarea sau extinderea planului.`;

    return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:680px;margin:0 auto;padding:24px;background:#F8FAFC;color:#111827;">
        <div style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:24px;">
            <div style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;text-transform:uppercase;background:${isTest ? "#FEF3C7" : "#FEE2E2"};color:${isTest ? "#92400E" : "#B91C1C"};">
                ${isTest ? "Test Sistem Alerte" : "Alertă Capacitate ≥ 90%"}
            </div>
            <h2 style="margin:12px 0 8px;font-size:20px;color:#111827;">${headline}</h2>
            <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#475569;">${intro}</p>
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
                <thead>
                    <tr style="background:#F1F5F9;text-align:left;">
                        <th style="padding:10px 12px;color:#475569;">Serviciu &amp; Date Stocate</th>
                        <th style="padding:10px 12px;color:#475569;">Utilizat / Limită</th>
                        <th style="padding:10px 12px;color:#475569;">Ocupare</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>
            <p style="margin:18px 0 0;font-size:12px;color:#64748B;">
                Verificat automat de sistemul MyGenie Admin Monitor • Destinatar configurat: <strong>${STORAGE_ALERT_EMAIL}</strong>
            </p>
        </div>
    </div>`;
}

export async function getStorageMonitorReport(options?: {
    triggerAlertIfNeeded?: boolean;
}): Promise<StorageMonitorReport> {
    const triggerAlertIfNeeded = options?.triggerAlertIfNeeded ?? true;

    const [r2Pool, d1Pool, pgPools, lastAlertLog] = await Promise.all([
        measureCloudflareR2(),
        measureCloudflareD1(),
        measureNeonPostgresAndInlineMedia(),
        (prisma as any).emailLog
            ?.findFirst({
                where: {
                    category: "STORAGE_LIMIT_ALERT",
                    recipient: STORAGE_ALERT_EMAIL,
                    status: "SENT",
                },
                orderBy: { createdAt: "desc" },
                select: { createdAt: true },
            })
            .catch(() => null),
    ]);

    const pools: StoragePoolMetric[] = [
        r2Pool,
        d1Pool,
        pgPools.neonPool,
        pgPools.inlineMediaPool,
    ];

    const criticalPools = pools.filter(
        (p) => p.configured && p.percent >= STORAGE_ALERT_THRESHOLD_PERCENT
    );
    const warningPools = pools.filter(
        (p) => p.configured && p.percent >= 70 && p.percent < STORAGE_ALERT_THRESHOLD_PERCENT
    );

    const overallStatus: "ok" | "warning" | "critical" =
        criticalPools.length > 0 ? "critical" : warningPools.length > 0 ? "warning" : "ok";

    let lastAlertSentAt: string | null = lastAlertLog?.createdAt
        ? new Date(lastAlertLog.createdAt).toISOString()
        : null;
    let alertTriggeredNow = false;
    let alertEmailError: string | null = null;

    if (triggerAlertIfNeeded && criticalPools.length > 0) {
        const lastSentTime = lastAlertSentAt ? new Date(lastAlertSentAt).getTime() : 0;
        const cooldownExpired = Date.now() - lastSentTime >= ALERT_COOLDOWN_MS;

        if (cooldownExpired) {
            const subject = `[MyGenie ALERTĂ ≥90%] Memorie critică: ${criticalPools
                .map((p) => `${p.shortName} (${p.percent.toFixed(1)}%)`)
                .join(", ")}`;
            const html = buildStorageAlertEmailHtml(pools, criticalPools, false);
            const sent = await sendEmail({
                to: STORAGE_ALERT_EMAIL,
                subject,
                html,
                category: "STORAGE_LIMIT_ALERT",
            });
            if (sent.success) {
                alertTriggeredNow = true;
                lastAlertSentAt = new Date().toISOString();
            } else {
                alertEmailError = sent.error || "Email dispatch failed";
            }
        }
    }

    return {
        checkedAt: new Date().toISOString(),
        thresholdPercent: STORAGE_ALERT_THRESHOLD_PERCENT,
        alertRecipient: STORAGE_ALERT_EMAIL,
        activeAlertsCount: criticalPools.length,
        overallStatus,
        pools,
        lastAlertSentAt,
        alertTriggeredNow,
        alertEmailError,
    };
}

export async function sendTestStorageAlertEmail(): Promise<{
    success: boolean;
    error?: string;
    report: StorageMonitorReport;
}> {
    const report = await getStorageMonitorReport({ triggerAlertIfNeeded: false });
    const subject = `[MyGenie TEST] Monitorizare Memorie Cloudflare & DB (Prag alertă ${STORAGE_ALERT_THRESHOLD_PERCENT}%)`;
    const html = buildStorageAlertEmailHtml(report.pools, [], true);
    const res = await sendEmail({
        to: STORAGE_ALERT_EMAIL,
        subject,
        html,
        category: "STORAGE_LIMIT_ALERT_TEST",
    });
    return {
        success: res.success,
        error: res.error,
        report,
    };
}
