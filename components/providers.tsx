"use client";

import { SessionProvider } from "next-auth/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { useState } from "react";
import { LanguageProvider } from "@/lib/i18n/language-context";
import { UnreadChatProvider } from "@/lib/unread-chat-context";
import { CookieConsentProvider } from "@/components/cookies/cookie-consent-context";
import { CookieSettingsModal } from "@/components/cookies/cookie-settings-modal";
import { SiteAnalyticsTracker } from "@/components/analytics/site-analytics-tracker";
import { RoleThemeSync } from "@/components/theme/role-theme-sync";
import { ReferralTracker } from "@/components/referral/referral-tracker";
import { HomeEntryGuard } from "@/components/layout/home-entry-guard";

export function Providers({ children }: { children: React.ReactNode }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 60 * 1000,
                refetchOnWindowFocus: false,
            },
        },
    }));

    return (
        <SessionProvider>
            <RoleThemeSync />
            <QueryClientProvider client={queryClient}>
                <LanguageProvider>
                    <CookieConsentProvider>
                        <UnreadChatProvider>
                            {children}
                            <SiteAnalyticsTracker />
                            <ReferralTracker />
                            <HomeEntryGuard />
                            <CookieSettingsModal />
                            <Toaster position="top-right" richColors />
                        </UnreadChatProvider>
                    </CookieConsentProvider>
                </LanguageProvider>
            </QueryClientProvider>
        </SessionProvider>
    );
}
