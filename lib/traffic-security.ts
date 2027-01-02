export type TrafficRiskLevel = "clean" | "ai" | "risky";

export interface TrafficClassification {
    riskLevel: TrafficRiskLevel;
    riskLabel: string;
    reason: string | null;
}

const AI_BOT_PATTERNS: { pattern: RegExp; label: string }[] = [
    { pattern: /gptbot|oai-searchbot|chatgpt-user/i, label: "OpenAI / GPTBot" },
    { pattern: /claudebot|claude-web|anthropic-ai/i, label: "Anthropic / ClaudeBot" },
    { pattern: /perplexitybot|perplexity-user/i, label: "PerplexityBot" },
    { pattern: /google-extended/i, label: "Google-Extended AI" },
    { pattern: /bytespider/i, label: "ByteSpider (AI)" },
    { pattern: /ccbot/i, label: "CommonCrawl (AI)" },
    { pattern: /meta-externalagent|facebookexternalhit/i, label: "Meta AI Crawler" },
    { pattern: /amazonbot/i, label: "Amazonbot" },
    { pattern: /applebot-extended/i, label: "Applebot AI" },
    { pattern: /googlebot|adsbot-google|google-inspectiontool|googleother/i, label: "Googlebot (Search)" },
    { pattern: /bingbot|msnbot|adidxbot/i, label: "Bingbot (Search)" },
    { pattern: /duckduckbot/i, label: "DuckDuckBot (Search)" },
    { pattern: /applebot/i, label: "Applebot (Search)" },
    { pattern: /yandexbot/i, label: "YandexBot (Search)" },
    { pattern: /baiduspider/i, label: "Baiduspider (Search)" },
    { pattern: /headlesschrome|playwright|puppeteer|phantomjs/i, label: "Headless Browser / Automation" },
    { pattern: /python-requests|aiohttp|httpx|scrapy|curl\/|wget\/|go-http-client/i, label: "Automated Script / Scraper" },
    { pattern: /bot|crawler|spider/i, label: "Automated Bot / Crawler" },
];

const RISKY_PATH_PATTERNS: { pattern: RegExp; reason: string }[] = [
    { pattern: /\/\.env\b|\/\.git\b|\/\.htaccess|\/\.DS_Store/i, reason: "Sensitive config / secret file probe" },
    { pattern: /\/wp-login|\/wp-admin|\/wp-content|\/xmlrpc\.php|\/phpmyadmin|\/admin\.php/i, reason: "CMS / vulnerability scanner probe" },
    { pattern: /\.\.|%2e%2e|\/etc\/passwd|\/proc\/self/i, reason: "Path traversal attempt" },
    { pattern: /<script|union\s+select|or\s+1=1|sleep\(/i, reason: "Injection / XSS probe" },
    { pattern: /\/api\/admin\/|\/admin\//i, reason: "Unauthorized admin endpoint access" },
];

export function detectSecurityEventFromRequest(path: string, userAgent: string, statusCode?: number): TrafficClassification | null {
    const cleanPath = path || "/";
    const ua = userAgent || "";

    if (statusCode === 401 || statusCode === 403 || statusCode === 400) {
        if (/^\/(api\/admin|admin|api\/owner|api\/cron)/i.test(cleanPath) || statusCode === 400) {
            return {
                riskLevel: "risky",
                riskLabel: "Acces Blocat",
                reason: `HTTP ${statusCode} on ${cleanPath}`,
            };
        }
    }

    for (const rule of RISKY_PATH_PATTERNS) {
        if (rule.pattern.test(cleanPath)) {
            return {
                riskLevel: "risky",
                riskLabel: "Probe Riscant",
                reason: rule.reason,
            };
        }
    }

    for (const bot of AI_BOT_PATTERNS) {
        if (bot.pattern.test(ua)) {
            return {
                riskLevel: "ai",
                riskLabel: bot.label,
                reason: `User-Agent match: ${bot.label}`,
            };
        }
    }

    return null;
}

export function classifyStoredPageView(entry: {
    path?: string | null;
    userAgent?: string | null;
    userRole?: string | null;
    deviceType?: string | null;
    referrer?: string | null;
    ipDailyViews?: number;
    isAdminOrOwner?: boolean;
}): TrafficClassification {
    const role = (entry.userRole || "").toUpperCase();
    const path = entry.path || "/";
    const ua = entry.userAgent || "";

    if (role === "SECURITY_PROBE" || entry.deviceType === "risky") {
        return {
            riskLevel: "risky",
            riskLabel: "Acces Riscant",
            reason: entry.referrer && entry.referrer !== "Direct" ? entry.referrer : `Suspicious probe: ${path}`,
        };
    }

    for (const rule of RISKY_PATH_PATTERNS) {
        if (rule.pattern.test(path) && !entry.isAdminOrOwner) {
            return {
                riskLevel: "risky",
                riskLabel: "Probe Riscant",
                reason: rule.reason,
            };
        }
    }

    if (role === "AI_BOT" || entry.deviceType === "bot") {
        const matched = AI_BOT_PATTERNS.find((b) => b.pattern.test(ua));
        return {
            riskLevel: "ai",
            riskLabel: matched?.label || "Bot AI",
            reason: entry.referrer && entry.referrer !== "Direct" ? entry.referrer : `Automated AI/bot request`,
        };
    }

    for (const bot of AI_BOT_PATTERNS) {
        if (bot.pattern.test(ua)) {
            return {
                riskLevel: "ai",
                riskLabel: bot.label,
                reason: `User-Agent: ${bot.label}`,
            };
        }
    }

    // Burst rate heuristic for anonymous high-volume scraping
    if (!entry.isAdminOrOwner && (entry.ipDailyViews || 0) >= 120) {
        return {
            riskLevel: "risky",
            riskLabel: "Trafic Anormal (Burst)",
            reason: `${entry.ipDailyViews} cereri/zi din același IP anonim`,
        };
    }

    return {
        riskLevel: "clean",
        riskLabel: "Uman",
        reason: null,
    };
}
