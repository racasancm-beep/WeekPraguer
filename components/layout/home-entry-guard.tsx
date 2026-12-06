"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
    HOME_ENTRY_ACTIVE_KEY,
    HOME_ENTRY_UNLOADED_KEY,
    HOME_ENTRY_HIDDEN_KEY,
    HOME_ENTRY_AWAY_MS,
    buildHomeRedirectUrl,
} from "@/lib/home-entry-guard";

/**
 * Tracks active tab session lifecycle (pagehide, pageshow bfcache restore, visibilitychange)
 * so any user returning after leaving or closing the site restarts cleanly on "/".
 */
export function HomeEntryGuard() {
    const pathname = usePathname();

    useEffect(() => {
        try {
            sessionStorage.setItem(HOME_ENTRY_ACTIVE_KEY, "1");
            if (pathname === "/") {
                sessionStorage.removeItem(HOME_ENTRY_UNLOADED_KEY);
                sessionStorage.removeItem(HOME_ENTRY_HIDDEN_KEY);
            }
        } catch {
            // ignore storage errors
        }
    }, [pathname]);

    useEffect(() => {
        const redirectToHome = () => {
            try {
                sessionStorage.setItem(HOME_ENTRY_ACTIVE_KEY, "1");
                sessionStorage.removeItem(HOME_ENTRY_UNLOADED_KEY);
                sessionStorage.removeItem(HOME_ENTRY_HIDDEN_KEY);
                sessionStorage.removeItem("postAuthRedirectUrl");
            } catch {
                // ignore storage errors
            }
            window.location.replace(buildHomeRedirectUrl(window.location.search));
        };

        const handlePageHide = () => {
            try {
                sessionStorage.setItem(HOME_ENTRY_UNLOADED_KEY, String(Date.now()));
            } catch {
                // ignore storage errors
            }
        };

        const handlePageShow = (event: PageTransitionEvent) => {
            if (event.persisted && window.location.pathname !== "/") {
                redirectToHome();
            }
        };

        const handleVisibilityChange = () => {
            try {
                if (document.visibilityState === "hidden") {
                    if (!sessionStorage.getItem(HOME_ENTRY_HIDDEN_KEY)) {
                        sessionStorage.setItem(HOME_ENTRY_HIDDEN_KEY, String(Date.now()));
                    }
                    return;
                }

                if (document.visibilityState === "visible") {
                    const hiddenAt = Number(sessionStorage.getItem(HOME_ENTRY_HIDDEN_KEY) || "0");
                    if (
                        hiddenAt > 0 &&
                        Date.now() - hiddenAt >= HOME_ENTRY_AWAY_MS &&
                        window.location.pathname !== "/"
                    ) {
                        redirectToHome();
                        return;
                    }
                    sessionStorage.removeItem(HOME_ENTRY_HIDDEN_KEY);
                }
            } catch {
                // ignore storage errors
            }
        };

        window.addEventListener("pagehide", handlePageHide);
        window.addEventListener("pageshow", handlePageShow);
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            window.removeEventListener("pagehide", handlePageHide);
            window.removeEventListener("pageshow", handlePageShow);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, []);

    return null;
}
