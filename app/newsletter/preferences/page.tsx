"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { NewsletterPreferencesForm } from "@/components/newsletter/preferences-form";

function PreferencesContent() {
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const token = searchParams?.get("token") || "";

    const [status, setStatus] = useState<"loading" | "ready" | "error">(
        token ? "loading" : "error"
    );
    const [subscriber, setSubscriber] = useState<any>(null);

    useEffect(() => {
        if (!token) {
            setStatus("error");
            return;
        }
        let active = true;
        fetch(`/api/newsletter/preferences?token=${encodeURIComponent(token)}`)
            .then(async (res) => {
                const data = await res.json().catch(() => ({}));
                if (!active) return;
                if (res.ok && data?.subscriber) {
                    setSubscriber(data.subscriber);
                    setStatus("ready");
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
            <div className="py-10 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#0F4C5C]" />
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
        <div className="space-y-5">
            <NewsletterPreferencesForm
                token={token}
                initialFirstName={subscriber.firstName}
                initialInterests={subscriber.interests || []}
                initialCity={subscriber.city}
                initialBudget={subscriber.budget}
                initialUsageType={subscriber.usageType}
            />
            <div className="text-center">
                <Link href="/" className="text-xs font-semibold text-[#0F4C5C] hover:underline">
                    {t("newsletter.backHome")}
                </Link>
            </div>
        </div>
    );
}

export default function NewsletterPreferencesPage() {
    const { t } = useLanguage();
    return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-12">
            <Card className="w-full max-w-lg shadow-xl border border-[#E2E8F0] border-t-4 border-t-[#0F4C5C]">
                <CardHeader className="text-center pb-2">
                    <CardTitle className="text-xl font-black text-[#111827]">
                        My<span className="text-[#0F4C5C]">Genie</span> • {t("newsletter.title")}
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                    <Suspense fallback={<div className="p-8 text-center text-sm">{t("common.loading")}</div>}>
                        <PreferencesContent />
                    </Suspense>
                </CardContent>
            </Card>
        </div>
    );
}
