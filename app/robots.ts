import type { MetadataRoute } from "next";
import { PRIMARY_DOMAIN } from "@/lib/seo";

const DISALLOWED_PATHS = [
    "/admin",
    "/owner",
    "/dashboard",
    "/portal",
    "/messages",
    "/onboarding",
    "/auth",
    "/api/",
    "/newsletter/",
];

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: "*",
                allow: ["/", "/explore", "/spaces/", "/how-it-works", "/llms.txt", "/llms-full.txt", "/mygenie-indexnow-key.txt"],
                disallow: DISALLOWED_PATHS,
            },
            {
                userAgent: [
                    "OAI-SearchBot",
                    "GPTBot",
                    "ChatGPT-User",
                    "PerplexityBot",
                    "Google-Extended",
                    "ClaudeBot",
                    "anthropic-ai",
                ],
                allow: ["/", "/explore", "/spaces/", "/how-it-works", "/llms.txt", "/llms-full.txt", "/mygenie-indexnow-key.txt"],
                disallow: DISALLOWED_PATHS,
            },
        ],
        sitemap: `${PRIMARY_DOMAIN}/sitemap.xml`,
        host: PRIMARY_DOMAIN,
    };
}
