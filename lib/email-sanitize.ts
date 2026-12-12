/**
 * Strict HTML escaping and email header sanitization helpers.
 * Ensures user-controlled strings in emails render strictly as literal text, never HTML.
 */

export function escapeHtml(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Escapes all HTML first, then converts newlines to <br/> tags safely.
 */
export function escapeHtmlWithBreaks(value: unknown): string {
    return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br/>");
}

/**
 * Strips CR/LF and control characters from email subjects to prevent header injection.
 */
export function sanitizeEmailSubject(value: unknown): string {
    return String(value ?? "")
        .replace(/[\r\n\0]+/g, " ")
        .trim();
}

/**
 * Ensures links embedded in email hrefs use only http(s) protocols.
 */
export function sanitizeEmailUrl(url: string, fallback: string = "https://www.mygenieurope.com"): string {
    const trimmed = String(url || "").trim();
    if (/^https?:\/\//i.test(trimmed)) {
        return trimmed;
    }
    return fallback;
}
