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
        <div className="min-h-screen bg-[#F3F8F8] text-[#1A2020] pb-20 sm:pb-8">
            {/* Hero */}
            <section className="py-12 lg:py-16 bg-gradient-to-b from-[#E6F4F4] via-[#F3F8F8] to-white border-b border-[#E2ECEC]">
                <div className="max-w-6xl mx-auto px-5 sm:px-6 text-center space-y-5">
                    <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#006F6F] text-xs font-black uppercase tracking-widest border border-[#CCE4E4] shadow-xs">
                        <Sparkles className="w-3.5 h-3.5 text-[#008080]" />
                        {t("howItWorks.badge")}
                    </span>
                    <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-gray-900">
                        {t("howItWorks.title")}
                    </h1>
                    <p className="text-sm sm:text-lg text-gray-600 max-w-3xl mx-auto leading-relaxed">
                        {t("howItWorks.subtitle")}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <a href="#owners-section">
                            <Button className="bg-[#008080] hover:bg-[#006F6F] text-white font-bold rounded-2xl px-6 h-11 shadow-md">
                                {t("howItWorks.jumpOwners")}
                                <ArrowRight className="w-4 h-4 ml-1.5" />
                            </Button>
                        </a>
                        <a href="#customers-section">
                            <Button variant="outline" className="bg-white border-[#008080]/30 text-[#006F6F] hover:bg-teal-50 font-bold rounded-2xl px-6 h-11">
                                {t("howItWorks.jumpCustomers")}
                            </Button>
                        </a>
                    </div>
                    <div className="max-w-2xl mx-auto mt-3 px-4 py-3 rounded-2xl bg-white/90 border border-[#CCE4E4] shadow-xs text-left flex items-start gap-3">
                        <img
                            src="/genie-gold.png?v=7lvl"
                            alt="MyGenie Level"
                            className="w-8 h-8 object-contain shrink-0 mt-0.5"
                        />
                        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                            <strong className="text-[#006F6F]">{t("howItWorks.genieTitle")}</strong>{" "}
                            {t("howItWorks.genieShortDesc")}
                        </p>
                    </div>
                </div>
            </section>

            {/* Section 1: For Owners & Service Providers */}
            <section id="owners-section" className="py-14 lg:py-18 bg-white border-b border-[#E2ECEC]">
                <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-10">
                    <div className="space-y-2">
                        <span className="text-xs font-black uppercase tracking-widest text-[#008080]">
                            {t("howItWorks.ownersTag")}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-gray-900">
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
                                    className="relative p-5 rounded-3xl bg-[#F7FAFA] border border-[#DDEBEB] hover:border-[#008080] transition-all shadow-xs flex flex-col gap-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="w-11 h-11 rounded-2xl bg-[#008080] text-white flex items-center justify-center shadow-sm">
                                            <step.icon className="w-5 h-5" />
                                        </div>
                                        <span className="text-xs font-black text-[#008080] bg-white px-2.5 py-1 rounded-full border border-[#CCE4E4]">
                                            {step.num}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-black text-gray-900 flex items-center gap-1.5">
                                        <span>{step.title}</span>
                                        {idx < ownerFlowSteps.length - 1 && (
                                            <ArrowRight className="w-4 h-4 text-[#008080] hidden lg:inline shrink-0" />
                                        )}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                                        {step.desc}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Interactive Earnings Prompt */}
                    <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#004D4D] via-[#006F6F] to-[#008080] text-white shadow-xl grid lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 space-y-3">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-teal-100 text-[11px] font-black uppercase tracking-wider">
                                <Clock className="w-3.5 h-3.5" />
                                MyGenie Estimator
                            </div>
                            <h3 className="text-2xl sm:text-3xl font-black leading-tight">
                                {t("howItWorks.calcHeadlinePre")}{" "}
                                <span className="text-amber-300">{idleHoursPerWeek}</span>{" "}
                                {t("howItWorks.calcHeadlineMid")}{" "}
                                <span className="text-amber-300 whitespace-nowrap">
                                    ~{estimatedMonthlyRon.toLocaleString("ro-RO")} {t("howItWorks.calcPerMonth")}
                                </span>
                            </h3>
                            <p className="text-xs sm:text-sm text-teal-100 leading-relaxed">
                                {t("howItWorks.calcNote")}
                            </p>
                            <div className="pt-2">
                                {listHref ? (
                                    <Link href={listHref}>
                                        <Button className="bg-white text-[#006F6F] hover:bg-teal-50 font-black rounded-2xl px-6 h-11 shadow-lg">
                                            {t("howItWorks.ownerCta")}
                                            <ArrowRight className="w-4 h-4 ml-1.5" />
                                        </Button>
                                    </Link>
                                ) : (
                                    <Button
                                        onClick={() => setListModalOpen(true)}
                                        className="bg-white text-[#006F6F] hover:bg-teal-50 font-black rounded-2xl px-6 h-11 shadow-lg"
                                    >
                                        {t("howItWorks.ownerCta")}
                                        <ArrowRight className="w-4 h-4 ml-1.5" />
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="lg:col-span-5 bg-white/10 backdrop-blur-md p-5 rounded-2xl border border-white/20 space-y-4">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-bold">
                                    <label htmlFor="calc-hours">{t("howItWorks.calcHoursLabel")}</label>
                                    <span className="text-amber-300 font-black">{idleHoursPerWeek} h</span>
                                </div>
                                <input
                                    id="calc-hours"
                                    type="range"
                                    min={5}
                                    max={60}
                                    step={5}
                                    value={idleHoursPerWeek}
                                    onChange={(e) => setIdleHoursPerWeek(Number(e.target.value))}
                                    className="w-full accent-amber-300 cursor-pointer"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-bold">
                                    <label htmlFor="calc-rate">{t("howItWorks.calcRateLabel")}</label>
                                    <span className="text-amber-300 font-black">{hourlyRate} RON/h</span>
                                </div>
                                <input
                                    id="calc-rate"
                                    type="range"
                                    min={25}
                                    max={300}
                                    step={5}
                                    value={hourlyRate}
                                    onChange={(e) => setHourlyRate(Number(e.target.value))}
                                    className="w-full accent-amber-300 cursor-pointer"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Owner Spaces vs Owner Services Details */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-3xl border border-[#DDEBEB] bg-[#FAFCFC] space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-teal-100 text-[#008080] flex items-center justify-center shrink-0">
                                    <Building2 className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-black text-gray-900">{t("howItWorks.ownerSpaceCardTitle")}</h3>
                            </div>
                            <ul className="space-y-2.5 text-sm text-gray-700">
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerSpacePoint1")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerSpacePoint2")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerSpacePoint3")}</span>
                                </li>
                            </ul>
                        </div>

                        <div className="p-6 rounded-3xl border border-[#DDEBEB] bg-[#FAFCFC] space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-teal-100 text-[#008080] flex items-center justify-center shrink-0">
                                    <Sparkles className="w-6 h-6" />
                                </div>
                                <h3 className="text-lg font-black text-gray-900">{t("howItWorks.ownerServiceCardTitle")}</h3>
                            </div>
                            <ul className="space-y-2.5 text-sm text-gray-700">
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerServicePoint1")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerServicePoint2")}</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <CheckCircle2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.ownerServicePoint3")}</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: For Customers */}
            <section id="customers-section" className="py-14 lg:py-18 bg-[#F3F8F8] border-b border-[#E2ECEC]">
                <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-10">
                    <div className="space-y-2">
                        <span className="text-xs font-black uppercase tracking-widest text-[#008080]">
                            {t("howItWorks.customersTag")}
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-gray-900">
                            {t("howItWorks.customersTitle")}
                        </h2>
                    </div>

                    {/* Key Customer Benefits */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-3xl bg-white border border-[#DDEBEB] shadow-sm space-y-2.5">
                            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                <ShieldCheck className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-black text-gray-900">{t("howItWorks.custFreeTitle")}</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">{t("howItWorks.custFreeDesc")}</p>
                        </div>

                        <div className="p-6 rounded-3xl bg-white border border-[#DDEBEB] shadow-sm space-y-2.5">
                            <div className="w-11 h-11 rounded-2xl bg-teal-50 text-[#008080] flex items-center justify-center">
                                <Clock className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-black text-gray-900">{t("howItWorks.custShortTitle")}</h3>
                            <p className="text-sm text-gray-600 leading-relaxed">{t("howItWorks.custShortDesc")}</p>
                        </div>
                    </div>

                    {/* Customer Booking Flows: Spaces vs Services */}
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-3xl bg-white border border-[#DDEBEB] space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                                    <Search className="w-5 h-5 text-[#008080]" />
                                    {t("howItWorks.custSpacesTitle")}
                                </h3>
                                <Link href="/explore?type=spaces" className="text-xs font-bold text-[#008080] hover:underline">
                                    {t("howItWorks.exploreSpacesCta")} &rarr;
                                </Link>
                            </div>
                            <div className="space-y-3 text-sm text-gray-700">
                                <div className="p-3 rounded-2xl bg-[#F7FAFA] border border-[#E6F0F0] flex items-start gap-2.5">
                                    <Building2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custSpacesStep1")}</span>
                                </div>
                                <div className="p-3 rounded-2xl bg-[#F7FAFA] border border-[#E6F0F0] flex items-start gap-2.5">
                                    <Users className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custSpacesStep2")}</span>
                                </div>
                                <div className="p-3 rounded-2xl bg-[#F7FAFA] border border-[#E6F0F0] flex items-start gap-2.5">
                                    <CreditCard className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custSpacesStep3")}</span>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 rounded-3xl bg-white border border-[#DDEBEB] space-y-4">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 text-[#008080]" />
                                    {t("howItWorks.custServicesTitle")}
                                </h3>
                                <Link href="/explore?type=servicii" className="text-xs font-bold text-[#008080] hover:underline">
                                    {t("howItWorks.exploreServicesCta")} &rarr;
                                </Link>
                            </div>
                            <div className="space-y-3 text-sm text-gray-700">
                                <div className="p-3 rounded-2xl bg-[#F7FAFA] border border-[#E6F0F0] flex items-start gap-2.5">
                                    <Sparkles className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custServicesStep1")}</span>
                                </div>
                                <div className="p-3 rounded-2xl bg-[#F7FAFA] border border-[#E6F0F0] flex items-start gap-2.5">
                                    <CalendarCheck2 className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custServicesStep2")}</span>
                                </div>
                                <div className="p-3 rounded-2xl bg-[#F7FAFA] border border-[#E6F0F0] flex items-start gap-2.5">
                                    <MessageSquare className="w-4 h-4 text-[#008080] shrink-0 mt-0.5" />
                                    <span>{t("howItWorks.custServicesStep3")}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Privacy & Safe Chat Banner */}
                    <div className="p-6 rounded-3xl bg-white border-2 border-[#008080]/20 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="w-11 h-11 rounded-2xl bg-teal-50 text-[#008080] flex items-center justify-center shrink-0">
                                <Lock className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-base font-black text-gray-900">{t("howItWorks.trustTitle")}</h3>
                                <p className="text-xs sm:text-sm text-gray-600">{t("howItWorks.trustDesc")}</p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2.5 shrink-0">
                            <Link href="/explore?type=spaces">
                                <Button className="bg-[#008080] hover:bg-[#006F6F] text-white font-bold rounded-xl h-10 px-5 text-xs">
                                    {t("howItWorks.exploreSpacesCta")}
                                </Button>
                            </Link>
                            <Link href="/explore?type=servicii">
                                <Button variant="outline" className="border-[#008080]/30 text-[#008080] hover:bg-teal-50 font-bold rounded-xl h-10 px-5 text-xs">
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
