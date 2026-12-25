import { NextRequest, NextResponse } from "next/server";
import { checkAndSendBookingReminders } from "@/lib/chat-reminders";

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
    const result = await checkAndSendBookingReminders();
    return NextResponse.json({ ok: true, ...result });
}

export async function POST(req: NextRequest) {
    return GET(req);
}
