import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    COOKIE_POLICY_VERSION,
    CONSENT_COOKIE_NAME,
    ConsentStatus,
    normalizeCategories,
    parseConsentCookieValue,
} from "@/lib/cookie-consent";

export const dynamic = "force-dynamic";

function extractIpAddress(req: NextRequest): string {
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) {
        const first = forwarded.split(",")[0]?.trim();
        if (first) return first;
    }
    const realIp = req.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    return "unknown";
}

async function resolveSessionUserId(): Promise<string | null> {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) return null;
        const sessionId = (session.user as any)?.id;
        if (sessionId) return String(sessionId);
        if (session.user.email) {
            const u = await prisma.user.findUnique({
                where: { email: session.user.email },
                select: { id: true },
            });
            return u?.id || null;
        }
        return null;
    } catch {
        return null;
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const rawStatus = body?.consentStatus;
        const consentStatus: ConsentStatus =
            rawStatus === "ACCEPTED_ALL" || rawStatus === "REJECTED_NON_ESSENTIAL" || rawStatus === "CUSTOM"
                ? rawStatus
                : "CUSTOM";

        const categories =
            consentStatus === "ACCEPTED_ALL"
                ? { necessary: true as const, functional: true, analytics: true, marketing: true, referral: true }
                : consentStatus === "REJECTED_NON_ESSENTIAL"
                ? { necessary: true as const, functional: false, analytics: false, marketing: false, referral: false }
                : normalizeCategories(body?.categories);

        const consentVersion =
            typeof body?.consentVersion === "string" && body.consentVersion.trim()
                ? body.consentVersion.trim()
                : COOKIE_POLICY_VERSION;

        const visitorId =
            typeof body?.visitorId === "string" && body.visitorId.trim()
                ? body.visitorId.trim().slice(0, 128)
                : null;

        const ipAddress = extractIpAddress(req);
        const userAgent = (req.headers.get("user-agent") || "unknown").slice(0, 512);
        const userId = await resolveSessionUserId();

        const log = await (prisma as any).cookieConsentLog.create({
            data: {
                visitorId,
                userId,
                consentStatus,
                necessary: true,
                functional: categories.functional,
                analytics: categories.analytics,
                marketing: categories.marketing,
                referral: categories.referral,
                consentVersion,
                ipAddress,
                userAgent,
            },
        });

        const storedPayload = {
            version: consentVersion,
            visitorId: visitorId || log.id,
            consentStatus,
            categories,
            updatedAt: log.createdAt.toISOString(),
        };

        const response = NextResponse.json({
            ok: true,
            id: log.id,
            consentVersion: log.consentVersion,
            timestamp: log.createdAt,
            consentStatus: log.consentStatus,
            categories,
            userId: log.userId,
            visitorId: storedPayload.visitorId,
        });

        const isHttps =
            req.nextUrl.protocol === "https:" ||
            req.headers.get("x-forwarded-proto") === "https";

        response.cookies.set(CONSENT_COOKIE_NAME, JSON.stringify(storedPayload), {
            httpOnly: false,
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 365,
            secure: isHttps,
        });

        return response;
    } catch (error) {
        console.error("Failed to record cookie consent log:", error);
        return NextResponse.json(
            { error: "Failed to record cookie consent" },
            { status: 500 }
        );
    }
}

export async function GET(req: NextRequest) {
    try {
        const userId = await resolveSessionUserId();
        const { searchParams } = new URL(req.url);
        const queryVisitorId = searchParams.get("visitorId")?.trim() || null;
        const cookieVal = req.cookies.get(CONSENT_COOKIE_NAME)?.value;
        const parsedCookie = parseConsentCookieValue(cookieVal);
        const visitorId = queryVisitorId || parsedCookie?.visitorId || null;

        let latestRecord = null;
        if (userId || visitorId) {
            const orConditions: any[] = [];
            if (userId) orConditions.push({ userId });
            if (visitorId) orConditions.push({ visitorId });

            latestRecord = await (prisma as any).cookieConsentLog.findFirst({
                where: { OR: orConditions },
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    visitorId: true,
                    userId: true,
                    consentStatus: true,
                    necessary: true,
                    functional: true,
                    analytics: true,
                    marketing: true,
                    referral: true,
                    consentVersion: true,
                    createdAt: true,
                },
            });
        }

        return NextResponse.json({
            currentPolicyVersion: COOKIE_POLICY_VERSION,
            latestRecord,
        });
    } catch (error) {
        console.error("Failed to fetch cookie consent record:", error);
        return NextResponse.json(
            { error: "Failed to fetch cookie consent record" },
            { status: 500 }
        );
    }
}
