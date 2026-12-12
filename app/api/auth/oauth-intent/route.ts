import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractReferralCode } from "@/lib/referral-utils";
import {
    OAUTH_INTENT_COOKIE_NAME,
    signOAuthIntentPayload,
} from "@/lib/oauth-helpers";

const intentSchema = z.object({
    role: z.enum(["RENTER", "OWNER", "SERVICE_OWNER"], {
        error: "Invalid user role",
    }),
    referralCode: z.string().trim().max(128).optional(),
});

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const parsed = intentSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || "Invalid OAuth intent" },
                { status: 400 }
            );
        }

        const cleanRefCode = parsed.data.referralCode
            ? extractReferralCode(parsed.data.referralCode)
            : undefined;

        const signedToken = signOAuthIntentPayload({
            role: parsed.data.role,
            referralCode: cleanRefCode || undefined,
        });

        const forwardedProto = req.headers.get("x-forwarded-proto");
        const isHttps =
            forwardedProto === "https" ||
            req.nextUrl.protocol === "https:" ||
            process.env.NODE_ENV === "production";

        const res = NextResponse.json({ ok: true });
        res.cookies.set(OAUTH_INTENT_COOKIE_NAME, signedToken, {
            httpOnly: true,
            path: "/",
            maxAge: 600,
            secure: isHttps,
            sameSite: isHttps ? "none" : "lax",
        });

        return res;
    } catch (error) {
        console.error("[OAUTH INTENT ERROR]:", error);
        return NextResponse.json(
            { error: "Failed to store OAuth registration intent" },
            { status: 500 }
        );
    }
}
