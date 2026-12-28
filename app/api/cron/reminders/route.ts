import { NextRequest, NextResponse } from "next/server";
import { checkAndSendBookingReminders } from "@/lib/chat-reminders";
import { getStorageMonitorReport } from "@/lib/storage-monitor";

export const dynamic = "force-dynamic";

/**
 * Triggered every 15 minutes by our Cloudflare Worker Cron Trigger
 * (Vercel Cron has been completely removed).
 */
function isAuthorizedSchedulerRequest(req: NextRequest): boolean {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = req.headers.get("authorization") || "";

    if (cronSecret) {
        return authHeader === `Bearer ${cronSecret}`;
    }
    return process.env.NODE_ENV !== "production";
}

export async function GET(req: NextRequest) {
    if (!isAuthorizedSchedulerRequest(req)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const [result, storageReport] = await Promise.all([
        checkAndSendBookingReminders(),
        getStorageMonitorReport({ triggerAlertIfNeeded: true }).catch((err) => {
            console.error("[SCHEDULER] Storage monitor check failed:", err);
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
