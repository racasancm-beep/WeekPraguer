import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    escapeHtml,
    escapeHtmlWithBreaks,
    sanitizeEmailSubject,
    sanitizeEmailUrl,
} from "../lib/email-sanitize.ts";
import { renderNotificationEmail } from "../lib/notifications.ts";
import { renderReminder12hHtml, renderReminder24hHtml } from "../lib/chat-reminders.ts";

const PHISHING_PAYLOADS = [
    '<a href="https://evil.phish.test/login">Verify your account now</a>',
    '<script>alert(1)</script>',
    '<img src="https://evil.phish.test/pixel.png" onerror="alert(1)">',
    '"><svg onload=alert(1)><a href="https://evil.phish.test">Click</a>',
    "O'Brien & Co <support@evil.phish.test>",
];

function assertRenderedAsTextNotHtml(html, payload, contextLabel) {
    assert.ok(
        !html.includes(payload),
        `${contextLabel}: raw angle-bracket payload leaked into HTML!`
    );
    assert.ok(
        !/evil\.phish\.test[^&]*<\/a>/i.test(html) &&
            !/<a\s+href=["']https:\/\/evil\.phish\.test/i.test(html) &&
            !/<script\b/i.test(html) &&
            !/<img\b/i.test(html) &&
            !/<svg\b/i.test(html),
        `${contextLabel}: injected HTML tag rendered in output!`
    );
}

// 1. Test core escaping & header/URL sanitizers with every payload
for (const payload of PHISHING_PAYLOADS) {
    const escaped = escapeHtml(payload);
    assert.ok(!escaped.includes("<") && !escaped.includes(">"), "escapeHtml left raw angle brackets");
    assert.ok(escaped.includes("&lt;") || !payload.includes("<"));

    const withBreaks = escapeHtmlWithBreaks(`${payload}\nLine 2`);
    assert.ok(withBreaks.includes("<br/>"));
    assertRenderedAsTextNotHtml(withBreaks, payload, "escapeHtmlWithBreaks");
}

assert.equal(sanitizeEmailSubject("Hello\r\nBcc: evil@phish.test"), "Hello Bcc: evil@phish.test");
assert.equal(sanitizeEmailUrl("javascript:alert(1)"), "https://www.mygenieurope.com");
assert.equal(sanitizeEmailUrl("data:text/html,<script>alert(1)</script>"), "https://www.mygenieurope.com");
assert.equal(sanitizeEmailUrl("https://www.mygenieurope.com/dashboard"), "https://www.mygenieurope.com/dashboard");

// 2. Test renderNotificationEmail (used by all reservation & chat notification emails)
for (const payload of PHISHING_PAYLOADS) {
    const { html, text } = renderNotificationEmail({
        preheader: `Alert for ${payload}`,
        badge: payload,
        badgeColor: "#0F4C5C",
        heading: `Booking update for ${payload}`,
        intro: `${payload} sent you a message`,
        details: [
            { label: `Field ${payload}`, value: payload },
            { label: "Message", value: payload },
        ],
        ctaLabel: `Open ${payload}`,
        ctaUrl: "javascript:alert(1)",
        footerNote: `Note: ${payload}`,
    });

    assertRenderedAsTextNotHtml(html, payload, "renderNotificationEmail");
    assert.ok(!html.includes("javascript:alert(1)"), "javascript: URL leaked into CTA href");
    assert.ok(text.includes(payload), "Plain-text fallback should preserve literal text");
}

// 3. Test 24h and 12h reminder email templates
for (const payload of PHISHING_PAYLOADS) {
    const html24 = renderReminder24hHtml({
        messageText: `Bună, ${payload}!\nSpațiul ${payload} vă așteaptă.`,
        accessCode: payload,
        address: payload,
        city: payload,
    });
    assertRenderedAsTextNotHtml(html24, payload, "renderReminder24hHtml");

    const html12 = renderReminder12hHtml({
        messageText: `Check-out ${payload}\n${payload}`,
        endDateStr: payload,
        endTimeStr: payload,
        address: payload,
        city: payload,
    });
    assertRenderedAsTextNotHtml(html12, payload, "renderReminder12hHtml");
}

// 4. Static scan across all files calling sendEmail to ensure no unescaped html templates remain
const filesToCheck = [
    "app/api/auth/forgot-password/route.ts",
    "app/api/auth/send-verification-code/route.ts",
    "app/api/support/public-inquiry/[id]/route.ts",
    "lib/chat-reminders.ts",
    "lib/notifications.ts",
];
for (const rel of filesToCheck) {
    const src = fs.readFileSync(path.resolve(rel), "utf8");
    assert.ok(
        src.includes("email-sanitize"),
        `${rel} must import shared sanitization helpers from lib/email-sanitize.ts`
    );
}

console.log(`All email sanitization tests passed (${PHISHING_PAYLOADS.length} payloads across all templates).`);
