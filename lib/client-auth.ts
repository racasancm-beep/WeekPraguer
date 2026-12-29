"use client";

import { signOut } from "next-auth/react";

let signOutInProgress = false;

/**
 * Returns true while an explicit user-initiated sign-out is in flight so
 * protected client layouts do not hijack the logout with a redirect to /login.
 */
export function isSigningOut(): boolean {
    return signOutInProgress;
}

/**
 * Clears transient auth redirect state, terminates the NextAuth session, and
 * navigates to the main page ("/") while preserving the browser's saved cookie
 * consent preference (users can reopen preferences anytime via the floating
 * cookie icon).
 */
export async function signOutWithConsentReset(callbackUrl: string = "/"): Promise<void> {
    signOutInProgress = true;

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
