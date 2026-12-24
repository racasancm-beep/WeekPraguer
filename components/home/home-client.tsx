"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    Sparkles,
    ArrowRight,
    CheckCircle2,
    Clock,
    Star,
    Utensils,
    Laptop,
    Camera,
    Music,
    Building2,
    Dumbbell,
    Sun,
    PartyPopper,
    Heart,
    Mic,
    Projector,
    Shield,
    Palette,
    Users,
    BedDouble,
    Trophy,
    Home,
    LayoutGrid,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { useSession } from "next-auth/react";
import { ListSpaceModal } from "@/components/owner/list-space-modal";
import { PublicChatWidget } from "@/components/support/public-chat-widget";
import { AnytimeCitiesShowcase } from "@/components/home/anytime-cities-showcase";
import { CinematicHero } from "@/components/home/cinematic-hero";
import { FooterNewsletter } from "@/components/home/footer-newsletter";
import { MyGenieBrand } from "@/components/brand/mygenie-brand";
import type { TopCategoriesPayload, TopCityItem } from "@/lib/categories-data";

const DEFAULT_TOP_CITIES: TopCityItem[] = [
    { name: "București", count: 0, spaces: [] },
    { name: "Cluj-Napoca", count: 0, spaces: [] },
    { name: "Timișoara", count: 0, spaces: [] },
    { name: "Iași", count: 0, spaces: [] },
    { name: "Brașov", count: 0, spaces: [] },
];

