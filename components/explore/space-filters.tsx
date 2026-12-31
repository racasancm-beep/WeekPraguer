"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
    Sparkles,
    Building2,
    SlidersHorizontal,
    ChevronDown,
    ChevronUp,
    Zap,
    Clock,
    Check,
    Search,
    Users,
    Banknote,
    Map as MapIcon,
    X,
    ArrowUpDown,
    LayoutGrid,
    Utensils,
    Briefcase,
    Camera,
    Presentation,
    Dumbbell,
    Sun,
    PartyPopper,
    Heart,
    Wrench,
    BedDouble,
    Trophy,
    Home,
    MoreHorizontal,
    Volume2,
    Monitor,
    ShieldCheck,
    Wine,
    Palette,
    UserCheck,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { AmenityCategoryGroup, buildCategorizedAmenities } from "@/lib/amenities-utils";
import { ExploreHeader } from "./explore-header";

const SPACE_CATEGORY_KEYS = [
    { id: "", key: "catOpt.all", icon: LayoutGrid },
    { id: "coworking", key: "catOpt.coworking", icon: Briefcase },
    { id: "sala", key: "catOpt.sala", icon: Presentation },
    { id: "eventos", key: "catOpt.eventos", icon: PartyPopper },
    { id: "estudio", key: "catOpt.estudio", icon: Camera },
    { id: "cocina", key: "catOpt.cocina", icon: Utensils },
    { id: "gimnasio", key: "catOpt.gimnasio", icon: Dumbbell },
    { id: "terraza", key: "catOpt.terraza", icon: Sun },
    { id: "yoga", key: "catOpt.yoga", icon: Heart },
    { id: "fotografía", key: "catOpt.fotografia", icon: Camera },
    { id: "taller", key: "catOpt.taller", icon: Wrench },
    { id: "hotel", key: "catOpt.hotel", icon: BedDouble },
    { id: "sports_ground", key: "catOpt.sports_ground", icon: Trophy },
    { id: "house_swap", key: "catOpt.house_swap", icon: Home },
    { id: "others", key: "catOpt.others", icon: MoreHorizontal },
];

const TOP_SERVICES_KEYS = [
    { id: "", key: "srvOpt.all", icon: LayoutGrid },
    { id: "curatenie", key: "srvOpt.curatenie", icon: Sparkles },
    { id: "catering", key: "srvOpt.catering", icon: Utensils },
    { id: "fotografie", key: "srvOpt.fotografie", icon: Camera },
    { id: "sonorizare", key: "srvOpt.sonorizare", icon: Volume2 },
    { id: "proiectoare", key: "srvOpt.proiectoare", icon: Monitor },
    { id: "asistenta", key: "srvOpt.asistenta", icon: Wrench },
    { id: "securitate", key: "srvOpt.securitate", icon: ShieldCheck },
    { id: "bar", key: "srvOpt.bar", icon: Wine },
    { id: "decor", key: "srvOpt.decor", icon: Palette },
    { id: "hostess", key: "srvOpt.hostess", icon: UserCheck },
];

type OpenPopover = null | "city" | "bookingMode" | "capacity" | "price" | "amenities";

interface SpaceFiltersProps {
    initialType?: string;
    initialCategory?: string;
    initialQuery?: string;
    initialCity?: string;
    topSpaceCities?: string[];
    topServiceCities?: string[];
    amenityCategories?: AmenityCategoryGroup[];
    resultsCount?: number;
    showMap?: boolean;
    onToggleMap?: () => void;
    onMobileDrawerChange?: (open: boolean) => void;
}

const MAX_PRICE_LIMIT = 1000;

