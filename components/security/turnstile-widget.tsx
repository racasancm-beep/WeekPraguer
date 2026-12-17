"use client";

import { useCallback, useEffect, useRef } from "react";
import Script from "next/script";

type TurnstileWidgetId = string;

type TurnstileApi = {
    render: (
        container: HTMLElement,
        options: {
            sitekey: string;
            action: string;
            theme?: "light" | "dark" | "auto";
            callback: (token: string) => void;
            "expired-callback"?: () => void;
            "error-callback"?: () => void;
        }
    ) => TurnstileWidgetId;
    reset: (widgetId: TurnstileWidgetId) => void;
    remove?: (widgetId: TurnstileWidgetId) => void;
};

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

const SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();

export const isClientTurnstileEnabled = Boolean(SITE_KEY);

interface TurnstileWidgetProps {
    action: string;
    theme?: "light" | "dark" | "auto";
    resetKey?: number;
    onTokenChange: (token: string) => void;
    className?: string;
}

export function TurnstileWidget({
    action,
    theme = "auto",
    resetKey = 0,
    onTokenChange,
    className = "",
}: TurnstileWidgetProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
    const onTokenChangeRef = useRef(onTokenChange);
    onTokenChangeRef.current = onTokenChange;

    const renderWidget = useCallback(() => {
        if (!SITE_KEY || !containerRef.current || widgetIdRef.current !== null || !window.turnstile) {
            return;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: SITE_KEY,
            action,
            theme,
            callback: (token) => onTokenChangeRef.current(token),
            "expired-callback": () => onTokenChangeRef.current(""),
            "error-callback": () => onTokenChangeRef.current(""),
        });
    }, [action, theme]);

    useEffect(() => {
        if (SITE_KEY && window.turnstile) {
            renderWidget();
        }
        return () => {
            if (widgetIdRef.current !== null && window.turnstile?.remove) {
                window.turnstile.remove(widgetIdRef.current);
                widgetIdRef.current = null;
            }
        };
    }, [renderWidget]);

    useEffect(() => {
        if (resetKey > 0 && widgetIdRef.current !== null && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
            onTokenChangeRef.current("");
        }
    }, [resetKey]);

    if (!SITE_KEY) return null;

    return (
        <div className={className}>
            <Script
                src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                strategy="afterInteractive"
                onReady={renderWidget}
            />
            <div ref={containerRef} />
        </div>
    );
}
