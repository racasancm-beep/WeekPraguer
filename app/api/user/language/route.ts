import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const langSchema = z.object({
    language: z.enum(["ro", "en", "hu", "de"]),
});

export async function PATCH(req: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        const userId = (session?.user as any)?.id as string | undefined;
        if (!userId) {
            return NextResponse.json({ ok: true, anonymous: true });
        }

        const body = await req.json().catch(() => ({}));
        const parsed = langSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json({ error: "Invalid language" }, { status: 400 });
        }

        await prisma.user.update({
            where: { id: userId },
            data: { preferredLanguage: parsed.data.language },
        });

        return NextResponse.json({ ok: true, language: parsed.data.language });
    } catch (err) {
        console.error("[USER LANGUAGE PATCH ERROR]:", err);
        return NextResponse.json({ error: "Failed to update language" }, { status: 500 });
    }
}
