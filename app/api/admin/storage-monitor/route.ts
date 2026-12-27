import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
    getStorageMonitorReport,
    sendTestStorageAlertEmail,
} from "@/lib/storage-monitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdminSession() {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== "ADMIN") {
        return null;
    }
    return session;
}

export async function GET() {
    const session = await requireAdminSession();
    if (!session) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    try {
        const report = await getStorageMonitorReport({ triggerAlertIfNeeded: true });
        return NextResponse.json(report);
    } catch (error: any) {
        console.error("[GET /api/admin/storage-monitor] error:", error);
        return NextResponse.json(
            { message: error?.message || "Failed to load storage metrics" },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    const session = await requireAdminSession();
    if (!session) {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await req.json().catch(() => ({}));
        if (body?.action === "test-alert") {
            const result = await sendTestStorageAlertEmail();
            if (!result.success) {
                return NextResponse.json(
                    {
                        success: false,
                        message: result.error || "Failed to send test email",
                        report: result.report,
                    },
                    { status: 500 }
                );
            }
            return NextResponse.json({
                success: true,
                message: "Test alert email sent successfully.",
                report: result.report,
            });
        }

        const report = await getStorageMonitorReport({ triggerAlertIfNeeded: true });
        return NextResponse.json({ success: true, report });
    } catch (error: any) {
        console.error("[POST /api/admin/storage-monitor] error:", error);
        return NextResponse.json(
            { message: error?.message || "Storage monitor action failed" },
            { status: 500 }
        );
    }
}
