import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface VerifiedSessionUser {
    id: string;
    role: UserRole;
    email: string;
    name: string | null;
}

/**
 * Independent server-side session & DB user verification (never trusts middleware alone).
 * Returns null if unauthenticated, deleted, or missing in the database.
 */
export async function getVerifiedServerSession(): Promise<VerifiedSessionUser | null> {
    const session = await getServerSession(authOptions);
    const sessionUserId = (session?.user as any)?.id as string | undefined;
    if (!sessionUserId) {
        return null;
    }

    const dbUser = await prisma.user.findUnique({
        where: { id: sessionUserId },
        select: { id: true, role: true, email: true, name: true },
    });

    if (!dbUser) {
        return null;
    }

    return dbUser;
}

/**
 * Server Component guard for layouts/pages. Enforces authentication and optional role list
 * directly on the server even if middleware was bypassed.
 */
export async function requirePageSession(options?: {
    allowedRoles?: UserRole[];
    loginRedirect?: string;
    forbiddenRedirect?: string;
}): Promise<VerifiedSessionUser> {
    const user = await getVerifiedServerSession();
    if (!user) {
        redirect(options?.loginRedirect || "/login");
    }

    if (options?.allowedRoles && !options.allowedRoles.includes(user.role)) {
        redirect(options?.forbiddenRedirect || "/dashboard");
    }

    return user;
}

/**
 * API route guard returning either the verified DB user or a JSON 401/403 response.
 */
export async function requireApiSession(
    allowedRoles?: UserRole[]
): Promise<{ user: VerifiedSessionUser } | { error: NextResponse }> {
    const user = await getVerifiedServerSession();
    if (!user) {
        return {
            error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return {
            error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
        };
    }

    return { user };
}
