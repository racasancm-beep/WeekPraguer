import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { confirmNewsletterSubscription, extractClientIp } from "@/lib/newsletter";

const confirmSchema = z.object({
    token: z.string().trim().min(10, "Invalid confirmation token").max(256),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = confirmSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid token" },
                { status: 400 }
            );
        }

        const result = await confirmNewsletterSubscription({
            rawToken: parsed.data.token,
            ipAddress: extractClientIp(req),
            originFallback: req.nextUrl.origin,
        });

        if (!result.ok) {
            return NextResponse.json(
                { error: "Confirmation link is invalid or expired." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            alreadyActive: Boolean(result.alreadyActive),
            subscriber: result.subscriber,
        });
    } catch (err: any) {
        console.error("[NEWSLETTER CONFIRM ERROR]:", err);
        return NextResponse.json(
            { error: "Failed to confirm subscription" },
            { status: 500 }
        );
    }
}