export function HomeClient({ initialData }: { initialData: TopCategoriesPayload }) {
    const router = useRouter();
    const { t, translateCategory } = useLanguage();
    const { data: session } = useSession();
    const [listSpaceModalOpen, setListSpaceModalOpen] = useState(false);
    const [activatedCardKey, setActivatedCardKey] = useState<string | null>(null);

    const topCities =
        initialData.topCities.length > 0 ? initialData.topCities.slice(0, 5) : DEFAULT_TOP_CITIES;
    const totalActiveSpaces = initialData.totalActiveSpaces;
    const topSpaceCategories = initialData.spaceCategories;
    const topServiceCategories = initialData.serviceCategories;
    const categoriesLoading = false;

    const userRole = (session?.user as any)?.role;
    const isOwnerOrAdmin = userRole === "OWNER" || userRole === "SERVICE_OWNER" || userRole === "ADMIN";
    const handleListSpaceClick = () => {
        if (isOwnerOrAdmin) {
            router.push("/owner/dashboard/listings/create");
        } else {
            setListSpaceModalOpen(true);
        }
    };

    const handleSearch = (city: string) => {
        const cityToSearch = city.trim();
        if (cityToSearch) {
            router.push(`/explore?type=spaces&city=${encodeURIComponent(cityToSearch)}`);
        } else {
            router.push("/explore?type=spaces");
        }
    };

    const SPACE_CAT_META: Record<string, { labelKey: string; descKey: string; icon: any }> = {
        cocina: { labelKey: "cat.kitchens", descKey: "cat.kitchens.desc", icon: Utensils },
        coworking: { labelKey: "cat.coworking", descKey: "cat.coworking.desc", icon: Laptop },
        estudio: { labelKey: "cat.studios", descKey: "cat.studios.desc", icon: Camera },
        sala: { labelKey: "catOpt.sala", descKey: "cat.defaultDesc", icon: PartyPopper },
        gimnasio: { labelKey: "catOpt.gimnasio", descKey: "cat.defaultDesc", icon: Dumbbell },
        terraza: { labelKey: "catOpt.terraza", descKey: "cat.defaultDesc", icon: Sun },
        eventos: { labelKey: "catOpt.eventos", descKey: "cat.defaultDesc", icon: Music },
        yoga: { labelKey: "catOpt.yoga", descKey: "cat.defaultDesc", icon: Heart },
        fotografia: { labelKey: "catOpt.fotografia", descKey: "cat.defaultDesc", icon: Camera },
        taller: { labelKey: "catOpt.taller", descKey: "cat.defaultDesc", icon: Palette },
        hotel: { labelKey: "catOpt.hotel", descKey: "cat.defaultDesc", icon: BedDouble },
        sports_ground: { labelKey: "catOpt.sports_ground", descKey: "cat.defaultDesc", icon: Trophy },
        house_swap: { labelKey: "catOpt.house_swap", descKey: "cat.defaultDesc", icon: Home },
        others: { labelKey: "catOpt.others", descKey: "cat.defaultDesc", icon: LayoutGrid },
    };

    const SERVICE_CAT_META: Record<string, { labelKey: string; descKey: string; icon: any }> = {
        curatenie: { labelKey: "services.cleaning", descKey: "services.cleaning.desc", icon: Sparkles },
        catering: { labelKey: "services.catering", descKey: "services.catering.desc", icon: Utensils },
        echipamente: { labelKey: "services.tech", descKey: "services.tech.desc", icon: Laptop },
        fotografie: { labelKey: "srvOpt.fotografie", descKey: "services.defaultDesc", icon: Camera },
        sonorizare: { labelKey: "srvOpt.sonorizare", descKey: "services.defaultDesc", icon: Mic },
        proiectoare: { labelKey: "srvOpt.proiectoare", descKey: "services.defaultDesc", icon: Projector },
        asistenta: { labelKey: "services.tech", descKey: "services.tech.desc", icon: Laptop },
        securitate: { labelKey: "srvOpt.securitate", descKey: "services.defaultDesc", icon: Shield },
        bar: { labelKey: "srvOpt.bar", descKey: "services.defaultDesc", icon: Utensils },
        decor: { labelKey: "srvOpt.decor", descKey: "services.defaultDesc", icon: Palette },
        hostess: { labelKey: "srvOpt.hostess", descKey: "services.defaultDesc", icon: Users },
    };

    const stripNumberPrefix = (str: string) => str.replace(/^\d+\.\s*/, "");

    const POPULAR_CATEGORIES = topSpaceCategories.map((item) => {
        const meta = SPACE_CAT_META[item.id];
        const label = meta ? t(meta.labelKey) : (translateCategory(item.rawCategory) || item.rawCategory);
        const desc = meta ? t(meta.descKey) : t("cat.defaultDesc");
        return {
            id: item.id,
            label,
            desc,
            icon: meta?.icon || Building2,
            count: `${item.count} ${item.count === 1 ? t("space.unitSingular") : t("spaces.count")}`,
        };
    });

    const POPULAR_SERVICES = topServiceCategories.map((item) => {
        const meta = SERVICE_CAT_META[item.id];
        const rawLabel = meta ? t(meta.labelKey) : (translateCategory(item.rawCategory) || item.rawCategory);
        const label = stripNumberPrefix(rawLabel);
        const desc = meta ? t(meta.descKey) : t("services.defaultDesc");
        return {
            id: item.id,
            label,
            desc,
            icon: meta?.icon || Sparkles,
            count: `${item.count} ${item.count === 1 ? t("service.unitSingular") : t("services.count")}`,
        };
    });

    const heroSubtitle =
        totalActiveSpaces !== null
            ? t("hero.subtitleDynamic").replace("{count}", String(totalActiveSpaces))
            : t("hero.subtitleFallback");
    const verifiedText =
        totalActiveSpaces !== null
            ? t("hero.verifiedDynamic").replace("{count}", String(totalActiveSpaces))
            : t("hero.verifiedFallback");

    return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#111827] selection:bg-[var(--role-accent-tint)]">
            {/* Full-Screen Cinematic Hero Section */}
            <main>
                <CinematicHero onListSpaceClick={handleListSpaceClick} />

                {/* Full-Width "Anytime, Anywhere" Top 5 Cities & Top-Rented Spaces Showcase */}
                <AnytimeCitiesShowcase
                    cities={topCities}
                    loading={categoriesLoading}
                    onSearchCity={handleSearch}
                />

                {/* Categorii de spații (Compact display + Symbol colored ONLY when activated by user) */}
                <section className="py-10 sm:py-12 bg-white border-y border-[#E2E8F0]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-5 sm:mb-6 gap-3">
                            <div>
                                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#111827]">
                                    {t("cat.title")}
                                </h2>
                                <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-2xl leading-relaxed">
                                    {t("cat.subtitle")}
                                </p>
                            </div>
                            <Link href="/explore" className="text-xs sm:text-sm font-bold text-[var(--role-accent)] hover:opacity-80 flex items-center gap-1 shrink-0 role-transition">
                                {t("cat.viewAll")} <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                            {POPULAR_CATEGORIES.map((cat) => {
                                const cardKey = `space-${cat.id}`;
                                const isActivated = activatedCardKey === cardKey;
                                return (
                                    <Link
                                        key={cat.id}
                                        href={`/explore?type=spaces&category=${encodeURIComponent(cat.id)}`}
                                        data-category-card={cardKey}
                                        onMouseDown={() => setActivatedCardKey(cardKey)}
                                        onTouchStart={() => setActivatedCardKey(cardKey)}
                                        onFocus={() => setActivatedCardKey(cardKey)}
                                        onBlur={() => setActivatedCardKey((prev) => (prev === cardKey ? null : prev))}
                                        className={`group p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 bg-white flex items-start gap-3.5 focus-visible:outline-none ${
                                            isActivated
                                                ? "border-[var(--role-accent)] shadow-md"
                                                : "border-[#CBD5E1]/80 hover:border-[var(--role-accent)] hover:shadow-md focus-visible:border-[var(--role-accent)]"
                                        }`}
                                    >
                                        <div
                                            data-category-symbol="true"
                                            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-300 shrink-0 ${
                                                isActivated
                                                    ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)] shadow-sm"
                                                    : "bg-[#F1F5F9] text-[#4B5563] border-[#E2E8F0] group-hover:bg-[var(--role-accent)] group-hover:text-white group-hover:border-[var(--role-accent)] group-focus-visible:bg-[var(--role-accent)] group-focus-visible:text-white group-focus-visible:border-[var(--role-accent)] group-active:bg-[var(--role-accent)] group-active:text-white"
                                            }`}
                                        >
                                            <cat.icon className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3
                                                    className={`text-sm sm:text-[15px] font-bold transition-colors truncate ${
                                                        isActivated
                                                            ? "text-[var(--role-accent)]"
                                                            : "text-[#111827] group-hover:text-[var(--role-accent)] group-focus-visible:text-[var(--role-accent)]"
                                                    }`}
                                                >
                                                    {cat.label}
                                                </h3>
                                                <span
                                                    className={`text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 transition-colors ${
                                                        isActivated
                                                            ? "bg-[var(--role-accent-tint)] text-[var(--role-accent)]"
                                                            : "bg-[#F1F5F9] text-[#4B5563] group-hover:bg-[var(--role-accent-tint)] group-hover:text-[var(--role-accent)]"
                                                    }`}
                                                >
                                                    {cat.count}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 font-normal leading-snug line-clamp-2 mt-1">
                                                {cat.desc}
                                            </p>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Servicii (Compact display + Symbol colored ONLY when activated by user) */}
                <section className="py-10 sm:py-12 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-5 sm:mb-6 gap-3">
                            <div>
                                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#111827]">
                                    {t("services.title")}
                                </h2>
                                <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-2xl leading-relaxed">
                                    {t("services.subtitle")}
                                </p>
                                <span className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-0.5 rounded-full bg-[var(--role-accent-tint)] border border-[var(--role-accent-border)] text-[var(--role-accent)] text-[11px] font-bold role-transition">
                                    <Sparkles className="w-3 h-3 text-[var(--role-accent)] shrink-0" />
                                    <span>{t("services.flexibilityHighlight")}</span>
                                </span>
                            </div>
                            <Link href="/explore?type=servicii" className="text-xs sm:text-sm font-bold text-[var(--role-accent)] hover:opacity-80 flex items-center gap-1 shrink-0 role-transition">
                                {t("services.viewAll")} <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </Link>
                        </div>

                        {/* Top Service Categories dynamically ranked by listing count */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                            {POPULAR_SERVICES.map((serv) => {
                                const cardKey = `service-${serv.id}`;
                                const isActivated = activatedCardKey === cardKey;
                                return (
                                    <Link
                                        key={serv.id}
                                        href={`/explore?type=servicii&category=${encodeURIComponent(serv.id)}`}
                                        data-category-card={cardKey}
                                        onMouseDown={() => setActivatedCardKey(cardKey)}
                                        onTouchStart={() => setActivatedCardKey(cardKey)}
                                        onFocus={() => setActivatedCardKey(cardKey)}
                                        onBlur={() => setActivatedCardKey((prev) => (prev === cardKey ? null : prev))}
                                        className={`group p-3.5 sm:p-4 rounded-2xl border transition-all duration-200 bg-white flex items-start gap-3.5 focus-visible:outline-none ${
                                            isActivated
                                                ? "border-[var(--role-accent)] shadow-md"
                                                : "border-[#CBD5E1]/80 hover:border-[var(--role-accent)] hover:shadow-md focus-visible:border-[var(--role-accent)]"
                                        }`}
                                    >
                                        <div
                                            data-category-symbol="true"
                                            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-300 shrink-0 ${
                                                isActivated
                                                    ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)] shadow-sm"
                                                    : "bg-[#F1F5F9] text-[#4B5563] border-[#E2E8F0] group-hover:bg-[var(--role-accent)] group-hover:text-white group-hover:border-[var(--role-accent)] group-focus-visible:bg-[var(--role-accent)] group-focus-visible:text-white group-focus-visible:border-[var(--role-accent)] group-active:bg-[var(--role-accent)] group-active:text-white"
                                            }`}
                                        >
                                            <serv.icon className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3
                                                    className={`text-sm sm:text-[15px] font-bold transition-colors truncate ${
                                                        isActivated
                                                            ? "text-[var(--role-accent)]"
                                                            : "text-[#111827] group-hover:text-[var(--role-accent)] group-focus-visible:text-[var(--role-accent)]"
                                                    }`}
                                                >
                                                    {serv.label}
                                                </h3>
                                                <span
                                                    className={`text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 transition-colors ${
                                                        isActivated
                                                            ? "bg-[var(--role-accent-tint)] text-[var(--role-accent)]"
                                                            : "bg-[#F1F5F9] text-[#4B5563] group-hover:bg-[var(--role-accent-tint)] group-hover:text-[var(--role-accent)]"
                                                    }`}
                                                >
                                                    {serv.count}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 font-normal leading-snug line-clamp-2 mt-1">
                                                {serv.desc}
                                            </p>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Host CTA */}
                <section className="py-14 sm:py-24 bg-gradient-to-r from-[#111827] via-[#172540] to-[var(--role-rail-bg)] text-white relative overflow-hidden role-transition">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
                        <div className="space-y-5 sm:space-y-6">
                            <span className="text-xs font-black uppercase tracking-widest text-[#93C5FD]">
                                {t("host.badge")}
                            </span>
                            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight">
                                {t("host.title")}
                            </h2>
                            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
                                {t("host.subtitle")}
                            </p>
                            <div className="flex gap-4 pt-2">
                                <Button
                                    size="lg"
                                    onClick={handleListSpaceClick}
                                    className="bg-white text-[#111827] hover:bg-[#F8FAFC] font-bold rounded-2xl px-6 sm:px-8 h-12 sm:h-14 shadow-lg shadow-black/20"
                                >
                                    {t("host.button")}
                                    <ArrowRight className="ml-2 w-4 h-4" />
                                </Button>
                            </div>

                            <ListSpaceModal
                                open={listSpaceModalOpen}
                                onOpenChange={setListSpaceModalOpen}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:gap-6">
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-[#93C5FD] mb-1 sm:mb-2">{t("host.stat1.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat1.label")}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-[#93C5FD] mb-1 sm:mb-2">{t("host.stat2.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat2.label")}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-[#93C5FD] mb-1 sm:mb-2">{t("host.stat3.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat3.label")}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-md p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-white/15">
                                <div className="text-2xl sm:text-3xl font-black text-[#93C5FD] mb-1 sm:mb-2">{t("host.stat4.val")}</div>
                                <div className="text-xs sm:text-sm font-semibold">{t("host.stat4.label")}</div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="bg-[#111827] py-12 pb-20 sm:py-16 text-white border-t border-slate-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
                    <div className="space-y-4">
                        <Link href="/" className="inline-flex items-center">
                            <MyGenieBrand
                                variant="split"
                                tone="dark"
                                size="md"
                                wordmarkClassName="text-xl font-black"
                            />
                        </Link>
                        <p className="text-xs text-gray-400 leading-relaxed">
                            {t("footer.desc")}
                        </p>
                    </div>

                    <div className="lg:justify-self-center">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#93C5FD] mb-4">{t("footer.legal")}</h4>
                        <ul className="space-y-2 text-xs text-gray-400">
                            <li><Link href="/privacy" className="hover:text-white">{t("footer.privacy")}</Link></li>
                            <li><Link href="/cookies" className="hover:text-white">{t("nav.cookiesPolicy")}</Link></li>
                            <li><Link href="/terms" className="hover:text-white">{t("footer.terms")}</Link></li>
                            <li><Link href="/gdpr" className="hover:text-white">{t("footer.gdpr")}</Link></li>
                        </ul>
                    </div>

                    <div>
                        <FooterNewsletter />
                    </div>

                    <div className="flex flex-col items-start lg:items-end">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#93C5FD] mb-4">{t("footer.authorities")}</h4>
                        <div className="flex items-center gap-5 flex-wrap md:justify-end">
                            <a
                                href="https://anpc.ro/"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="ANPC - Autoritatea Națională pentru Protecția Consumatorilor"
                                title="ANPC - Autoritatea Națională pentru Protecția Consumatorilor"
                                className="inline-flex items-center justify-center bg-transparent opacity-95 hover:opacity-100 transition-transform hover:scale-105"
                            >
                                <img
                                    src="/anpc-logo.png?v=dark"
                                    alt="ANPC - Te respectă"
                                    className="h-11 sm:h-12 w-auto object-contain"
                                />
                            </a>
                            <a
                                href="https://consumer-redress.ec.europa.eu/index_ro"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="European Commission - Consumer Redress in the EU"
                                title="European Commission - Consumer Redress in the EU"
                                className="inline-flex items-center justify-center bg-transparent opacity-95 hover:opacity-100 transition-transform hover:scale-105"
                            >
                                <img
                                    src="/ec-logo.png?v=dark"
                                    alt="European Commission - Consumer Redress"
                                    className="h-11 sm:h-12 w-auto object-contain"
                                />
                            </a>
                        </div>
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 mt-10 border-t border-slate-800/80 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-400">
                    <p>&copy; {new Date().getFullYear()} MyGenie. {t("footer.rights")}</p>
                    <p>{t("footer.tagline")}</p>
                </div>
            </footer>

            {/* Public Support & Fraud Report Chat for Users/Visitors */}
            <PublicChatWidget />
        </div>
    );
}
