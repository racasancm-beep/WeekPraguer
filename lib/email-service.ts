/**
 * Email Notification Service for Weekend Space Booker (MyGenie)
 */

interface SendEmailParams {
    to: string;
    subject: string;
    html: string;
    text?: string;
}

export function isEmailServiceConfigured(): boolean {
    return Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
}

export async function sendEmail({ to, subject, html, text }: SendEmailParams): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
    notConfigured?: boolean;
}> {
    try {
        console.log(`[EMAIL DISPATCH] To: ${to} | Subject: "${subject}"`);

        const resendApiKey = process.env.RESEND_API_KEY?.trim();
        if (!resendApiKey) {
            return {
                success: false,
                notConfigured: true,
                error: "Email delivery service is not configured",
            };
        }

        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${resendApiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM || "MyGenie <noreply@mygenieurope.com>",
                to: [to],
                subject,
                html,
                text: text || html.replace(/<[^>]*>?/gm, ""),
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
    } catch (err: any) {
        console.error("[EMAIL ERROR] Failed to send email:", err);
        return { success: false, error: err?.message || "Unknown error" };
    }
}
