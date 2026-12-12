"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sparkles, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import {
    clearStoredReferralCode,
    getStoredReferralCode,
    saveReferralAttribution,
} from "@/lib/referral-utils";

const BANNER_DISMISSED_KEY = "mygenie_ref_banner_dismissed";

function ReferralTrackerInner() {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { status } = useSession();
    const { t } = useLanguage();

    const [activeCode, setActiveCode] = useState<string | null>(null);
    const [referrerName, setReferrerName] = useState<string | null>(null);
    const [dismissed, setDismissed] = useState<boolean>(false);

    useEffect(() => {
        try {
            if (sessionStorage.getItem(BANNER_DISMISSED_KEY) === "1") {
                setDismissed(true);
            }
        } catch {
            // ignore storage errors
        }
    }, []);

    useEffect(() => {
        const urlRef = searchParams.get("ref");
        if (urlRef) {
            const saved = saveReferralAttribution(urlRef);
            if (saved) {
                setActiveCode(saved);
                try {
                    sessionStorage.removeItem(BANNER_DISMISSED_KEY);
                    setDismissed(false);
                } catch {
                    // ignore
                }
                if (status !== "authenticated" && !pathname?.startsWith("/register")) {
                    router.replace(`/register?ref=${encodeURIComponent(saved)}`);
                }
                return;
            }
        }

        const stored = getStoredReferralCode();
        if (stored) {
            setActiveCode(stored);
        }
    }, [searchParams, status, pathname, router]);

    useEffect(() => {
        if (!activeCode || status !== "unauthenticated") return;
        let cancelled = false;

        fetch(`/api/referrals/verify?code=${encodeURIComponent(activeCode)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
                if (cancelled || !json) return;
                if (json.valid && json.referrerName) {
                    setReferrerName(json.referrerName);
                } else if (json.valid === false) {
                    clearStoredReferralCode();
                    setActiveCode(null);
                    setReferrerName(null);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [activeCode, status]);

    const handleDismiss = () => {
        setDismissed(true);
        try {
            sessionStorage.setItem(BANNER_DISMISSED_KEY, "1");
        } catch {
            // ignore
        }
    };

    const hiddenRoute =
        !pathname ||
        pathname.startsWith("/register") ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/admin");

    if (
        status !== "unauthenticated" ||
        hiddenRoute ||
        dismissed ||
        !activeCode ||
        !referrerName
    ) {
        return null;
    }

    return (
        <div
            role="status"
            data-referral-welcome-banner="true"
            className="fixed bottom-16 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-24px)] rounded-full bg-[#111827]/95 text-white border border-[#D97706]/80 shadow-2xl backdrop-blur-md px-3.5 py-2 flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-3 duration-300"
        >
            <Sparkles className="w-4 h-4 text-[#FBBF24] shrink-0" />
            <span className="text-xs font-medium truncate">
                <strong className="font-bold text-[#FDE68A]">{referrerName}</strong>{" "}
                {t("referral.invitedByBanner") || "te-a invitat pe MyGenie"}
            </span>
            <Link
                href={`/register?ref=${encodeURIComponent(activeCode)}`}
                className="shrink-0 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold px-3 py-1 rounded-full transition-colors whitespace-nowrap"
            >
                {t("referral.createAccountCta") || "Creează cont"}
            </Link>
            <button
                type="button"
                onClick={handleDismiss}
                aria-label="Close"
                className="p-0.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
                <X className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}

export function ReferralTracker() {
    return (
        <Suspense fallback={null}>
            <ReferralTrackerInner />
        </Suspense>
    );
}
