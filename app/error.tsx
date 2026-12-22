"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";

export default function GlobalErrorPage({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const { t } = useLanguage();

    useEffect(() => {
        console.error("[MyGenie ErrorBoundary]", error);
        const msg = String(error?.message || "");
        const isChunkError =
            error?.name === "ChunkLoadError" ||
            msg.includes("ChunkLoadError") ||
            msg.includes("Loading chunk") ||
            msg.includes("Failed to fetch dynamically imported module") ||
            msg.includes("Importing a module script failed");

        if (isChunkError && typeof window !== "undefined") {
            const key = "mygenie_chunk_reload_at";
            const last = Number(window.sessionStorage.getItem(key) || "0");
            if (Date.now() - last > 15000) {
                window.sessionStorage.setItem(key, String(Date.now()));
                window.location.reload();
            }
        }
    }, [error]);

    const handleRetry = () => {
        if (typeof window !== "undefined") {
            window.location.reload();
            return;
        }
        reset();
    };

    const diagnostic = error?.digest
        ? `Ref: ${error.digest}`
        : error?.message
        ? `${error.name || "Error"}: ${error.message.slice(0, 140)}`
        : null;

    return (
        <div className="min-h-[75vh] bg-[#F8FAFC] flex items-center justify-center px-4 py-16">
            <div className="max-w-md w-full bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-8 text-center space-y-5">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-50 text-red-600 border border-red-200 mx-auto">
                    <AlertTriangle className="w-7 h-7" />
                </div>
                <div className="space-y-2">
                    <h1 className="text-xl font-black text-[#111827]">
                        {t("error.somethingWentWrong")}
                    </h1>
                    <p className="text-sm text-[#4B5563] leading-relaxed">
                        {t("error.notFoundDesc")}
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
                    <Button
                        type="button"
                        onClick={handleRetry}
                        className="w-full sm:w-auto bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl gap-2"
                    >
                        <RefreshCw className="w-4 h-4" />
                        <span>{t("error.tryAgain")}</span>
                    </Button>
                    <Link href="/">
                        <Button
                            variant="outline"
                            className="w-full sm:w-auto border-[#CBD5E1] text-[#111827] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] font-bold rounded-xl gap-2"
                        >
                            <Home className="w-4 h-4" />
                            <span>{t("common.backToHome")}</span>
                        </Button>
                    </Link>
                </div>
                {diagnostic && (
                    <p className="text-[11px] font-mono text-gray-400 break-words pt-2 border-t border-gray-100">
                        {diagnostic}
                    </p>
                )}
            </div>
        </div>
    );
}
