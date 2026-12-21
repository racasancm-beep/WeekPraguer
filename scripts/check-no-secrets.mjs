#!/usr/bin/env node
/**
 * Secret & Credential Guard for Git commits and repository audits.
 * Usage:
 *   node scripts/check-no-secrets.mjs --staged   (used by .githooks/pre-commit)
 *   node scripts/check-no-secrets.mjs --all      (scans all tracked files)
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const mode = process.argv.includes("--staged") ? "staged" : "all";

const ALLOWED_ENV_FILES = new Set([".env.example", ".env.production.example"]);

const FORBIDDEN_FILE_PATTERNS = [
    /(^|\/)\.env($|\.)/i,
    /\.(pem|key|p8|p12|pfx|jks)$/i,
    /(^|\/)UPLOAD_NOW\.md$/i,
];

const BINARY_EXTENSIONS = new Set([
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".ico",
    ".svg",
    ".pdf",
    ".docx",
    ".xlsx",
    ".zip",
    ".woff",
    ".woff2",
    ".ttf",
    ".eot",
    ".mp4",
    ".mp3",
]);

const PLACEHOLDER_RE =
    /(your_|your-|example|placeholder|changeme|replace_me|replace-me|dummy|sample|localhost|ep-xxx|user:password@|username:password@|user:pass@|sk_test_your_|pk_test_your_|re_your_|0x4AAAAA_example)/i;

const SECRET_PATTERNS = [
    {
        name: "Google API Key",
        regex: /AIza[0-9A-Za-z_-]{20,}/g,
    },
    {
        name: "Google OAuth Client Secret",
        regex: /GOCSPX-[0-9A-Za-z_-]{12,}/g,
    },
    {
        name: "Resend API Key",
        regex: /\bre_[0-9A-Za-z_]{16,}\b/g,
    },
    {
        name: "Stripe Secret / Restricted Key",
        regex: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}\b/g,
    },
    {
        name: "Database URL with Embedded Password",
        regex: /(?:postgres|postgresql|mysql|mongodb(?:\+srv)?):\/\/[^:\s'"]+:[^@\s'"]+@[^\s'"]+/gi,
    },
    {
        name: "Neon Password Token",
        regex: /\bnpg_[0-9A-Za-z_]{8,}\b/g,
    },
    {
        name: "Private Key Block",
        regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/g,
    },
    {
        name: "AWS Access Key ID",
        regex: /\bAKIA[0-9A-Z]{16}\b/g,
    },
    {
        name: "GitHub Personal Access Token",
        regex: /\bgh[pousr]_[0-9A-Za-z]{20,}\b/g,
    },
    {
        name: "Cloudflare Turnstile Key",
        regex: /\b0x4AAAAA[0-9A-Za-z_-]{20,}\b/g,
    },
];

function getFilesToScan() {
    const cmd =
        mode === "staged"
            ? "git diff --cached --name-only --diff-filter=ACMR"
            : "git ls-files";
    const out = execSync(cmd, { encoding: "utf8" }).trim();
    if (!out) return [];
    return out
        .split(/\r?\n/)
        .map((f) => f.trim())
        .filter(Boolean);
}

function isForbiddenFile(filePath) {
    const normalized = filePath.replace(/\\/g, "/");
    const base = path.posix.basename(normalized);
    if (ALLOWED_ENV_FILES.has(base)) return false;
    return FORBIDDEN_FILE_PATTERNS.some((re) => re.test(normalized));
}

function shouldSkipContentScan(filePath) {
    const normalized = filePath.replace(/\\/g, "/");
    if (normalized === "package-lock.json") return true;
    if (normalized === "scripts/check-no-secrets.mjs") return true;
    const ext = path.extname(normalized).toLowerCase();
    return BINARY_EXTENSIONS.has(ext);
}

const files = getFilesToScan();
const findings = [];

for (const file of files) {
    if (isForbiddenFile(file)) {
        findings.push({
            file,
            line: 0,
            rule: "Forbidden env/key file",
            snippet: "Refusing to commit .env, private key, or credential file.",
        });
        continue;
    }

    if (shouldSkipContentScan(file)) continue;
    if (!fs.existsSync(file)) continue;

    let content;
    try {
        content = fs.readFileSync(file, "utf8");
    } catch {
        continue;
    }

    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
        const lineText = lines[i];
        if (!lineText || PLACEHOLDER_RE.test(lineText)) continue;

        for (const pattern of SECRET_PATTERNS) {
            pattern.regex.lastIndex = 0;
            if (pattern.regex.test(lineText)) {
                findings.push({
                    file,
                    line: i + 1,
                    rule: pattern.name,
                    snippet: lineText.trim().slice(0, 80) + (lineText.trim().length > 80 ? "..." : ""),
                });
            }
        }
    }
}

if (findings.length > 0) {
    console.error("\n[SECRET GUARD] Commit blocked! Potential secrets/credentials detected:\n");
    for (const f of findings) {
        const loc = f.line > 0 ? `${f.file}:${f.line}` : f.file;
        console.error(`  - ${loc}  [${f.rule}]`);
    }
    console.error(
        "\nMove all keys/passwords to Vercel Environment Variables and local .env (which is gitignored).\n"
    );
    process.exit(1);
}

console.log(`[SECRET GUARD] Clean (${files.length} ${mode} files scanned, 0 secrets found).`);
