interface ScheduledEvent {
    scheduledTime: number;
    cron: string;
}

interface ExecutionContext {
    waitUntil(promise: Promise<unknown>): void;
    passThroughOnException(): void;
}

interface Env {
    REMINDERS_ENDPOINT: string;
    CRON_SECRET: string;
}

async function triggerMyGenieReminders(env: Env): Promise<{ ok: boolean; status: number; body: string }> {
    const endpoint = (env.REMINDERS_ENDPOINT || "https://www.mygenieurope.com/api/cron/reminders").trim();
    const secret = (env.CRON_SECRET || "").trim();

    if (!secret) {
        throw new Error("Missing CRON_SECRET worker secret.");
    }

    const res = await fetch(endpoint, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${secret}`,
            "User-Agent": "MyGenie-Cloudflare-Reminders-Cron/1.0",
        },
    });

    const body = await res.text();
    if (!res.ok) {
        console.error(`[mygenie-reminders-cron] Endpoint returned ${res.status}: ${body}`);
    } else {
        console.log(`[mygenie-reminders-cron] Success (${res.status}): ${body}`);
    }

    return { ok: res.ok, status: res.status, body };
}

export default {
    async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
        ctx.waitUntil(triggerMyGenieReminders(env));
    },

    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        if (url.pathname === "/health") {
            return new Response(JSON.stringify({ ok: true, worker: "mygenie-reminders-cron" }), {
                headers: { "Content-Type": "application/json" },
            });
        }
        return new Response("MyGenie 15-minute reminder scheduler is active.", { status: 200 });
    },
};
