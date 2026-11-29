import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/racas/.gemini/antigravity/brain/9c982286-d058-4550-a25a-75f625c71147';
const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

class CDPClient {
    private ws: WebSocket;
    private idCounter = 1;
    private callbacks = new Map<number, (res: any) => void>();

    constructor(ws: WebSocket) {
        this.ws = ws;
        this.ws.onmessage = (event) => {
            const data = JSON.parse(event.data.toString());
            if (data.id && this.callbacks.has(data.id)) {
                const cb = this.callbacks.get(data.id)!;
                this.callbacks.delete(data.id);
                cb(data.result);
            }
        };
    }

    send(method: string, params?: any): Promise<any> {
        return new Promise((resolve) => {
            const id = this.idCounter++;
            this.callbacks.set(id, resolve);
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }
}

async function sleep(ms: number) {
    return new Promise((r) => setTimeout(r, ms));
}

async function getAuthCookies(email: string, pass: string) {
    const csrfRes = await fetch('http://localhost:3000/api/auth/csrf');
    const { csrfToken } = await csrfRes.json();
    const csrfCookie = csrfRes.headers.get('set-cookie') || '';

    const body = new URLSearchParams({
        csrfToken,
        email,
        password: pass,
        json: 'true',
    });

    const loginRes = await fetch('http://localhost:3000/api/auth/callback/credentials', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Cookie': csrfCookie,
        },
        body: body.toString(),
        redirect: 'manual',
    });

    const cookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie') || ''];
    return cookies;
}

async function main() {
    console.log("Authenticating via NextAuth API...");
    const rawCookies = await getAuthCookies('proprietar1@gmail.com', 'PRAGA2026');

    const parsedCookies: any[] = [];
    for (const cookieStr of rawCookies) {
        if (!cookieStr) continue;
        const parts = cookieStr.split(';')[0].split('=');
        const name = parts[0].trim();
        const value = parts.slice(1).join('=').trim();
        parsedCookies.push({
            name,
            value,
            domain: 'localhost',
            path: '/',
        });
    }

    // Launch Chrome with remote debugging
    const debugPort = 9222;
    const tempProfile = path.join(process.cwd(), '.chrome-temp-profile');
    const chromeProc = spawn(CHROME_PATH, [
        `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${tempProfile}`,
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        'about:blank',
    ]);

    await sleep(2000);

    try {
        const versionRes = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
        const versionData = await versionRes.json();
        const wsUrl = versionData.webSocketDebuggerUrl;

        const ws = new WebSocket(wsUrl);
        await new Promise((res) => {
            ws.onopen = res;
        });

        const cdp = new CDPClient(ws);

        await cdp.send('Target.createTarget', { url: 'about:blank' });
        const targetsRes = await fetch(`http://127.0.0.1:${debugPort}/json`);
        const targets = await targetsRes.json();
        const pageTarget = targets.find((t: any) => t.type === 'page');

        const pageWs = new WebSocket(pageTarget.webSocketDebuggerUrl);
        await new Promise((res) => {
            pageWs.onopen = res;
        });
        const pageCdp = new CDPClient(pageWs);

        await pageCdp.send('Network.enable');
        await pageCdp.send('Page.enable');
        await pageCdp.send('Runtime.enable');

        // Set session cookies in Chrome
        for (const c of parsedCookies) {
            await pageCdp.send('Network.setCookie', c);
        }

        // 1. Capture Desktop Navigation & Profile with unread badge on Dashboard
        console.log("Capturing desktop profile notification screenshot...");
        await pageCdp.send('Emulation.setDeviceMetricsOverride', {
            width: 1440,
            height: 900,
            deviceScaleFactor: 1,
            mobile: false,
        });
        await pageCdp.send('Page.navigate', { url: 'http://localhost:3000/owner/dashboard/bookings' });
        await sleep(3500);

        const ss1 = await pageCdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(ARTIFACT_DIR, 'profile_chat_notification_desktop.png'), Buffer.from(ss1.data, 'base64'));
        console.log("Saved: profile_chat_notification_desktop.png");

        // 2. Capture Chat Page with Left (Owner) vs Right (Customer) layout
        console.log("Capturing chat page with strict role alignment...");
        await pageCdp.send('Page.navigate', { url: 'http://localhost:3000/messages?bookingId=cmwzd9jz40001l308xpefxn9h' });
        await sleep(4000);

        const ss2 = await pageCdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(ARTIFACT_DIR, 'chat_role_alignment_desktop.png'), Buffer.from(ss2.data, 'base64'));
        console.log("Saved: chat_role_alignment_desktop.png");

        // 3. Capture Mobile View Nav
        console.log("Capturing mobile profile notification screenshot...");
        await pageCdp.send('Emulation.setDeviceMetricsOverride', {
            width: 390,
            height: 844,
            deviceScaleFactor: 2,
            mobile: true,
        });
        await pageCdp.send('Page.navigate', { url: 'http://localhost:3000/owner/dashboard/bookings' });
        await sleep(3500);

        const ss3 = await pageCdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(ARTIFACT_DIR, 'profile_chat_notification_mobile.png'), Buffer.from(ss3.data, 'base64'));
        console.log("Saved: profile_chat_notification_mobile.png");

        // 4. Capture Mobile Drawer with unread badge
        console.log("Capturing mobile drawer with unread notification...");
        await pageCdp.send('Runtime.evaluate', {
            expression: `document.querySelector('button[aria-label="Open mobile menu"]')?.click()`,
        });
        await sleep(1000);

        const ss4 = await pageCdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(ARTIFACT_DIR, 'profile_chat_notification_mobile_drawer.png'), Buffer.from(ss4.data, 'base64'));
        console.log("Saved: profile_chat_notification_mobile_drawer.png");

        console.log("All screenshots captured successfully!");
    } finally {
        chromeProc.kill();
    }
}

main().catch(console.error);
