import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
    getNewsletterPreferencesByToken,
    updateNewsletterPreferences,
} from "@/lib/newsletter";

const preferencesSchema = z.object({
    token: z.string().trim().min(10).max(256),
    firstName: z.string().trim().max(100).optional().nullable(),
    interests: z.array(z.string().trim().max(60)).max(10).default([]),
    city: z.string().trim().max(80).optional().nullable(),
    budget: z.string().trim().max(60).optional().nullable(),
    usageType: z.string().trim().max(40).optional().nullable(),
});

export async function GET(req: NextRequest) {
    const token = req.nextUrl.searchParams.get("token")?.trim();
    if (!token) {
        return NextResponse.json({ error: "Missing token" }, { status: 400 });
    }

    try {
        const subscriber = await getNewsletterPreferencesByToken(token);
        if (!subscriber) {
            return NextResponse.json({ error: "Subscriber not found" }, { status: 404 });
        }
        return NextResponse.json({ subscriber });
    } catch (err: any) {
        console.error("[NEWSLETTER PREFS GET ERROR]:", err);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = preferencesSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid preferences" },
                { status: 400 }
            );
        }

        const updated = await updateNewsletterPreferences({
            unsubscribeToken: parsed.data.token,
            firstName: parsed.data.firstName,
            interests: parsed.data.interests,
            city: parsed.data.city,
            budget: parsed.data.budget,
            usageType: parsed.data.usageType,
        });

        if (!updated) {
            return NextResponse.json({ error: "Subscriber not found" }, { status: 404 });
        }

        return NextResponse.json({ success: true });
    } catch (err: any) {
        console.error("[NEWSLETTER PREFS POST ERROR]:", err);
        return NextResponse.json({ error: "Failed to save preferences" }, { status: 500 });
    }
}
