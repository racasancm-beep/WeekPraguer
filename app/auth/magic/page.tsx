"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { Calendar, Loader2, AlertTriangle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";

function sanitizeClientTarget(rawNext: string | null): string {
    const val = (rawNext || "").trim();
    if (!val.startsWith("/") || val.startsWith("//") || val.startsWith("/admin")) {
        return "/portal";
    }
    return val;
}

function MagicAuthContent() {
    const searchParams = useSearchParams();
    const { status } = useSession();
    const { t } = useLanguage();
    const attemptedRef = useRef(false);

    const token = searchParams.get("token") || "";
    const safeNext = sanitizeClientTarget(searchParams.get("next"));
    const [errorState, setErrorState] = useState<string | null>(null);

    useEffect(() => {
        if (status === "loading") return;
        if (attemptedRef.current) return;

        if (!token || token.trim().length < 32) {
            if (status === "authenticated") {
                window.location.replace(safeNext);
            } else {
                setErrorState("invalid");
            }
            return;
        }

        attemptedRef.current = true;
        signIn("magic-link", {
            token: token.trim(),
            redirect: false,
        })
            .then((res) => {
                if (res?.ok) {
                    window.location.replace(safeNext);
                } else if (status === "authenticated") {
                    window.location.replace(safeNext);
                } else {
                    setErrorState("expired");
                }
            })
            .catch(() => {
                if (status === "authenticated") {
                    window.location.replace(safeNext);
                } else {
                    setErrorState("expired");
                }
            });
    }, [status, token, safeNext]);

    return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-100 border-t-4 border-t-[#0F4C5C] p-8 text-center space-y-5">
                <Link href="/" className="inline-flex items-center gap-2 font-black text-2xl text-[#0F4C5C]">
                    <Calendar className="w-7 h-7" />
                    <span>MyGenie</span>
                </Link>

                {errorState ? (
                    <div className="space-y-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
                            <AlertTriangle className="w-6 h-6 text-amber-600" />
                        </div>
                        <h1 className="text-xl font-extrabold text-slate-900">
                            {t("auth.magicExpiredTitle")}
                        </h1>
                        <p className="text-sm text-slate-600 leading-relaxed">
                            {t("auth.magicExpiredDesc")}
                        </p>
                        <Link href={`/login?callbackUrl=${encodeURIComponent(safeNext)}`} className="block">
                            <Button className="w-full h-11 rounded-xl bg-[#0F4C5C] hover:bg-[#09323D] text-white font-bold">
                                <span>{t("auth.magicSignInManually")}</span>
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-3 py-4">
                        <Loader2 className="w-8 h-8 animate-spin text-[#0F4C5C] mx-auto" />
                        <h1 className="text-lg font-extrabold text-slate-900">
                            {t("auth.magicSigningIn")}
                        </h1>
                        <p className="text-xs text-slate-500">
                            {t("auth.magicPleaseWait")}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function MagicAuthPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
                    Loading...
                </div>
            }
        >
            <MagicAuthContent />
        </Suspense>
    );
}
