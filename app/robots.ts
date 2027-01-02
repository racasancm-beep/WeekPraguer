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
    // Prevent crawl traps on dynamic search/filter parameter permutations
    "/*?*minPrice=",
    "/*?*maxPrice=",
    "/*?*q=",
    "/*?*amenities=",
    "/*?*capacity=",
    "/*?*lat=",
    "/*?*lng=",
    "/*?*bookingMode=",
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
