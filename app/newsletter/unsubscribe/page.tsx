"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";

function UnsubscribeContent() {
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const token = searchParams?.get("token") || "";

    const [status, setStatus] = useState<"loading" | "done" | "error">(
        token ? "loading" : "error"
    );

    useEffect(() => {
        if (!token) {
            setStatus("error");
            return;
        }
        let active = true;
        fetch("/api/newsletter/unsubscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
        })
            .then(async (res) => {
                if (!active) return;
                if (res.ok) {
                    setStatus("done");
                } else {
                    setStatus("error");
                }
            })
            .catch(() => {
                if (active) setStatus("error");
            });

        return () => {
            active = false;
        };
    }, [token]);

    if (status === "loading") {
        return (
            <div className="py-10 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#0F4C5C]" />
                <p className="text-sm text-gray-600">{t("newsletter.unsubscribing")}</p>
            </div>
        );
    }

    if (status === "error") {
        return (
            <div className="py-8 text-center space-y-4">
                <AlertTriangle className="w-10 h-10 mx-auto text-amber-500" />
                <p className="text-sm font-semibold text-gray-700">{t("newsletter.invalidToken")}</p>
                <Link href="/">
                    <Button className="bg-[#0F4C5C] hover:bg-[#0b3a46] text-white rounded-xl">
                        {t("newsletter.backHome")}
                    </Button>
                </Link>
            </div>
        );
    }

    return (
        <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
            <h2 className="text-lg font-extrabold text-gray-900">{t("newsletter.unsubscribedTitle")}</h2>
            <p className="text-sm text-gray-600">{t("newsletter.unsubscribedDesc")}</p>
            <Link href="/">
                <Button className="bg-[#0F4C5C] hover:bg-[#0b3a46] text-white rounded-xl mt-2">
                    {t("newsletter.backHome")}
                </Button>
            </Link>
        </div>
    );
}

export default function NewsletterUnsubscribePage() {
    const { t } = useLanguage();
    return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-12">
            <Card className="w-full max-w-md shadow-xl border border-[#E2E8F0] border-t-4 border-t-[#0F4C5C]">
                <CardHeader className="text-center pb-2">
                    <CardTitle className="text-xl font-black text-[#111827]">
                        My<span className="text-[#0F4C5C]">Genie</span> • {t("newsletter.title")}
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                    <Suspense fallback={<div className="p-8 text-center text-sm">{t("common.loading")}</div>}>
                        <UnsubscribeContent />
                    </Suspense>
                </CardContent>
            </Card>
        </div>
    );
}
