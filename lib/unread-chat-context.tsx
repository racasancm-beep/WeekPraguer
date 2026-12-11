"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";

interface UnreadChatContextType {
    unreadCount: number;
    conversationCounts: Record<string, number>;
    refreshUnreadCount: () => Promise<void>;
}

const UnreadChatContext = createContext<UnreadChatContextType>({
    unreadCount: 0,
    conversationCounts: {},
    refreshUnreadCount: async () => {},
});

export function UnreadChatProvider({ children }: { children: React.ReactNode }) {
    const { data: session, status } = useSession();
    const [unreadCount, setUnreadCount] = useState<number>(0);
    const [conversationCounts, setConversationCounts] = useState<Record<string, number>>({});

    const refreshUnreadCount = useCallback(async () => {
        if (status !== "authenticated" || !session?.user) {
            setUnreadCount(0);
            setConversationCounts({});
            return;
        }

        try {
            const res = await fetch("/api/chat/unread-count", { cache: "no-store" });
            if (res.ok) {
                const data = await res.json();
                setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : 0);
                setConversationCounts(data.conversationCounts || {});
            }
        } catch (err) {
            console.error("Failed to fetch unread chat count:", err);
        }
    }, [session?.user, status]);

    useEffect(() => {
        if (status === "authenticated") {
            refreshUnreadCount();

            // Visibility-aware poll every 25 seconds for new incoming chat messages
            const interval = setInterval(() => {
                if (typeof document !== "undefined" && document.visibilityState === "visible") {
                    refreshUnreadCount();
                }
            }, 25000);

            const handleVisibilityChange = () => {
                if (document.visibilityState === "visible") {
                    refreshUnreadCount();
                }
            };
            document.addEventListener("visibilitychange", handleVisibilityChange);

            // Listen for immediate refresh events triggered across pages/components
            const handleCustomRefresh = () => {
                refreshUnreadCount();
            };
            window.addEventListener("chat:refresh", handleCustomRefresh);

            return () => {
                clearInterval(interval);
                document.removeEventListener("visibilitychange", handleVisibilityChange);
                window.removeEventListener("chat:refresh", handleCustomRefresh);
            };
        } else {
            setUnreadCount(0);
            setConversationCounts({});
        }
    }, [status, refreshUnreadCount]);

    return (
        <UnreadChatContext.Provider
            value={{
                unreadCount,
                conversationCounts,
                refreshUnreadCount,
            }}
        >
            {children}
        </UnreadChatContext.Provider>
    );
}

export function useUnreadChat() {
    return useContext(UnreadChatContext);
}
