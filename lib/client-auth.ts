"use client";

import { signOut } from "next-auth/react";
import { resetCookieConsentOnLogout } from "@/lib/cookie-consent";

let signOutInProgress = false;

/**
 * Returns true while an explicit user-initiated sign-out is in flight so
 * protected client layouts do not hijack the logout with a redirect to /login.
 */
export function isSigningOut(): boolean {
    return signOutInProgress;
}

/**
 * Clears stored cookie consent and transient auth redirect state, terminates
 * the NextAuth session, and performs a full navigation to the main page ("/")
 * so the user lands as a fresh unauthenticated visitor.
 */
export async function signOutWithConsentReset(callbackUrl: string = "/"): Promise<void> {
    signOutInProgress = true;
    resetCookieConsentOnLogout();

    try {
        if (typeof window !== "undefined") {
            window.sessionStorage.removeItem("postAuthRedirectUrl");
        }
    } catch {
        // Ignore storage access errors
    }

    const targetUrl = callbackUrl || "/";

    try {
        await signOut({ redirect: false, callbackUrl: targetUrl });
    } finally {
        if (typeof window !== "undefined") {
            window.location.replace(targetUrl);
        }
    }
}
