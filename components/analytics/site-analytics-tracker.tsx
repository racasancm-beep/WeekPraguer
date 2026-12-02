"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCookieConsent } from "@/components/cookies/cookie-consent-context";
import { getOrCreateVisitorId } from "@/lib/cookie-consent";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() || "";

declare global {
    interface Window {
        dataLayer?: any[];
        gtag?: (...args: any[]) => void;
    }
}

function TrackerInner() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { isInitialized, hasCategoryConsent } = useCookieConsent();
    const analyticsAllowed = isInitialized && hasCategoryConsent("analytics");

    const lastTrackedRef = useRef<{ key: string; ts: number }>({ key: "", ts: 0 });
    const gaInitializedRef = useRef(false);

    // Toggle Google Analytics disable flag in strict sync with Analytics Cookie consent
    useEffect(() => {
        if (typeof window === "undefined") return;
        if (GA_MEASUREMENT_ID) {
            (window as any)[`ga-disable-${GA_MEASUREMENT_ID}`] = !analyticsAllowed;
        }
    }, [analyticsAllowed]);

    // Track route views (Built-in Admin PageView + optional GA4 gtag) only when Analytics Cookies consented
    useEffect(() => {
        if (!analyticsAllowed || !pathname) return;

        const queryStr = searchParams?.toString();
        const fullPath = queryStr ? `${pathname}?${queryStr}` : pathname;
        const now = Date.now();

        // Deduplicate rapid double-triggers for the same path
        if (
            lastTrackedRef.current.key === fullPath &&
            now - lastTrackedRef.current.ts < 2000
        ) {
            return;
        }
        lastTrackedRef.current = { key: fullPath, ts: now };

        // 1) Optional GA4 tracking when NEXT_PUBLIC_GA_MEASUREMENT_ID is configured
        if (GA_MEASUREMENT_ID && typeof window !== "undefined") {
            window.dataLayer = window.dataLayer || [];
            if (!window.gtag) {
                window.gtag = function gtag() {
                    window.dataLayer!.push(arguments);
                };
            }

            if (!gaInitializedRef.current && !document.getElementById("mygenie-ga4-script")) {
                const script = document.createElement("script");
                script.id = "mygenie-ga4-script";
                script.async = true;
                script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
                document.head.appendChild(script);

                window.gtag("js", new Date());
                window.gtag("config", GA_MEASUREMENT_ID, {
                    anonymize_ip: true,
                    send_page_view: false,
                });
                gaInitializedRef.current = true;
            }

            window.gtag("event", "page_view", {
                page_path: fullPath,
                page_location: window.location.href,
                page_title: document.title,
            });
        }

        // 2) Built-in Admin Site Traffic tracker (skip /admin routes)
        if (!pathname.startsWith("/admin")) {
            const visitorId = getOrCreateVisitorId();
            fetch("/api/analytics/pageview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    path: pathname,
                    referrer: typeof document !== "undefined" ? document.referrer || null : null,
                    visitorId,
                }),
                keepalive: true,
            }).catch(() => {});
        }
    }, [analyticsAllowed, pathname, searchParams]);

    return null;
}

export function SiteAnalyticsTracker() {
    return (
        <Suspense fallback={null}>
            <TrackerInner />
        </Suspense>
    );
}
