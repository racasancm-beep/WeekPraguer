import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { unsubscribeNewsletter } from "@/lib/newsletter";

const unsubSchema = z.object({
    token: z.string().trim().min(10, "Invalid unsubscribe token").max(256),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = unsubSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid token" },
                { status: 400 }
            );
        }

        const result = await unsubscribeNewsletter({
            unsubscribeToken: parsed.data.token,
        });

        if (!result.ok) {
            return NextResponse.json(
                { error: "Subscription record not found." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            email: result.email,
            language: result.language,
        });
    } catch (err: any) {
        console.error("[NEWSLETTER UNSUBSCRIBE ERROR]:", err);
        return NextResponse.json(
            { error: "Failed to unsubscribe" },
            { status: 500 }
        );
    }
}
