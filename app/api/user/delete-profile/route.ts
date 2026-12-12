import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { resolveAuthenticatedUser } from "@/lib/auth-helpers";
import {
    SELF_DELETE_REASONS,
    archiveAndDeleteUserProfile,
} from "@/lib/profile-archive";

const VALID_REASON_CODES = SELF_DELETE_REASONS.map((r) => r.code) as [
    (typeof SELF_DELETE_REASONS)[number]["code"],
    ...(typeof SELF_DELETE_REASONS)[number]["code"][],
];

const deleteProfileSchema = z.object({
    confirmed: z.literal(true, {
        error: "Confirmation is required before deleting your profile",
    }),
    reasonCode: z.enum(VALID_REASON_CODES, {
        error: "Please select one of the 5 deletion reasons",
    }),
});

export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = (session.user as any)?.role;
    if (role === "ADMIN") {
        return NextResponse.json(
            { error: "Admin accounts cannot self-delete from the user sidebar" },
            { status: 403 }
        );
    }

    try {
        const body = await req.json();
        const parsed = deleteProfileSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: parsed.error.issues[0]?.message || "Invalid deletion request",
                    code: "VALIDATION_ERROR",
                },
                { status: 400 }
            );
        }

        const resolvedUser = await resolveAuthenticatedUser(session);
        const userId = resolvedUser?.id || (session.user as any)?.id;
        if (!userId) {
            return NextResponse.json({ error: "Profile not found" }, { status: 404 });
        }

        const matchedReason = SELF_DELETE_REASONS.find(
            (r) => r.code === parsed.data.reasonCode
        );

        await archiveAndDeleteUserProfile({
            userId,
            deletedBy: "SELF",
            deletionReason: matchedReason?.labelRo || parsed.data.reasonCode,
        });

        return NextResponse.json({
            success: true,
            message: "Profile deleted and archived cleanly",
        });
    } catch (error: any) {
        console.error("[SELF DELETE PROFILE ERROR]:", error);
        return NextResponse.json(
            { error: error?.message || "Failed to delete profile" },
            { status: 500 }
        );
    }
}
