/**
 * Email Notification Service for Weekend Space Booker (MyGenie)
 * Supports Resend REST API and Cloudflare Email Sending REST API.
 */

export type EmailProvider = "resend" | "cloudflare" | "none";

interface SendEmailParams {
    to: string;
    subject: string;
    html: string;
    text?: string;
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

export async function sendEmail({
    to,
    subject,
    html,
    text,
}: SendEmailParams): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
    notConfigured?: boolean;
}> {
    try {
        const recipient = to.trim();
        if (!recipient) {
            return { success: false, error: "Recipient email is empty" };
        }

        const provider = getEmailProvider();
        console.log(`[EMAIL DISPATCH] Provider: ${provider} | To: ${recipient} | Subject: "${subject}"`);

        if (provider === "none") {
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
                    subject,
                    html,
                    text: plainText,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                return { success: true, messageId: data?.id };
            }

            const errText = await res.text().catch(() => "");
            console.error(`[EMAIL ERROR] Resend responded ${res.status}: ${errText}`);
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
                    subject,
                    html,
                    text: plainText,
                }),
            }
        );

        if (res.ok) {
            const data = await res.json().catch(() => ({}));
            const msgId = data?.result?.id || data?.id || `cf_${Date.now()}`;
            return { success: true, messageId: msgId };
        }

        const errText = await res.text().catch(() => "");
        console.error(`[EMAIL ERROR] Cloudflare Email Sending responded ${res.status}: ${errText}`);
        return {
            success: false,
            error: `Cloudflare email provider error (${res.status})`,
        };
    } catch (err: any) {
        console.error("[EMAIL ERROR] Failed to send email:", err);
        return { success: false, error: err?.message || "Unknown error" };
    }
}
