"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { TrendingUp, Activity } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { useRoleTheme } from "@/components/theme/role-theme-sync";

export default function OwnerIntelligencePage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const { t } = useLanguage();
    const roleTheme = useRoleTheme();

    useEffect(() => {
        fetch("/api/owner/intelligence")
            .then(res => res.json())
            .then(d => {
                setData(d);
                setLoading(false);
            })
            .catch(err => console.error(err));
    }, []);

    if (loading) return <div className="p-8">{t("owner.intelligence.loading")}</div>;

    return (
        <div className="p-8 space-y-8">
            <h1 className="text-3xl font-black text-[#111827] dark:text-white flex items-center gap-2">
                <Activity className="w-8 h-8 text-[var(--role-accent)]" />
                {t("owner.intelligence.title")}
            </h1>
            <p className="text-muted-foreground text-lg">{t("owner.intelligence.subtitle")}</p>

            <div className="grid gap-6 md:grid-cols-3">
                {/* Utilization Card */}
                <Card className="border border-[#E2E8F0] border-t-4 border-t-[var(--role-accent)] shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{t("owner.intelligence.utilization")}</CardTitle>
                        <CardDescription>{t("owner.intelligence.currentMonth")}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold text-[#111827] dark:text-white">
                            {data.utilization}%
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">{t("owner.intelligence.slotsBooked")}</p>
                    </CardContent>
                </Card>

                {/* Forecast Card */}
                <Card className="border border-[#E2E8F0] border-t-4 border-t-emerald-600 shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{t("owner.intelligence.forecast")}</CardTitle>
                        <CardDescription>{t("owner.intelligence.nextMonth")}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold text-[#111827] dark:text-white">
                            {data.forecast.toLocaleString()} RON
                        </div>
                        <div className="flex items-center gap-1 mt-2 text-emerald-600 font-medium text-sm">
                            <TrendingUp className="w-4 h-4" />
                            <span>+10% {t("owner.intelligence.predictedGrowth")}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* Active Listings (Spaces & Services) */}
                <Card className="border border-[#E2E8F0] border-t-4 border-t-[var(--role-accent)] shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{t("owner.intelligence.activeListings") || "Listări Active (Spații & Servicii)"}</CardTitle>
                        <CardDescription>{t("owner.intelligence.contributing")}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold text-[#111827] dark:text-white">
                            {data.spacesCount}
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">
                            {data.spacesOnlyCount ?? 0} {t("admin.spacesLower") || "spații"} • {data.servicesOnlyCount ?? 0} {t("service.unitPlural") || "servicii"}
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Main Chart */}
            <Card className="col-span-4 border border-[#E2E8F0] shadow-sm">
                <CardHeader>
                    <CardTitle>{t("owner.intelligence.chartTitle")}</CardTitle>
                    <CardDescription>{t("owner.intelligence.chartDesc")}</CardDescription>
                </CardHeader>
                <CardContent className="pl-0">
                    <div className="h-[400px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data.history}>
                                <defs>
                                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={roleTheme.chartFill} stopOpacity={0.75} />
                                        <stop offset="95%" stopColor={roleTheme.chartFill} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="month" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value} RON`} />
                                <Tooltip />
                                <Area type="monotone" dataKey="revenue" stroke={roleTheme.chartFill} fillOpacity={1} fill="url(#colorRevenue)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
