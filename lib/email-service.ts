/**
 * Email Notification Service for Weekend Space Booker (MyGenie)
 * Supports Resend REST API and Cloudflare Email Sending REST API,
 * and persists dispatch telemetry into email_logs for monthly quota tracking.
 */

import { prisma } from "@/lib/prisma";
import { sanitizeEmailSubject } from "@/lib/email-sanitize";

export type EmailProvider = "resend" | "cloudflare" | "none";

interface SendEmailParams {
    to: string;
    subject: string;
    html: string;
    text?: string;
    category?: string;
}

const EMAIL_FETCH_TIMEOUT_MS = 8000;

function getCloudflareCredentials(): { apiToken: string; accountId: string } | null {
    const apiToken = process.env.CLOUDFLARE_EMAIL_API_TOKEN?.trim();
    const accountId =
        process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
        process.env.R2_ACCOUNT_ID?.trim();
    if (apiToken && accountId) {
        return { apiToken, accountId };
    }
    return null;
}

export function getEmailProvider(): EmailProvider {
    if (process.env.RESEND_API_KEY?.trim()) {
        return "resend";
    }
    if (getCloudflareCredentials()) {
        return "cloudflare";
    }
    return "none";
}

export function isEmailServiceConfigured(): boolean {
    return getEmailProvider() !== "none";
}

function parseFromHeader(raw: string): { address: string; name?: string } {
    const trimmed = raw.trim();
    const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
    if (match) {
        const name = match[1].replace(/^["']|["']$/g, "").trim();
        const address = match[2].trim();
        return name ? { address, name } : { address };
    }
    return { address: trimmed };
}

async function fetchWithTimeout(
    url: string,
    init: RequestInit,
    timeoutMs: number = EMAIL_FETCH_TIMEOUT_MS
): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, {
            ...init,
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timer);
    }
}

async function recordEmailLog(params: {
    provider: EmailProvider;
    category: string;
    recipient: string;
    subject: string;
    status: "SENT" | "FAILED" | "NOT_CONFIGURED";
    messageId?: string;
    error?: string;
}): Promise<void> {
    try {
        await (prisma as any).emailLog.create({
            data: {
                provider: params.provider,
                category: params.category || "GENERAL",
                recipient: params.recipient.slice(0, 255),
                subject: params.subject.slice(0, 255),
                status: params.status,
                messageId: params.messageId ? params.messageId.slice(0, 255) : null,
                error: params.error ? params.error.slice(0, 500) : null,
            },
        });
    } catch (logErr) {
        console.error("[EMAIL LOG ERROR] Failed to record email log:", logErr);
    }
}

export async function sendEmail({
    to,
    subject,
    html,
    text,
    category = "GENERAL",
}: SendEmailParams): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
    notConfigured?: boolean;
}> {
    const recipient = String(to || "").replace(/[\r\n\0]+/g, "").trim();
    const safeSubject = sanitizeEmailSubject(subject);
    const provider = getEmailProvider();

    try {
        if (!recipient || /[\r\n]/.test(to)) {
            await recordEmailLog({
                provider,
                category,
                recipient: "",
                subject: safeSubject,
                status: "FAILED",
                error: "Recipient email is empty or invalid",
            });
            return { success: false, error: "Recipient email is empty" };
        }

        console.log(
            `[EMAIL DISPATCH] Provider: ${provider} | Category: ${category} | To: ${recipient} | Subject: "${safeSubject}"`
        );

        if (provider === "none") {
            await recordEmailLog({
                provider,
                category,
                recipient,
                subject: safeSubject,
                status: "NOT_CONFIGURED",
                error: "Email delivery service is not configured",
            });
            return {
                success: false,
                notConfigured: true,
                error: "Email delivery service is not configured",
            };
        }

        const defaultFrom = process.env.EMAIL_FROM?.trim() || "MyGenie <noreply@mygenieurope.com>";
        const plainText = text || html.replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim();

        if (provider === "resend") {
            const resendApiKey = process.env.RESEND_API_KEY!.trim();
            const res = await fetchWithTimeout("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${resendApiKey}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    from: defaultFrom,
                    to: [recipient],
                    subject: safeSubject,
                    html,
                    text: plainText,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                const messageId = data?.id;
                await recordEmailLog({
                    provider,
                    category,
                    recipient,
                    subject: safeSubject,
                    status: "SENT",
                    messageId,
                });
                return { success: true, messageId };
            }

            const errText = await res.text().catch(() => "");
            console.error(`[EMAIL ERROR] Resend responded ${res.status}: ${errText}`);
            await recordEmailLog({
                provider,
                category,
                recipient,
                subject: safeSubject,
                status: "FAILED",
                error: `Resend ${res.status}: ${errText}`.slice(0, 500),
            });
            return {
                success: false,
                error: `Email provider error (${res.status})`,
            };
        }

        // Cloudflare Email Sending REST API
        const cf = getCloudflareCredentials()!;
        const parsedFrom = parseFromHeader(defaultFrom);
        const res = await fetchWithTimeout(
            `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cf.accountId)}/email/sending/send`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${cf.apiToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    from: parsedFrom.name
                        ? { address: parsedFrom.address, name: parsedFrom.name }
                        : parsedFrom.address,
                    to: recipient,
                    subject: safeSubject,
                    html,
                    text: plainText,
                }),
            }
        );

        if (res.ok) {
            const data = await res.json().catch(() => ({}));
            const msgId = data?.result?.id || data?.id || `cf_${Date.now()}`;
            await recordEmailLog({
                provider,
                category,
                recipient,
                subject: safeSubject,
                status: "SENT",
                messageId: msgId,
            });
            return { success: true, messageId: msgId };
        }

        const errText = await res.text().catch(() => "");
        console.error(`[EMAIL ERROR] Cloudflare Email Sending responded ${res.status}: ${errText}`);
        await recordEmailLog({
            provider,
            category,
            recipient,
            subject: safeSubject,
            status: "FAILED",
            error: `Cloudflare ${res.status}: ${errText}`.slice(0, 500),
        });
        return {
            success: false,
            error: `Cloudflare email provider error (${res.status})`,
        };
    } catch (err: any) {
        const errMsg = err?.message || "Unknown error";
        console.error("[EMAIL ERROR] Failed to send email:", err);
        await recordEmailLog({
            provider,
            category,
            recipient,
            subject: safeSubject,
            status: "FAILED",
            error: errMsg,
        });
        return { success: false, error: errMsg };
    }
}
