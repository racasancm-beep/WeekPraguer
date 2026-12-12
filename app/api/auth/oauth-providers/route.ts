import { NextResponse } from "next/server";
import { getConfiguredOAuthProviders } from "@/lib/oauth-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
    return NextResponse.json(getConfiguredOAuthProviders());
}
