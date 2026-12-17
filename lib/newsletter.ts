import crypto from "crypto";
import { ensureNewsletterD1Schema, queryD1 } from "@/lib/cloudflare-d1";
import { sendEmail } from "@/lib/email-service";
import { escapeHtml, sanitizeEmailSubject, sanitizeEmailUrl } from "@/lib/email-sanitize";
import { hashToken } from "@/lib/auth-server-utils";
import { prisma } from "@/lib/prisma";
import {
    NEWSLETTER_EMAIL_COPY,
    NewsletterLang,
    normalizeNewsletterLang,
} from "@/lib/newsletter-i18n";
import { getSpacePath } from "@/lib/seo";

export const NEWSLETTER_CONSENT_VERSION = "Privacy Policy v1.2";
export const NEWSLETTER_SOURCE_FOOTER = "Website Footer";

export interface NewsletterSubscriberRow {
    id: string;
    email: string;
    first_name: string | null;
    city: string | null;
    interests: string | null;
    interested_space_type: string | null;
    budget: string | null;
    usage_type: string | null;
    language: string;
    signup_date: string;
    confirmation_date: string | null;
    unsubscribe_date: string | null;
    ip_signup: string | null;
    ip_confirmation: string | null;
    consent_version: string;
    consent_record: string | null;
    source: string;
    status: "pending" | "active" | "unsubscribed" | "deleted";
    confirm_token_hash: string | null;
    unsubscribe_token: string;
    created_at: string;
    updated_at: string;
}

export function extractClientIp(req: Request): string {
    const forwardedFor = req.headers.get("x-forwarded-for");
    if (forwardedFor) {
        const first = forwardedFor.split(",")[0]?.trim();
        if (first) return first;
    }
    const realIp = req.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    const cfConnectingIp = req.headers.get("cf-connecting-ip")?.trim();
    if (cfConnectingIp) return cfConnectingIp;
    return "unknown";
}

function getBaseUrl(originFallback?: string): string {
    return (
        process.env.NEXTAUTH_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        originFallback ||
        "https://www.mygenieurope.com"
    )
        .trim()
        .replace(/\/$/, "");
}

function renderNewsletterEmailFooter(params: {
    lang: NewsletterLang;
    baseUrl: string;
    unsubscribeToken: string;
}): { html: string; text: string } {
    const copy = NEWSLETTER_EMAIL_COPY[params.lang];
    const unsubUrl = sanitizeEmailUrl(
        `${params.baseUrl}/newsletter/unsubscribe?token=${encodeURIComponent(params.unsubscribeToken)}`
    );
    const privacyUrl = sanitizeEmailUrl(`${params.baseUrl}/privacy`);
    const contactUrl = sanitizeEmailUrl(`${params.baseUrl}/?contact=1`);

    const html = `
        <div style="background: #f1f5f9; padding: 18px 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; text-align: center;">
            <p style="margin: 0 0 10px; line-height: 1.5;">${escapeHtml(copy.footerReason)}</p>
            <p style="margin: 0;">
                <a href="${escapeHtml(unsubUrl)}" style="color: #0F4C5C; text-decoration: underline; font-weight: 700;">${escapeHtml(copy.footerUnsubscribe)}</a>
                &nbsp;•&nbsp;
                <a href="${escapeHtml(privacyUrl)}" style="color: #0F4C5C; text-decoration: underline;">${escapeHtml(copy.footerPrivacy)}</a>
                &nbsp;•&nbsp;
                <a href="${escapeHtml(contactUrl)}" style="color: #0F4C5C; text-decoration: underline;">${escapeHtml(copy.footerContact)}</a>
            </p>
        </div>
    `;

    const text = `\n---\n${copy.footerReason}\n${copy.footerUnsubscribe}: ${unsubUrl}\n${copy.footerPrivacy}: ${privacyUrl}\n${copy.footerContact}: ${contactUrl}`;

    return { html, text };
}

