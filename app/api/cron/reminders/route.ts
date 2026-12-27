import { NextRequest, NextResponse } from "next/server";
import { checkAndSendBookingReminders } from "@/lib/chat-reminders";
import { getStorageMonitorReport } from "@/lib/storage-monitor";

export const dynamic = "force-dynamic";

function isAuthorizedCronRequest(req: NextRequest): boolean {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = req.headers.get("authorization") || "";
    const vercelCronHeader = req.headers.get("x-vercel-cron");

    // Vercel Cron invokes with x-vercel-cron header (and optional Authorization: Bearer CRON_SECRET)
    if (cronSecret) {
        return authHeader === `Bearer ${cronSecret}` || vercelCronHeader === "1";
    }
    return vercelCronHeader === "1" || process.env.NODE_ENV !== "production";
}

export async function GET(req: NextRequest) {
    if (!isAuthorizedCronRequest(req)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const [result, storageReport] = await Promise.all([
        checkAndSendBookingReminders(),
        getStorageMonitorReport({ triggerAlertIfNeeded: true }).catch((err) => {
            console.error("[CRON] Storage monitor check failed:", err);
            return null;
        }),
    ]);
    return NextResponse.json({
        ok: true,
        ...result,
        storageAlertTriggered: storageReport?.alertTriggeredNow ?? false,
        storageActiveAlerts: storageReport?.activeAlertsCount ?? 0,
    });
}

export async function POST(req: NextRequest) {
    return GET(req);
}
