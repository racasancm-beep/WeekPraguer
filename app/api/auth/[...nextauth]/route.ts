import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest } from "next/server";

const nextAuthHandler = NextAuth(authOptions);

// H1-01 fix: Never mutate global process.env.NEXTAUTH_URL from untrusted request headers.
export async function GET(req: NextRequest, ctx: any) {
    return nextAuthHandler(req as any, ctx);
}

export async function POST(req: NextRequest, ctx: any) {
    return nextAuthHandler(req as any, ctx);
}
