"use client";

import { signOut } from "next-auth/react";
import { resetCookieConsentOnLogout } from "@/lib/cookie-consent";

/**
 * Clears stored cookie consent and signs out so the cookie notice reappears
 * on the next visit after logout.
 */
export async function signOutWithConsentReset(callbackUrl: string = "/"): Promise<void> {
    resetCookieConsentOnLogout();
    await signOut({ callbackUrl });
}
