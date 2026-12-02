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
            <QueryClientProvider client={queryClient}>
                <LanguageProvider>
                    <CookieConsentProvider>
                        <UnreadChatProvider>
                            {children}
                            <SiteAnalyticsTracker />
                            <CookieSettingsModal />
                            <Toaster position="top-right" richColors />
                        </UnreadChatProvider>
                    </CookieConsentProvider>
                </LanguageProvider>
            </QueryClientProvider>
        </SessionProvider>
    );
}