export async function subscribeNewsletter(params: {
    email: string;
    ipAddress: string;
    language?: string | null;
    originFallback?: string;
    source?: string;
}): Promise<{ status: "pending_sent" | "already_active" }> {
    await ensureNewsletterD1Schema();

    const normalizedEmail = params.email.trim().toLowerCase();
    const lang = normalizeNewsletterLang(params.language);
    const nowIso = new Date().toISOString();
    const rawConfirmToken = crypto.randomBytes(32).toString("hex");
    const confirmTokenHash = hashToken(rawConfirmToken);

    const existingRows = await queryD1<NewsletterSubscriberRow>(
        `SELECT * FROM newsletter_subscribers WHERE email = ? LIMIT 1`,
        [normalizedEmail]
    );
    const existing = existingRows[0];

    if (existing && existing.status === "active") {
        return { status: "already_active" };
    }

    const unsubscribeToken =
        existing?.unsubscribe_token || crypto.randomBytes(24).toString("hex");
    const subscriberId = existing?.id || crypto.randomUUID();

    const signupAudit = JSON.stringify({
        event: "SIGNUP_REQUESTED",
        at: nowIso,
        ip: params.ipAddress,
        consentVersion: NEWSLETTER_CONSENT_VERSION,
        marketingConsent: true,
        privacyPolicyAcknowledged: true,
        source: params.source || NEWSLETTER_SOURCE_FOOTER,
        language: lang,
    });

    if (existing) {
        await queryD1(
            `UPDATE newsletter_subscribers
             SET language = ?,
                 signup_date = ?,
                 ip_signup = ?,
                 consent_version = ?,
                 consent_record = ?,
                 source = ?,
                 status = 'pending',
                 confirm_token_hash = ?,
                 unsubscribe_date = NULL,
                 updated_at = ?
             WHERE id = ?`,
            [
                lang,
                nowIso,
                params.ipAddress,
                NEWSLETTER_CONSENT_VERSION,
                signupAudit,
                params.source || NEWSLETTER_SOURCE_FOOTER,
                confirmTokenHash,
                nowIso,
                subscriberId,
            ]
        );
    } else {
        await queryD1(
            `INSERT INTO newsletter_subscribers (
                id, email, language, signup_date, ip_signup,
                consent_version, consent_record, source, status,
                confirm_token_hash, unsubscribe_token, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
            [
                subscriberId,
                normalizedEmail,
                lang,
                nowIso,
                params.ipAddress,
                NEWSLETTER_CONSENT_VERSION,
                signupAudit,
                params.source || NEWSLETTER_SOURCE_FOOTER,
                confirmTokenHash,
                unsubscribeToken,
                nowIso,
                nowIso,
            ]
        );
    }

    const baseUrl = getBaseUrl(params.originFallback);
    const confirmUrl = sanitizeEmailUrl(
        `${baseUrl}/newsletter/confirm?token=${encodeURIComponent(rawConfirmToken)}&lang=${encodeURIComponent(lang)}`
    );
    const copy = NEWSLETTER_EMAIL_COPY[lang];
    const footer = renderNewsletterEmailFooter({
        lang,
        baseUrl,
        unsubscribeToken,
    });

    const html = `
        <div style="background-color: #f8fafc; padding: 28px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-top: 4px solid #0F4C5C; border-radius: 18px; overflow: hidden;">
                <div style="padding: 28px;">
                    <p style="margin: 0 0 12px; font-size: 15px; font-weight: 700; color: #0f172a;">${escapeHtml(copy.confirmGreeting)}</p>
                    <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #334155;">${escapeHtml(copy.confirmBody)}</p>
                    <div style="margin: 24px 0;">
                        <a href="${escapeHtml(confirmUrl)}" style="display: inline-block; background-color: #0F4C5C; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 14px; padding: 13px 24px; border-radius: 12px;">
                            ${escapeHtml(copy.confirmCta)}
                        </a>
                    </div>
                    <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #64748b;">${escapeHtml(copy.confirmIgnore)}</p>
                </div>
                ${footer.html}
            </div>
        </div>
    `;

    const text = `${copy.confirmGreeting}\n\n${copy.confirmBody}\n\n${copy.confirmCta}: ${confirmUrl}\n\n${copy.confirmIgnore}${footer.text}`;

    const sendRes = await sendEmail({
        to: normalizedEmail,
        subject: sanitizeEmailSubject(copy.confirmSubject),
        category: "NEWSLETTER_CONFIRM",
        html,
        text,
    });

    if (!sendRes.success) {
        throw new Error(sendRes.error || "Failed to send confirmation email");
    }

    return { status: "pending_sent" };
}

async function fetchPopularListingsForEmail(): Promise<
    Array<{ id: string; slug: string | null; name: string; city: string; hourlyRate: number; isService: boolean }>
> {
    try {
        const spaces = await prisma.space.findMany({
            where: { active: true },
            orderBy: [{ bookings: { _count: "desc" } }, { createdAt: "desc" }],
            take: 3,
            select: {
                id: true,
                slug: true,
                name: true,
                city: true,
                hourlyRate: true,
                isService: true,
            },
        });
        return spaces;
    } catch {
        return [];
    }
}

export async function confirmNewsletterSubscription(params: {
    rawToken: string;
    ipAddress: string;
    originFallback?: string;
}): Promise<{
    ok: boolean;
    alreadyActive?: boolean;
    subscriber?: {
        email: string;
        language: NewsletterLang;
        unsubscribeToken: string;
        firstName: string | null;
        city: string | null;
        interests: string[];
        budget: string | null;
        usageType: string | null;
    };
}> {
    await ensureNewsletterD1Schema();

    const tokenHash = hashToken(params.rawToken.trim());
    const rows = await queryD1<NewsletterSubscriberRow>(
        `SELECT * FROM newsletter_subscribers WHERE confirm_token_hash = ? LIMIT 1`,
        [tokenHash]
    );
    const sub = rows[0];
    if (!sub) {
        return { ok: false };
    }

    const lang = normalizeNewsletterLang(sub.language);
    const parsedInterests = sub.interests ? sub.interests.split(",").map((s) => s.trim()).filter(Boolean) : [];

    if (sub.status === "active") {
        return {
            ok: true,
            alreadyActive: true,
            subscriber: {
                email: sub.email,
                language: lang,
                unsubscribeToken: sub.unsubscribe_token,
                firstName: sub.first_name,
                city: sub.city,
                interests: parsedInterests,
                budget: sub.budget,
                usageType: sub.usage_type,
            },
        };
    }

    const nowIso = new Date().toISOString();
    let auditTrail: any[] = [];
    try {
        const prev = sub.consent_record ? JSON.parse(sub.consent_record) : null;
        auditTrail = Array.isArray(prev) ? prev : prev ? [prev] : [];
    } catch {
        auditTrail = [];
    }
    auditTrail.push({
        event: "DOUBLE_OPT_IN_CONFIRMED",
        at: nowIso,
        ip: params.ipAddress,
        consentVersion: sub.consent_version,
    });

    await queryD1(
        `UPDATE newsletter_subscribers
         SET status = 'active',
             confirmation_date = ?,
             ip_confirmation = ?,
             consent_record = ?,
             updated_at = ?
         WHERE id = ?`,
        [nowIso, params.ipAddress, JSON.stringify(auditTrail), nowIso, sub.id]
    );

    const baseUrl = getBaseUrl(params.originFallback);
    const copy = NEWSLETTER_EMAIL_COPY[lang];
    const prefsUrl = sanitizeEmailUrl(
        `${baseUrl}/newsletter/preferences?token=${encodeURIComponent(sub.unsubscribe_token)}&lang=${encodeURIComponent(lang)}`
    );
    const popularSpaces = await fetchPopularListingsForEmail();
    const footer = renderNewsletterEmailFooter({
        lang,
        baseUrl,
        unsubscribeToken: sub.unsubscribe_token,
    });

    const listingsHtml =
        popularSpaces.length > 0
            ? `<div style="margin: 22px 0;">
                <p style="margin: 0 0 10px; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #0F4C5C;">${escapeHtml(copy.welcomePopularTitle)}</p>
                ${popularSpaces
                    .map((sp) => {
                        const spaceUrl = sanitizeEmailUrl(`${baseUrl}${getSpacePath(sp)}`);
                        return `
                            <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; background: #f8fafc;">
                                <a href="${escapeHtml(spaceUrl)}" style="font-size: 14px; font-weight: 800; color: #0F4C5C; text-decoration: none;">${escapeHtml(sp.name)}</a>
                                <div style="font-size: 12px; color: #475569; margin-top: 2px;">${escapeHtml(sp.city)} • ${Math.round(Number(sp.hourlyRate || 0))} RON/h</div>
                            </div>
                        `;
                    })
                    .join("")}
               </div>`
            : "";

    const html = `
        <div style="background-color: #f8fafc; padding: 28px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-top: 4px solid #0F4C5C; border-radius: 18px; overflow: hidden;">
                <div style="padding: 28px;">
                    <h1 style="margin: 0 0 12px; font-size: 22px; font-weight: 800; color: #0F4C5C;">${escapeHtml(copy.welcomeHeading)}</h1>
                    <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #334155;">${escapeHtml(copy.welcomeIntro)}</p>
                    <div style="background: #f0fdfa; border: 1px solid #ccfbf1; border-radius: 12px; padding: 14px 16px; margin-bottom: 20px;">
                        <p style="margin: 0 0 8px; font-size: 13px; font-weight: 800; color: #0f766e;">${escapeHtml(copy.welcomeBenefitsTitle)}</p>
                        <ul style="margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.6; color: #1e293b;">
                            <li>${escapeHtml(copy.welcomeBenefit1)}</li>
                            <li>${escapeHtml(copy.welcomeBenefit2)}</li>
                            <li>${escapeHtml(copy.welcomeBenefit3)}</li>
                        </ul>
                    </div>
                    ${listingsHtml}
                    <div style="margin: 22px 0 8px;">
                        <a href="${escapeHtml(prefsUrl)}" style="display: inline-block; background-color: #0F4C5C; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 14px; padding: 13px 24px; border-radius: 12px;">
                            ${escapeHtml(copy.welcomePrefsCta)}
                        </a>
                    </div>
                </div>
                ${footer.html}
            </div>
        </div>
    `;

    const text = `${copy.welcomeHeading}\n\n${copy.welcomeIntro}\n\n${copy.welcomeBenefitsTitle}\n- ${copy.welcomeBenefit1}\n- ${copy.welcomeBenefit2}\n- ${copy.welcomeBenefit3}\n\n${copy.welcomePrefsCta}: ${prefsUrl}${footer.text}`;

    await sendEmail({
        to: sub.email,
        subject: sanitizeEmailSubject(copy.welcomeSubject),
        category: "NEWSLETTER_WELCOME",
        html,
        text,
    });

    return {
        ok: true,
        alreadyActive: false,
        subscriber: {
            email: sub.email,
            language: lang,
            unsubscribeToken: sub.unsubscribe_token,
            firstName: sub.first_name,
            city: sub.city,
            interests: parsedInterests,
            budget: sub.budget,
            usageType: sub.usage_type,
        },
    };
}

export async function updateNewsletterPreferences(params: {
    unsubscribeToken: string;
    firstName?: string | null;
    interests: string[];
    city?: string | null;
    budget?: string | null;
    usageType?: string | null;
}): Promise<boolean> {
    await ensureNewsletterD1Schema();

    const rows = await queryD1<NewsletterSubscriberRow>(
        `SELECT id FROM newsletter_subscribers WHERE unsubscribe_token = ? AND status != 'deleted' LIMIT 1`,
        [params.unsubscribeToken.trim()]
    );
    if (!rows[0]) return false;

    const cleanInterests = params.interests
        .map((i) => i.trim())
        .filter(Boolean)
        .slice(0, 10)
        .join(", ");
    const cleanCity = params.city?.trim() || null;
    const cleanFirstName = params.firstName?.trim() || null;
    const cleanBudget = params.budget?.trim() || null;
    const cleanUsageType = params.usageType?.trim() || null;
    const nowIso = new Date().toISOString();

    await queryD1(
        `UPDATE newsletter_subscribers
         SET first_name = ?,
             city = ?,
             interests = ?,
             interested_space_type = ?,
             budget = ?,
             usage_type = ?,
             updated_at = ?
         WHERE id = ?`,
        [
            cleanFirstName,
            cleanCity,
            cleanInterests || null,
            cleanInterests || null,
            cleanBudget,
            cleanUsageType,
            nowIso,
            rows[0].id,
        ]
    );

    return true;
}

export async function getNewsletterPreferencesByToken(unsubscribeToken: string) {
    await ensureNewsletterD1Schema();
    const rows = await queryD1<NewsletterSubscriberRow>(
        `SELECT email, first_name, city, interests, budget, usage_type, language, status
         FROM newsletter_subscribers
         WHERE unsubscribe_token = ? AND status != 'deleted'
         LIMIT 1`,
        [unsubscribeToken.trim()]
    );
    const sub = rows[0];
    if (!sub) return null;
    return {
        email: sub.email,
        firstName: sub.first_name,
        city: sub.city,
        interests: sub.interests ? sub.interests.split(",").map((s) => s.trim()).filter(Boolean) : [],
        budget: sub.budget,
        usageType: sub.usage_type,
        language: normalizeNewsletterLang(sub.language),
        status: sub.status,
    };
}

export async function unsubscribeNewsletter(params: {
    unsubscribeToken: string;
}): Promise<{ ok: boolean; language: NewsletterLang; email?: string }> {
    await ensureNewsletterD1Schema();
    const rows = await queryD1<NewsletterSubscriberRow>(
        `SELECT id, email, language, consent_record FROM newsletter_subscribers WHERE unsubscribe_token = ? LIMIT 1`,
        [params.unsubscribeToken.trim()]
    );
    const sub = rows[0];
    if (!sub) {
        return { ok: false, language: "ro" };
    }

    const nowIso = new Date().toISOString();
    let auditTrail: any[] = [];
    try {
        const prev = sub.consent_record ? JSON.parse(sub.consent_record) : null;
        auditTrail = Array.isArray(prev) ? prev : prev ? [prev] : [];
    } catch {
        auditTrail = [];
    }
    auditTrail.push({
        event: "UNSUBSCRIBED",
        at: nowIso,
    });

    await queryD1(
        `UPDATE newsletter_subscribers
         SET status = 'unsubscribed',
             unsubscribe_date = ?,
             consent_record = ?,
             updated_at = ?
         WHERE id = ?`,
        [nowIso, JSON.stringify(auditTrail), nowIso, sub.id]
    );

    return {
        ok: true,
        language: normalizeNewsletterLang(sub.language),
        email: sub.email,
    };
}
