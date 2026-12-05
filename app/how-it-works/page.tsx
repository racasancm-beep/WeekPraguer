"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    ArrowRight,
    Building2,
    CalendarCheck2,
    CheckCircle2,
    Clock,
    CreditCard,
    Lock,
    MessageSquare,
    PlusCircle,
    Search,
    ShieldCheck,
    Sparkles,
    Users,
    Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { useSession } from "next-auth/react";
import { ListSpaceModal } from "@/components/owner/list-space-modal";

export default function HowItWorksPage() {
    const { t } = useLanguage();
    const { data: session } = useSession();
    const [listModalOpen, setListModalOpen] = useState(false);

    // Interactive Owner Earnings Estimator
    const [idleHoursPerWeek, setIdleHoursPerWeek] = useState<number>(20);
    const [hourlyRate, setHourlyRate] = useState<number>(75);
    const estimatedMonthlyRon = idleHoursPerWeek * 4 * hourlyRate;

    const ownerFlowSteps = [
        { num: "01", title: t("howItWorks.step1"), desc: t("howItWorks.step1Desc"), icon: PlusCircle },
        { num: "02", title: t("howItWorks.step2"), desc: t("howItWorks.step2Desc"), icon: CalendarCheck2 },
        { num: "03", title: t("howItWorks.step3"), desc: t("howItWorks.step3Desc"), icon: CheckCircle2 },
        { num: "04", title: t("howItWorks.step4"), desc: t("howItWorks.step4Desc"), icon: Wallet },
    ];

    const listHref = session ? "/owner/dashboard/listings/create" : null;

    return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#111827] pb-20 sm:pb-8">
            {/* Hero */}
            <section className="py-12 lg:py-16 bg-gradient-to-b from-[#F8FAFC] via-white to-white border-b border-[#E2E8F0]">
                <div className="max-w-6xl mx-auto px-5 sm:px-6 text-center space-y-5">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[var(--role-accent)] text-xs font-black uppercase tracking-widest border border-[#CBD5E1] shadow-xs role-transition">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                        {t("howItWorks.badge")}
                    </span>
                    <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#111827]">
                        {t("howItWorks.title")}
                    </h1>
                    <p className="text-sm sm:text-lg text-[#4B5563] max-w-3xl mx-auto leading-relaxed">
                        {t("howItWorks.subtitle")}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <a href="#owners-section">
                            <Button className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-full px-6 h-11 shadow-md role-transition">
                                {t("howItWorks.jumpOwners")}
                                <ArrowRight className="w-4 h-4 ml-1.5" />
                            </Button>
                        </a>
                        <a href="#customers-section">
                            <Button variant="outline" className="bg-white border-[#CBD5E1] text-[#111827] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/40 font-bold rounded-full px-6 h-11 role-transition">
                                {t("howItWorks.jumpCustomers")}
                            </Button>
                        </a>
                    </div>
                    <div className="max-w-2xl mx-auto mt-3 px-4 py-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs text-left flex items-center gap-4">
                        <img
                            src="/genie-gold.png?v=7lvl"
                            alt="MyGenie Level"
                            className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
                        />
                        <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                            <strong className="text-[var(--role-accent)]">{t("howItWorks.genieTitle")}</strong>{" "}
                            {t("howItWorks.genieShortDesc")}
                        </p>
                    </div>
                </div>
            </section>

            {/* Section 1: For Owners & Service Providers */}
            <section id="owners-section" className="py-14 lg:py-18 bg-white border-b border-[#E2E8F0]">
                <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-10">
                    <div className="space-y-2">
                        <span className="text-xs font-black uppercase tracking-widest text-[var(--role-accent)]">
                            {t("howItWorks.ownersTag")}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111827]">
                            {t("howItWorks.ownersTitle")}
                        </h2>
                    </div>

                    {/* Visual 4-step Flow: Listezi -> Primești cereri -> Accepți -> Primești banii */}
                    <div className="space-y-4">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                            {t("howItWorks.ownersFlowTitle")}
                        </p>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {ownerFlowSteps.map((step, idx) => (
                                <div
                                    key={step.num}
                                    className="group relative p-5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[var(--role-accent)] hover:shadow-md transition-all shadow-xs flex flex-col gap-3 role-transition"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] text-[#334155] group-hover:bg-[var(--role-accent)] group-hover:text-white flex items-center justify-center shadow-xs role-transition">
                                            <step.icon className="w-5 h-5" />
                                        </div>
                                        <span className="text-xs font-black text-[#475569] bg-[#F8FAFC] px-2.5 py-1 rounded-full border border-[#E2E8F0] group-hover:border-[var(--role-accent-border)] group-hover:text-[var(--role-accent)] role-transition">
                                            {step.num}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-black text-[#111827] flex items-center gap-1.5">
                                        <span>{step.title}</span>
                                        {idx < ownerFlowSteps.length - 1 && (
                                            <ArrowRight className="w-4 h-4 text-[var(--role-accent)] hidden lg:inline shrink-0" />
                                        )}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                                        {step.desc}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Interactive Earnings Prompt */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-[#111827] border border-white/10 text-white shadow-xl grid lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 space-y-3">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#93C5FD] text-[11px] font-black uppercase tracking-wider">
                                <Clock className="w-3.5 h-3.5" />
                                MyGenie Estimator
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-black leading-tight">
                                {t("howItWorks.calcHeadlinePre")}{" "}
                                <span className="text-[#93C5FD]">{idleHoursPerWeek}</span>{" "}
                                {t("howItWorks.calcHeadlineMid")}{" "}
                                <span className="text-[#F59E0B] whitespace-nowrap">
                                    ~{estimatedMonthlyRon.toLocaleString("ro-RO")} {t("howItWorks.calcPerMonth")}
                                </span>
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                                {t("howItWorks.calcNote")}
                            </p>
                            <div className="pt-2">
                                {listHref ? (
                                    <Link href={listHref}>
                                        <Button className="bg-white text-[#111827] hover:bg-[#F8FAFC] hover:text-[var(--role-accent)] font-black rounded-full px-6 h-11 shadow-lg role-transition">
                                            {t("howItWorks.ownerCta")}
                                            <ArrowRight className="w-4 h-4 ml-1.5" />
                                        </Button>
                                    </Link>
                                ) : (
                                    <Button
                                        onClick={() => setListModalOpen(true)}
                                        className="bg-white text-[#111827] hover:bg-[#F8FAFC] hover:text-[var(--role-accent)] font-black rounded-full px-6 h-11 shadow-lg role-transition"
                                    >
                                        {t("howItWorks.ownerCta")}
                                        <ArrowRight className="w-4 h-4 ml-1.5" />
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-5 bg-white/[0.06] backdrop-blur-md p-5 rounded-2xl border border-white/15 space-y-4">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-bold">
                                    <label htmlFor="calc-hours">{t("howItWorks.calcHoursLabel")}</label>
                                    <span className="text-[#F59E0B] font-black">{idleHoursPerWeek} h</span>
                                </div>
                                <input
                                    id="calc-hours"
                                    type="range"
                                    min={5}
                                    max={60}
                                    step={5}
                                    value={idleHoursPerWeek}
                                    onChange={(e) => setIdleHoursPerWeek(Number(e.target.value))}
                                    className="w-full accent-[#F59E0B] cursor-pointer"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-bold">
                                    <label htmlFor="calc-rate">{t("howItWorks.calcRateLabel")}</label>
                                    <span className="text-[#93C5FD] font-black">{hourlyRate} RON/h</span>
                                </div>
                                <input
                                    id="calc-rate"
                                    type="range"
                                    min={25}
                                    max={300}
                                    step={5}
                                    value={hourlyRate}
                                    onChange={(e) => setHourlyRate(Number(e.target.value))}
                                    className="w-full accent-[#F59E0B] cursor-pointer"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Owner Spaces vs Owner Services Details */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] text-[var(--role-accent)] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                                    <Building2 className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-black text-[#111827]">{t("howItWorks.ownerSpaceCardTitle")}</h3>
                            </div>
                            <ul className="space-y-2.5 text-sm text-[#4B5563]">
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerSpacePoint1")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerSpacePoint2")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerSpacePoint3")}</span>
                                </li>
                            </ul>
                        </div>

                        <div className="p-6 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] text-[var(--role-accent)] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                                    <Sparkles className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-black text-[#111827]">{t("howItWorks.ownerServiceCardTitle")}</h3>
                            </div>
                            <ul className="space-y-2.5 text-sm text-[#4B5563]">
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerServicePoint1")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerServicePoint2")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerServicePoint3")}</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: For Customers */}
            <section id="customers-section" className="py-14 lg:py-18 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-10">
                    <div className="space-y-2">
                        <span className="text-xs font-black uppercase tracking-widest text-[var(--role-accent)]">
                            {t("howItWorks.customersTag")}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#111827]">
                            {t("howItWorks.customersTitle")}
                        </h2>
                    </div>

                    {/* Key Customer Benefits */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-2.5">
                            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                <ShieldCheck className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-black text-[#111827]">{t("howItWorks.custFreeTitle")}</h3>
                            <p className="text-sm text-[#4B5563] leading-relaxed">{t("howItWorks.custFreeDesc")}</p>
                        </div>

                        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-2.5">
                            <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] text-[var(--role-accent)] flex items-center justify-center">
                                <Clock className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-black text-[#111827]">{t("howItWorks.custShortTitle")}</h3>
                            <p className="text-sm text-[#4B5563] leading-relaxed">{t("howItWorks.custShortDesc")}</p>
                        </div>
                    </div>

                    {/* Customer Booking Flows: Spaces vs Services */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-lg font-black text-[#111827] flex items-center gap-2">
                                    <Search className="w-5 h-5 text-[var(--role-accent)]" />
                                    {t("howItWorks.custSpacesTitle")}
                                </h3>
                                <Link href="/explore?type=spaces" className="text-xs font-bold text-[var(--role-accent)] hover:underline">
                                    {t("howItWorks.exploreSpacesCta")} &rarr;
                                </Link>
                            </div>
                            <div className="space-y-3 text-sm text-[#4B5563]">
                                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5">
                                    <Building2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custSpacesStep1")}</span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5">
                                    <Users className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custSpacesStep2")}</span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5">
                                    <CreditCard className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custSpacesStep3")}</span>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-lg font-black text-[#111827] flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 text-[var(--role-accent)]" />
                                    {t("howItWorks.custServicesTitle")}
                                </h3>
                                <Link href="/explore?type=servicii" className="text-xs font-bold text-[var(--role-accent)] hover:underline">
                                    {t("howItWorks.exploreServicesCta")} &rarr;
                                </Link>
                            </div>
                            <div className="space-y-3 text-sm text-[#4B5563]">
                                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5">
                                    <Sparkles className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custServicesStep1")}</span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5">
                                    <CalendarCheck2 className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custServicesStep2")}</span>
                                </div>
                                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5">
                                    <MessageSquare className="w-4 h-4 text-[var(--role-accent)] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custServicesStep3")}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Privacy & Safe Chat Banner */}
                    <div className="p-6 rounded-2xl bg-white border border-[#CBD5E1] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] text-[var(--role-accent)] flex items-center justify-center shrink-0">
                                <Lock className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-base font-black text-[#111827]">{t("howItWorks.trustTitle")}</h3>
                                <p className="text-xs sm:text-sm text-[#4B5563]">{t("howItWorks.trustDesc")}</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2.5 shrink-0">
                            <Link href="/explore?type=spaces">
                                <Button className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-full h-10 px-5 text-xs role-transition">
                                    {t("howItWorks.exploreSpacesCta")}
                                </Button>
                            </Link>
                            <Link href="/explore?type=servicii">
                                <Button variant="outline" className="border-[#CBD5E1] text-[#111827] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/40 font-bold rounded-full h-10 px-5 text-xs role-transition">
                                    {t("howItWorks.exploreServicesCta")}
                                </Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            <ListSpaceModal open={listModalOpen} onOpenChange={setListModalOpen} />
        </div>
    );
}