export function SpaceFilters({
    initialType,
    initialCategory,
    initialQuery,
    initialCity,
    topSpaceCities = [],
    topServiceCities = [],
    amenityCategories,
    resultsCount = 0,
    showMap = false,
    onToggleMap,
    onMobileDrawerChange,
}: SpaceFiltersProps = {}) {
    const { t, translateAmenity } = useLanguage();
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();

    const currentType = searchParams.get("type") || initialType;
    const currentQ = searchParams.get("q") || initialQuery;
    const isServiceMode =
        currentType === "servicii" ||
        currentType === "services" ||
        currentType === "SERVICE" ||
        searchParams.get("category") === "servicii" ||
        (currentQ && currentQ.toLowerCase() === "servicii");

    const parseMaxPrice = (raw: string | null) => {
        const n = raw ? parseInt(raw, 10) : NaN;
        if (!Number.isFinite(n) || n <= 0) return MAX_PRICE_LIMIT;
        return Math.min(MAX_PRICE_LIMIT, n);
    };

    const [city, setCity] = useState(searchParams.get("city") || initialCity || "");
    const [category, setCategory] = useState(searchParams.get("category") || initialCategory || "");
    const [bookingMode, setBookingMode] = useState(searchParams.get("bookingMode") || "");
    const [priceRange, setPriceRange] = useState([0, parseMaxPrice(searchParams.get("maxPrice"))]);
    const [sort, setSort] = useState(searchParams.get("sort") || "");
    const [capacity, setCapacity] = useState(searchParams.get("capacity") || "");
    const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
        searchParams.get("amenities")?.split(",").filter(Boolean) || []
    );

    const [mounted, setMounted] = useState(false);
    const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const barRef = useRef<HTMLDivElement>(null);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        onMobileDrawerChange?.(mobileDrawerOpen);
        if (mobileDrawerOpen) {
            const prevOverflow = document.body.style.overflow;
            document.body.style.overflow = "hidden";
            return () => {
                document.body.style.overflow = prevOverflow;
            };
        }
    }, [mobileDrawerOpen, onMobileDrawerChange]);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (barRef.current && !barRef.current.contains(e.target as Node)) {
                setOpenPopover(null);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);

    useEffect(() => {
        setCity(searchParams.get("city") || "");
        setCategory(searchParams.get("category") || "");
        setBookingMode(searchParams.get("bookingMode") || "");
        setPriceRange([0, parseMaxPrice(searchParams.get("maxPrice"))]);
        setSort(searchParams.get("sort") || "");
        setCapacity(searchParams.get("capacity") || "");
        setSelectedAmenities(searchParams.get("amenities")?.split(",").filter(Boolean) || []);
    }, [searchParams]);

    const pushUpdatedParams = (updates: Record<string, string | null>) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set("type", isServiceMode ? "servicii" : "spaces");
        Object.entries(updates).forEach(([key, val]) => {
            if (val === null || val === "") params.delete(key);
            else params.set(key, val);
        });
        router.push(`${pathname}?${params.toString()}`);
    };

    const setMode = (mode: "spaces" | "services") => {
        const params = new URLSearchParams(searchParams.toString());
        if (mode === "services") {
            params.set("type", "servicii");
            params.delete("category");
            params.delete("amenities");
            params.delete("capacity");
            setSelectedAmenities([]);
            setCapacity("");
            if (params.get("q")?.toLowerCase() === "servicii") params.delete("q");
        } else {
            params.set("type", "spaces");
            params.delete("category");
        }
        setCategory("");
        setOpenPopover(null);
        router.push(`${pathname}?${params.toString()}`);
    };

    const applyCity = (nextCity: string) => {
        const trimmed = nextCity.trim();
        setCity(trimmed);
        const params = new URLSearchParams(searchParams.toString());
        params.set("type", isServiceMode ? "servicii" : "spaces");
        if (trimmed) {
            params.set("city", trimmed);
            params.delete("lat");
            params.delete("lng");
        } else {
            params.delete("city");
        }
        setOpenPopover(null);
        router.push(`${pathname}?${params.toString()}`);
    };

    const applyFilters = () => {
        const params = new URLSearchParams();
        if (bookingMode) params.set("bookingMode", bookingMode);
        if (city.trim()) {
            params.set("city", city.trim());
            params.delete("lat");
            params.delete("lng");
        } else {
            if (searchParams.get("lat")) params.set("lat", searchParams.get("lat")!);
            if (searchParams.get("lng")) params.set("lng", searchParams.get("lng")!);
        }
        if (category) params.set("category", category);
        params.set("type", isServiceMode ? "servicii" : "spaces");
        if (priceRange[1] < MAX_PRICE_LIMIT) params.set("maxPrice", priceRange[1].toString());
        if (!isServiceMode && capacity) params.set("capacity", capacity);
        if (sort) params.set("sort", sort);
        if (!isServiceMode && selectedAmenities.length > 0) params.set("amenities", selectedAmenities.join(","));

        setOpenPopover(null);
        setMobileDrawerOpen(false);
        router.push(`${pathname}?${params.toString()}`);
    };

    const clearFilters = () => {
        setBookingMode("");
        setCity("");
        setCategory("");
        setPriceRange([0, MAX_PRICE_LIMIT]);
        setSort("");
        setCapacity("");
        setSelectedAmenities([]);
        setOpenPopover(null);
        setMobileDrawerOpen(false);
        router.push(isServiceMode ? `${pathname}?type=servicii` : `${pathname}?type=spaces`);
    };

    const availableTopCities = isServiceMode
        ? (topServiceCities && topServiceCities.length > 0 ? topServiceCities : ["Berlin", "Iași"])
        : (topSpaceCities && topSpaceCities.length > 0 ? topSpaceCities : ["București", "Constanța", "Brașov", "Prague", "Corbeanca"]);

    const categoryItems = isServiceMode ? TOP_SERVICES_KEYS : SPACE_CATEGORY_KEYS;
    const resolvedAmenityGroups =
        amenityCategories && amenityCategories.length > 0
            ? amenityCategories
            : buildCategorizedAmenities([]);

    const urlCity = mounted ? (searchParams.get("city") || "") : "";
    const urlBookingMode = mounted ? (searchParams.get("bookingMode") || "") : "";
    const urlCapacity = mounted && !isServiceMode ? (searchParams.get("capacity") || "") : "";
    const urlMaxPrice = mounted ? parseMaxPrice(searchParams.get("maxPrice")) : MAX_PRICE_LIMIT;
    const urlAmenities = mounted && !isServiceMode ? (searchParams.get("amenities")?.split(",").filter(Boolean) || []) : [];

    const activeFilterCount = mounted
        ? [
              urlCity,
              category,
              urlBookingMode,
              urlCapacity,
              sort,
              urlMaxPrice < MAX_PRICE_LIMIT ? "p" : "",
              urlAmenities.length > 0 ? "a" : "",
          ].filter(Boolean).length
        : 0;

    const bookingTypeLabel =
        bookingMode === "INSTANT_BOOK"
            ? t("bookingMode.filterInstantOnly") || "Doar Rezervare Instant"
            : bookingMode === "REQUEST_APPROVAL"
            ? t("bookingMode.filterRequestOnly") || "Cu aprobare proprietar"
            : t("bookingMode.filterLabel") || "Tip Rezervare";

    return (
        <div ref={barRef} className="space-y-3.5 relative z-30">
            {/* Option 2: Smoked Architectural Glass Ribbon (Warm Sunset Studio Header + Horizontal Liquid Glass Bars) */}
            <div className="relative rounded-[28px] px-3.5 sm:px-6 pt-5 pb-5 shadow-[0_22px_50px_-18px_rgba(15,23,42,0.38)] border border-white/30">
                {/* Clipped background layer so popovers inside remain overflow-visible */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[28px] overflow-hidden"
                >
                    <div className="absolute inset-0 bg-gradient-to-br from-[#2B2420] via-[#4A3B31] to-[#1D3B3F]" />
                    <div
                        className="absolute -inset-4 bg-cover bg-center scale-105 blur-[4px] opacity-85"
                        style={{
                            backgroundImage:
                                "url('https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=2000&q=80')",
                        }}
                    />
                    <div
                        className="absolute inset-0"
                        style={{
                            background:
                                "linear-gradient(120deg, rgba(24, 21, 20, 0.62) 0%, rgba(74, 52, 36, 0.42) 48%, rgba(15, 62, 68, 0.56) 100%)",
                        }}
                    />
                    <div
                        className="absolute inset-0"
                        style={{
                            background:
                                "radial-gradient(circle at 78% 18%, rgba(251, 191, 114, 0.32) 0%, rgba(251, 191, 114, 0) 55%)",
                        }}
                    />
                    {/* Top specular hairline edge */}
                    <div className="absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/75 to-transparent" />
                </div>

                <div className="relative z-10 space-y-3">
                    <ExploreHeader
                        variant="glass-ribbon"
                        isServiceMode={Boolean(isServiceMode)}
                        count={resultsCount}
                    />

                    {/* Row 1: Full-Width Horizontal Smoked Liquid Glass Category Strip */}
                    <div className="liquid-glass-smoked-bar rounded-2xl p-1.5">
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {categoryItems.map((c) => {
                                const Icon = c.icon;
                                const isActive = category === c.id;
                                return (
                                    <button
                                        key={c.id || "all"}
                                        type="button"
                                        onClick={() => {
                                            setCategory(c.id);
                                            pushUpdatedParams({ category: c.id || null });
                                        }}
                                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs whitespace-nowrap shrink-0 transition-all duration-200 ${
                                            isActive
                                                ? "liquid-glass-smoked-pill-active text-white font-extrabold"
                                                : "text-white/85 font-semibold border border-transparent hover:bg-white/12 hover:border-white/25 hover:text-white"
                                        }`}
                                    >
                                        <Icon
                                            className={`w-3.5 h-3.5 shrink-0 ${
                                                isActive ? "text-white" : "text-white/70"
                                            }`}
                                        />
                                        <span>{t(c.key)}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Row 2: Unified Compact Horizontal Smoked Liquid Glass Filter Bar */}
                    <div className="liquid-glass-smoked-bar rounded-2xl p-2">
                        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
                            {/* Spaces / Services Segmented Switch */}
                            <div className="flex bg-black/25 backdrop-blur-md p-1 rounded-xl text-xs font-bold border border-white/25 shrink-0 w-full sm:w-auto">
                                <button
                                    type="button"
                                    onClick={() => setMode("spaces")}
                                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all duration-200 ${
                                        !isServiceMode
                                            ? "liquid-glass-smoked-pill-active text-white font-black"
                                            : "text-white/80 hover:text-white border border-transparent"
                                    }`}
                                >
                                    <Building2 className="w-3.5 h-3.5" />
                                    <span>{t("filters.modeSpaces")}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMode("services")}
                                    className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all duration-200 ${
                                        isServiceMode
                                            ? "liquid-glass-smoked-pill-active text-white font-black"
                                            : "text-white/80 hover:text-white border border-transparent"
                                    }`}
                                >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span>{t("filters.modeServices")}</span>
                                </button>
                            </div>

                            {/* City Search Input + Quick City Popover */}
                            <div className="relative flex-1 min-w-[165px]">
                                <Search className="w-4 h-4 text-white/75 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <Input
                                    placeholder={t("filters.cityPlaceholder")}
                                    value={city}
                                    onFocus={() => setOpenPopover("city")}
                                    onChange={(e) => setCity(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") applyCity(city);
                                    }}
                                    className="pl-9 pr-8 h-9 rounded-full border-white/35 bg-black/20 text-white placeholder:text-white/70 focus:bg-black/30 focus-visible:ring-white/50 focus:border-white/70 text-xs sm:text-sm backdrop-blur-md"
                                />
                                {city && (
                                    <button
                                        type="button"
                                        aria-label="Clear city"
                                        onClick={() => applyCity("")}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/70 hover:text-white"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}

                                {openPopover === "city" && (
                                    <div className="absolute left-0 right-0 sm:w-72 mt-2 z-40 rounded-2xl border border-[#E2E8F0] bg-white dark:bg-gray-900 shadow-2xl p-3 space-y-2">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                            {t("filters.city")}
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {availableTopCities.slice(0, 5).map((c) => {
                                                const isSelected = Boolean(
                                                    city &&
                                                        city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() ===
                                                            c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
                                                );
                                                return (
                                                    <button
                                                        key={c}
                                                        type="button"
                                                        onClick={() => applyCity(isSelected ? "" : c)}
                                                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                                                            isSelected
                                                                ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)]"
                                                                : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[var(--role-accent)]"
                                                        }`}
                                                    >
                                                        {c}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {city.trim() !== urlCity.trim() && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => applyCity(city)}
                                                className="w-full h-8 rounded-xl bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white text-xs font-bold"
                                            >
                                                {t("filters.apply")}
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Desktop Popover Filter Pills */}
                            <div className="hidden lg:flex items-center gap-2 shrink-0">
                                {/* Booking Type Pill */}
                                <div className="relative">
                                    <button
                                        type="button"
                                        data-booking-type-trigger="true"
                                        onClick={() => setOpenPopover(openPopover === "bookingMode" ? null : "bookingMode")}
                                        className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs transition-all whitespace-nowrap text-white ${
                                            bookingMode
                                                ? "liquid-glass-smoked-pill-active font-extrabold"
                                                : "liquid-glass-smoked-pill font-semibold"
                                        }`}
                                    >
                                        <Zap
                                            className={`w-3.5 h-3.5 shrink-0 ${
                                                bookingMode === "INSTANT_BOOK"
                                                    ? "text-amber-300 fill-amber-300"
                                                    : "text-white/75"
                                            }`}
                                        />
                                        <span>{bookingTypeLabel}</span>
                                        <ChevronDown className="w-3.5 h-3.5 text-white/75" />
                                    </button>

                            {openPopover === "bookingMode" && (
                                <div
                                    role="listbox"
                                    aria-label={t("bookingMode.filterLabel") || "Tip Rezervare"}
                                    className="absolute left-0 mt-2 w-60 z-40 rounded-2xl border border-[#E2E8F0] bg-white dark:bg-gray-900 shadow-xl p-1.5 space-y-1"
                                >
                                    {[
                                        { value: "", label: t("bookingMode.filterAny") || "Oricare (Toate)", icon: null },
                                        {
                                            value: "INSTANT_BOOK",
                                            label: t("bookingMode.filterInstantOnly") || "Doar Rezervare Instant",
                                            icon: <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />,
                                        },
                                        {
                                            value: "REQUEST_APPROVAL",
                                            label: t("bookingMode.filterRequestOnly") || "Cu aprobare proprietar",
                                            icon: <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
                                        },
                                    ].map((opt) => {
                                        const selected = bookingMode === opt.value;
                                        return (
                                            <button
                                                key={opt.value || "ANY"}
                                                type="button"
                                                role="option"
                                                aria-selected={selected}
                                                onClick={() => {
                                                    setBookingMode(opt.value);
                                                    setOpenPopover(null);
                                                    pushUpdatedParams({ bookingMode: opt.value || null });
                                                }}
                                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                                                    selected
                                                        ? "bg-amber-50 text-[#111827] font-bold"
                                                        : "text-slate-700 hover:bg-slate-50 font-medium"
                                                }`}
                                            >
                                                <span className="inline-flex items-center gap-2 truncate">
                                                    {opt.icon}
                                                    <span className="truncate">{opt.label}</span>
                                                </span>
                                                {selected && <Check className="w-3.5 h-3.5 text-[var(--role-accent)] shrink-0" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Capacity Pill (Spaces Only) */}
                        {!isServiceMode && (
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setOpenPopover(openPopover === "capacity" ? null : "capacity")}
                                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs transition-all whitespace-nowrap text-white ${
                                        urlCapacity
                                            ? "liquid-glass-smoked-pill-active font-extrabold"
                                            : "liquid-glass-smoked-pill font-semibold"
                                    }`}
                                >
                                    <Users className="w-3.5 h-3.5 text-white/75" />
                                    <span>
                                        {urlCapacity ? `${urlCapacity}+ ${t("card.pers")}` : t("filters.capacity")}
                                    </span>
                                    <ChevronDown className="w-3.5 h-3.5 text-white/75" />
                                </button>

                                {openPopover === "capacity" && (
                                    <div className="absolute left-0 mt-2 w-64 z-40 rounded-2xl border border-[#E2E8F0] bg-white dark:bg-gray-900 shadow-xl p-3.5 space-y-3">
                                        <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            {t("filters.capacity")}
                                        </Label>
                                        <div className="flex flex-wrap gap-1.5">
                                            {["5", "10", "20", "50"].map((val) => (
                                                <button
                                                    key={val}
                                                    type="button"
                                                    onClick={() => {
                                                        setCapacity(val);
                                                        setOpenPopover(null);
                                                        pushUpdatedParams({ capacity: val });
                                                    }}
                                                    className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                                                        capacity === val
                                                            ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)]"
                                                            : "bg-slate-50 text-slate-700 border-slate-200 hover:border-[var(--role-accent)]"
                                                    }`}
                                                >
                                                    {val}+
                                                </button>
                                            ))}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type="number"
                                                min={1}
                                                placeholder={t("filters.capacityPlaceholder")}
                                                value={capacity}
                                                onChange={(e) => setCapacity(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        setOpenPopover(null);
                                                        pushUpdatedParams({ capacity: capacity.trim() || null });
                                                    }
                                                }}
                                                className="h-8 text-xs"
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={() => {
                                                    setOpenPopover(null);
                                                    pushUpdatedParams({ capacity: capacity.trim() || null });
                                                }}
                                                className="h-8 px-3 rounded-xl bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white text-xs font-bold"
                                            >
                                                OK
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Price Pill */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setOpenPopover(openPopover === "price" ? null : "price")}
                                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs transition-all whitespace-nowrap text-white ${
                                    urlMaxPrice < MAX_PRICE_LIMIT
                                        ? "liquid-glass-smoked-pill-active font-extrabold"
                                        : "liquid-glass-smoked-pill font-semibold"
                                }`}
                            >
                                <Banknote className="w-3.5 h-3.5 text-white/75" />
                                <span>
                                    {urlMaxPrice < MAX_PRICE_LIMIT ? `≤ ${urlMaxPrice} RON/h` : t("filters.price")}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-white/75" />
                            </button>

                            {openPopover === "price" && (
                                <div className="absolute left-0 mt-2 w-72 z-40 rounded-2xl border border-[#E2E8F0] bg-white dark:bg-gray-900 shadow-xl p-4 space-y-3">
                                    <div className="flex justify-between items-center text-xs">
                                        <span className="font-bold uppercase tracking-wider text-slate-500">
                                            {t("filters.price")}
                                        </span>
                                        <span className="font-black text-[var(--role-accent)]">
                                            {priceRange[1] >= MAX_PRICE_LIMIT ? t("filters.noLimit") : `${priceRange[1]} RON/h`}
                                        </span>
                                    </div>
                                    <Slider
                                        defaultValue={[priceRange[1]]}
                                        value={[priceRange[1]]}
                                        max={MAX_PRICE_LIMIT}
                                        step={10}
                                        onValueChange={(val) => setPriceRange([0, val[0]])}
                                        onValueCommit={(val) =>
                                            pushUpdatedParams({
                                                maxPrice: val[0] < MAX_PRICE_LIMIT ? String(val[0]) : null,
                                            })
                                        }
                                        className="py-2"
                                    />
                                    <div className="flex justify-between items-center pt-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPriceRange([0, MAX_PRICE_LIMIT]);
                                                setOpenPopover(null);
                                                pushUpdatedParams({ maxPrice: null });
                                            }}
                                            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                                        >
                                            {t("filters.noLimit")}
                                        </button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={() => setOpenPopover(null)}
                                            className="h-7 px-3 rounded-lg bg-[var(--role-accent)] text-white text-xs font-bold"
                                        >
                                            {t("filters.apply")}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Categorized Amenities Pill (Spaces Only) */}
                        {!isServiceMode && (
                            <div className="relative" data-categorized-amenities="true">
                                <button
                                    type="button"
                                    onClick={() => setOpenPopover(openPopover === "amenities" ? null : "amenities")}
                                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs transition-all whitespace-nowrap text-white ${
                                        urlAmenities.length > 0
                                            ? "liquid-glass-smoked-pill-active font-extrabold"
                                            : "liquid-glass-smoked-pill font-semibold"
                                    }`}
                                >
                                    <SlidersHorizontal className="w-3.5 h-3.5 text-white/75" />
                                    <span>{t("explore.moreFilters") || t("filters.amenities")}</span>
                                    {urlAmenities.length > 0 && (
                                        <span className="px-1.5 py-0.2 rounded-full bg-white text-slate-900 text-[10px] font-black">
                                            {urlAmenities.length}
                                        </span>
                                    )}
                                </button>

                                {openPopover === "amenities" && (
                                    <div className="absolute right-0 mt-2 w-[360px] z-40 rounded-2xl border border-[#E2E8F0] bg-white dark:bg-gray-900 shadow-2xl p-4 space-y-3">
                                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                                {t("filters.amenities")}
                                            </span>
                                            {selectedAmenities.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedAmenities([]);
                                                        pushUpdatedParams({ amenities: null });
                                                    }}
                                                    className="text-xs font-semibold text-[var(--role-accent)] hover:underline"
                                                >
                                                    {t("filters.clear")}
                                                </button>
                                            )}
                                        </div>
                                        <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1.5">
                                            {resolvedAmenityGroups.map((group) => (
                                                <div
                                                    key={group.id}
                                                    data-amenity-category={group.id}
                                                    className="space-y-1.5 pb-2 border-b border-gray-100 dark:border-gray-700/60 last:border-b-0 last:pb-0"
                                                >
                                                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold uppercase tracking-wide text-[var(--role-accent)]">
                                                        <span>{t(group.titleKey) || group.defaultTitle}</span>
                                                        <span className="text-[10px] font-semibold text-gray-400">
                                                            ({group.items.length})
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-1.5">
                                                        {group.items.map((item) => {
                                                            const checkId = `filter-amenity-top-${group.id}-${item.value}`;
                                                            return (
                                                                <div key={checkId} className="flex items-start space-x-2">
                                                                    <Checkbox
                                                                        id={checkId}
                                                                        checked={selectedAmenities.includes(item.value)}
                                                                        className="mt-0.5"
                                                                        onCheckedChange={(checked) => {
                                                                            const nextAmenities = checked
                                                                                ? Array.from(new Set([...selectedAmenities, item.value]))
                                                                                : selectedAmenities.filter((a) => a !== item.value);
                                                                            setSelectedAmenities(nextAmenities);
                                                                            pushUpdatedParams({
                                                                                amenities:
                                                                                    nextAmenities.length > 0
                                                                                        ? nextAmenities.join(",")
                                                                                        : null,
                                                                            });
                                                                        }}
                                                                    />
                                                                    <label
                                                                        htmlFor={checkId}
                                                                        className="text-xs text-[#4B5563] dark:text-gray-300 font-normal cursor-pointer select-none leading-snug flex-1"
                                                                    >
                                                                        <span>{translateAmenity(item.label)}</span>
                                                                        {item.isExtraCharge && (
                                                                            <span className="ml-1.5 inline-flex items-center px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[9px] font-bold uppercase tracking-wide">
                                                                                {t("space.extraChargeBadge") || "Extra charge"}
                                                                            </span>
                                                                        )}
                                                                    </label>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Desktop Sort Dropdown */}
                    <div className="hidden lg:flex items-center gap-1.5 shrink-0 ml-auto">
                        <div className="relative flex items-center">
                            <ArrowUpDown className="w-3.5 h-3.5 text-white/75 absolute left-3 pointer-events-none" />
                            <select
                                aria-label={t("filters.sortByPrice")}
                                value={sort}
                                onChange={(e) => {
                                    const newSort = e.target.value;
                                    setSort(newSort);
                                    pushUpdatedParams({ sort: newSort || null });
                                }}
                                className="h-9 pl-8 pr-7 liquid-glass-smoked-pill rounded-full text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white/50 cursor-pointer"
                            >
                                <option value="" className="bg-white text-slate-900">{t("filters.sortDefault")}</option>
                                <option value="price_asc" className="bg-white text-slate-900">{t("filters.sortPriceAsc")}</option>
                                <option value="price_desc" className="bg-white text-slate-900">{t("filters.sortPriceDesc")}</option>
                            </select>
                        </div>
                    </div>

                    {/* Mobile Filters Drawer Button */}
                    <button
                        type="button"
                        onClick={() => setMobileDrawerOpen(true)}
                        className="lg:hidden inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full liquid-glass-smoked-pill text-xs font-bold text-white shrink-0"
                    >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-white" />
                        <span>{t("explore.moreFilters") || t("filters.title")}</span>
                        {activeFilterCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-white text-slate-900 text-[10px] font-black">
                                {activeFilterCount}
                            </span>
                        )}
                    </button>
                </div>
            </div>
                </div>
            </div>

            {/* Row 3: Results Count, Active Filter Chips, and Show/Hide Map Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#4B5563] dark:text-gray-300">
                        {resultsCount}{" "}
                        {isServiceMode
                            ? resultsCount === 1
                                ? t("service.unitSingular") || "serviciu"
                                : t("service.unitPlural") || "servicii"
                            : t("explore.spacesAvailable")}
                    </span>

                    {urlCity && (
                        <button
                            type="button"
                            onClick={() => applyCity("")}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] font-bold hover:opacity-80"
                        >
                            <span>{urlCity}</span>
                            <X className="w-3 h-3" />
                        </button>
                    )}

                    {urlBookingMode && (
                        <button
                            type="button"
                            onClick={() => {
                                setBookingMode("");
                                pushUpdatedParams({ bookingMode: null });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-bold hover:opacity-80"
                        >
                            <span>
                                {urlBookingMode === "INSTANT_BOOK"
                                    ? `⚡ ${t("bookingMode.badgeInstant") || "Rezervare Instant"}`
                                    : t("bookingMode.badgeRequest") || "Cu aprobare proprietar"}
                            </span>
                            <X className="w-3 h-3" />
                        </button>
                    )}

                    {urlCapacity && (
                        <button
                            type="button"
                            onClick={() => {
                                setCapacity("");
                                pushUpdatedParams({ capacity: null });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold hover:opacity-80"
                        >
                            <span>{urlCapacity}+ {t("card.pers")}</span>
                            <X className="w-3 h-3" />
                        </button>
                    )}

                    {urlMaxPrice < MAX_PRICE_LIMIT && (
                        <button
                            type="button"
                            onClick={() => {
                                setPriceRange([0, MAX_PRICE_LIMIT]);
                                pushUpdatedParams({ maxPrice: null });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold hover:opacity-80"
                        >
                            <span>≤ {urlMaxPrice} RON/h</span>
                            <X className="w-3 h-3" />
                        </button>
                    )}

                    {urlAmenities.length > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedAmenities([]);
                                pushUpdatedParams({ amenities: null });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 font-bold hover:opacity-80"
                        >
                            <span>
                                {t("filters.amenities")} ({urlAmenities.length})
                            </span>
                            <X className="w-3 h-3" />
                        </button>
                    )}

                    {activeFilterCount > 0 && (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="text-xs font-bold text-[var(--role-accent)] hover:underline ml-1"
                        >
                            {t("filters.clear")}
                        </button>
                    )}
                </div>

                {onToggleMap && (
                    <button
                        type="button"
                        onClick={onToggleMap}
                        className={`hidden lg:inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 ${
                            showMap
                                ? "bg-[var(--role-accent)] text-white border border-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] shadow-md"
                                : "liquid-glass-map-pill text-[#111827] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)]"
                        }`}
                    >
                        {showMap ? <X className="w-3.5 h-3.5" /> : <MapIcon className="w-3.5 h-3.5" />}
                        <span>
                            {showMap
                                ? t("explore.hideMap") || "Ascunde harta"
                                : t("explore.showMap") || "Arată harta"}
                        </span>
                    </button>
                )}
            </div>

            {/* Mobile Full Filters Bottom Sheet / Drawer (Portaled above all floating widgets) */}
            {mounted &&
                mobileDrawerOpen &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[120] lg:hidden flex flex-col justify-end bg-black/55 backdrop-blur-xs"
                        onClick={() => setMobileDrawerOpen(false)}
                    >
                        <div
                            className="bg-white dark:bg-gray-900 rounded-t-3xl max-h-[88dvh] flex flex-col shadow-2xl overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-gray-800">
                            <span className="font-extrabold text-base text-[#111827] dark:text-gray-100">
                                {t("filters.title")}
                            </span>
                            <button
                                type="button"
                                onClick={() => setMobileDrawerOpen(false)}
                                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="overflow-y-auto p-5 space-y-5">
                            {/* Booking Type */}
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    {t("bookingMode.filterLabel") || "Tip Rezervare"}
                                </Label>
                                <div className="grid grid-cols-1 gap-2">
                                    {[
                                        { value: "", label: t("bookingMode.filterAny") || "Oricare (Toate)" },
                                        { value: "INSTANT_BOOK", label: `⚡ ${t("bookingMode.filterInstantOnly") || "Doar Rezervare Instant"}` },
                                        { value: "REQUEST_APPROVAL", label: t("bookingMode.filterRequestOnly") || "Cu aprobare proprietar" },
                                    ].map((opt) => (
                                        <button
                                            key={opt.value || "ANY"}
                                            type="button"
                                            onClick={() => setBookingMode(opt.value)}
                                            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
                                                bookingMode === opt.value
                                                    ? "border-[var(--role-accent)] bg-[var(--role-accent-tint)]/50 text-[#111827]"
                                                    : "border-slate-200 text-slate-700"
                                            }`}
                                        >
                                            <span>{opt.label}</span>
                                            {bookingMode === opt.value && <Check className="w-4 h-4 text-[var(--role-accent)]" />}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Quick Cities */}
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    {t("filters.city")}
                                </Label>
                                <div className="flex flex-wrap gap-1.5">
                                    {availableTopCities.slice(0, 5).map((c) => {
                                        const isSelected = Boolean(
                                            city &&
                                                city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() ===
                                                    c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
                                        );
                                        return (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() => setCity(isSelected ? "" : c)}
                                                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                                                    isSelected
                                                        ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)]"
                                                        : "bg-slate-50 text-slate-700 border-slate-200"
                                                }`}
                                            >
                                                {c}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Capacity (Spaces only) */}
                            {!isServiceMode && (
                                <div className="space-y-2">
                                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        {t("filters.capacity")}
                                    </Label>
                                    <Input
                                        type="number"
                                        placeholder={t("filters.capacityPlaceholder")}
                                        value={capacity}
                                        onChange={(e) => setCapacity(e.target.value)}
                                        className="text-sm"
                                    />
                                </div>
                            )}

                            {/* Price Slider */}
                            <div className="space-y-2">
                                <div className="flex justify-between items-center text-xs">
                                    <Label className="font-bold uppercase tracking-wider text-slate-500">
                                        {t("filters.price")}
                                    </Label>
                                    <span className="font-bold text-[var(--role-accent)]">
                                        {priceRange[1] >= MAX_PRICE_LIMIT ? t("filters.noLimit") : `${priceRange[1]} RON/h`}
                                    </span>
                                </div>
                                <Slider
                                    defaultValue={[priceRange[1]]}
                                    value={[priceRange[1]]}
                                    max={MAX_PRICE_LIMIT}
                                    step={10}
                                    onValueChange={(val) => setPriceRange([0, val[0]])}
                                    className="py-2"
                                />
                            </div>

                            {/* Sort */}
                            <div className="space-y-2">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    {t("filters.sortByPrice")}
                                </Label>
                                <select
                                    value={sort}
                                    onChange={(e) => setSort(e.target.value)}
                                    className="w-full h-10 px-3 py-2 bg-white dark:bg-gray-800 border border-[#CBD5E1] rounded-xl text-sm"
                                >
                                    <option value="">{t("filters.sortDefault")}</option>
                                    <option value="price_asc">{t("filters.sortPriceAsc")}</option>
                                    <option value="price_desc">{t("filters.sortPriceDesc")}</option>
                                </select>
                            </div>

                            {/* Amenities (Spaces only) */}
                            {!isServiceMode && (
                                <div className="space-y-2.5">
                                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        {t("filters.amenities")}
                                    </Label>
                                    <div className="space-y-3">
                                        {resolvedAmenityGroups.map((group) => (
                                            <div key={group.id} className="space-y-1.5 pb-2 border-b border-slate-100 last:border-b-0">
                                                <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--role-accent)]">
                                                    {t(group.titleKey) || group.defaultTitle} ({group.items.length})
                                                </div>
                                                <div className="space-y-1.5">
                                                    {group.items.map((item) => {
                                                        const checkId = `filter-amenity-mob-${group.id}-${item.value}`;
                                                        return (
                                                            <div key={checkId} className="flex items-start space-x-2">
                                                                <Checkbox
                                                                    id={checkId}
                                                                    checked={selectedAmenities.includes(item.value)}
                                                                    className="mt-0.5"
                                                                    onCheckedChange={(checked) => {
                                                                        setSelectedAmenities((prev) =>
                                                                            checked
                                                                                ? Array.from(new Set([...prev, item.value]))
                                                                                : prev.filter((a) => a !== item.value)
                                                                        );
                                                                    }}
                                                                />
                                                                <label htmlFor={checkId} className="text-xs text-slate-700 leading-snug">
                                                                    {translateAmenity(item.label)}
                                                                    {item.isExtraCharge && (
                                                                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 text-[9px] font-bold uppercase">
                                                                            {t("space.extraChargeBadge") || "Extra charge"}
                                                                        </span>
                                                                    )}
                                                                </label>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-gray-800 flex items-center gap-3 bg-white dark:bg-gray-900 shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={clearFilters}
                                className="flex-1 rounded-xl font-bold h-11"
                            >
                                {t("filters.reset")}
                            </Button>
                            <Button
                                type="button"
                                onClick={applyFilters}
                                className="flex-1 rounded-xl bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold h-11"
                            >
                                {t("filters.apply")}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
