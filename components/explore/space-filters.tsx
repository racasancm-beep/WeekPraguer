"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import { Sparkles, Building2, SlidersHorizontal, ChevronDown, ChevronUp, Zap, Clock, Check } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { AmenityCategoryGroup, buildCategorizedAmenities } from "@/lib/amenities-utils";

const SPACE_CATEGORY_KEYS = [
    { id: "", key: "catOpt.all" },
    { id: "cocina", key: "catOpt.cocina" },
    { id: "coworking", key: "catOpt.coworking" },
    { id: "estudio", key: "catOpt.estudio" },
    { id: "sala", key: "catOpt.sala" },
    { id: "gimnasio", key: "catOpt.gimnasio" },
    { id: "terraza", key: "catOpt.terraza" },
    { id: "eventos", key: "catOpt.eventos" },
    { id: "yoga", key: "catOpt.yoga" },
    { id: "fotografía", key: "catOpt.fotografia" },
    { id: "taller", key: "catOpt.taller" },
    { id: "hotel", key: "catOpt.hotel" },
    { id: "sports_ground", key: "catOpt.sports_ground" },
    { id: "house_swap", key: "catOpt.house_swap" },
    { id: "others", key: "catOpt.others" },
];

const TOP_SERVICES_KEYS = [
    { id: "", key: "srvOpt.all" },
    { id: "curatenie", key: "srvOpt.curatenie" },
    { id: "catering", key: "srvOpt.catering" },
    { id: "fotografie", key: "srvOpt.fotografie" },
    { id: "sonorizare", key: "srvOpt.sonorizare" },
    { id: "proiectoare", key: "srvOpt.proiectoare" },
    { id: "asistenta", key: "srvOpt.asistenta" },
    { id: "securitate", key: "srvOpt.securitate" },
    { id: "bar", key: "srvOpt.bar" },
    { id: "decor", key: "srvOpt.decor" },
    { id: "hostess", key: "srvOpt.hostess" },
];

const POPULAR_CITIES = [
    "București",
    "Cluj-Napoca",
    "Timișoara",
    "Iași",
    "Brașov",
    "Constanța",
    "Craiova",
    "Sibiu",
    "Oradea",
    "Galați"
];

interface SpaceFiltersProps {
    initialType?: string;
    initialCategory?: string;
    initialQuery?: string;
    initialCity?: string;
    topSpaceCities?: string[];
    topServiceCities?: string[];
    amenityCategories?: AmenityCategoryGroup[];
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
    const [bookingDropdownOpen, setBookingDropdownOpen] = useState(false);
    const bookingDropdownRef = useRef<HTMLDivElement>(null);
    const [priceRange, setPriceRange] = useState([0, parseMaxPrice(searchParams.get("maxPrice"))]);
    const [sort, setSort] = useState(searchParams.get("sort") || "");
    const [capacity, setCapacity] = useState(searchParams.get("capacity") || "");
    const [selectedAmenities, setSelectedAmenities] = useState<string[]>(
        searchParams.get("amenities")?.split(",").filter(Boolean) || []
    );

    const [mounted, setMounted] = useState(false);
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    useEffect(() => setMounted(true), []);

    useEffect(() => {
        const handleOutside = (e: MouseEvent) => {
            if (bookingDropdownRef.current && !bookingDropdownRef.current.contains(e.target as Node)) {
                setBookingDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, []);

    // Keep all local filter controls synchronized with URL searchParams (back/forward or Reset button)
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
        router.push(`${pathname}?${params.toString()}`);
    };

    const applyFilters = () => {
        const params = new URLSearchParams();
        if (bookingMode) params.set("bookingMode", bookingMode);
        if (city) {
            params.set("city", city);
            params.delete("lat");
            params.delete("lng");
        } else {
            if (searchParams.get("lat")) params.set("lat", searchParams.get("lat")!);
            if (searchParams.get("lng")) params.set("lng", searchParams.get("lng")!);
        }
        if (category) params.set("category", category);
        if (isServiceMode) {
            params.set("type", "servicii");
        } else {
            params.set("type", "spaces");
        }
        if (priceRange[1] < MAX_PRICE_LIMIT) params.set("maxPrice", priceRange[1].toString());
        if (!isServiceMode && capacity) params.set("capacity", capacity);
        if (sort) params.set("sort", sort);
        if (!isServiceMode && selectedAmenities.length > 0) params.set("amenities", selectedAmenities.join(","));

        setMobileFiltersOpen(false);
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
        setMobileFiltersOpen(false);
        if (isServiceMode) {
            router.push(`${pathname}?type=servicii`);
        } else {
            router.push(`${pathname}?type=spaces`);
        }
    };

    const availableTopCities = isServiceMode
        ? (topServiceCities && topServiceCities.length > 0 ? topServiceCities : ["Berlin", "Iași"])
        : (topSpaceCities && topSpaceCities.length > 0 ? topSpaceCities : ["București", "Constanța", "Brașov", "Prague", "Corbeanca"]);

    const hasPendingTextChanges =
        mounted &&
        (city.trim() !== (searchParams.get("city") || "").trim() ||
            (!isServiceMode && capacity.trim() !== (searchParams.get("capacity") || "").trim()));

    const activeFilterCount = mounted
        ? [
              city,
              category,
              bookingMode,
              !isServiceMode ? capacity : "",
              sort,
              priceRange[1] < MAX_PRICE_LIMIT ? "p" : "",
              !isServiceMode && selectedAmenities.length > 0 ? "a" : "",
          ].filter(Boolean).length
        : 0;

    return (
        <div className="space-y-4 lg:space-y-6">
            <div>
                {/* Header & Clear */}
                <h3 className="hidden lg:flex text-base font-bold text-[#111827] dark:text-gray-100 mb-3 items-center justify-between">
                    <span>{t("filters.title")}</span>
                    {activeFilterCount > 0 && (
                        <button onClick={clearFilters} className="text-xs text-[var(--role-accent)] hover:underline font-medium">
                            {t("filters.clear")}
                        </button>
                    )}
                </h3>

                {/* Filter Mode Switch: Spaces vs Services */}
                <div className="flex bg-[#E2E8F0]/75 dark:bg-gray-800 p-1 rounded-xl mb-3 lg:mb-5 text-xs font-bold border border-[#CBD5E1]/70 dark:border-gray-700">
                    <button
                        type="button"
                        onClick={() => setMode("spaces")}
                        className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 role-transition ${
                            !isServiceMode
                                ? "bg-[var(--role-accent)] text-white shadow-sm font-black"
                                : "text-[#4B5563] hover:text-[#111827] dark:hover:text-gray-100"
                        }`}
                    >
                        <Building2 className="w-3.5 h-3.5" />
                        {t("filters.modeSpaces")}
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode("services")}
                        className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 role-transition ${
                            isServiceMode
                                ? "bg-[var(--role-accent)] text-white shadow-sm font-black"
                                : "text-[#4B5563] hover:text-[#111827] dark:hover:text-gray-100"
                        }`}
                    >
                        <Sparkles className="w-3.5 h-3.5" />
                        {t("filters.modeServices")}
                    </button>
                </div>

                {/* Mobile Quick Top Cities + Filter Accordion Toggle */}
                <div className="lg:hidden space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                        {availableTopCities.slice(0, 5).map((c) => {
                            const isSelected = mounted && Boolean(
                                city && (
                                    city.toLowerCase().trim() === c.toLowerCase().trim() ||
                                    city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() ===
                                    c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
                                )
                            );
                            return (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => {
                                        const newCity = isSelected ? "" : c;
                                        setCity(newCity);
                                        const params = new URLSearchParams(searchParams.toString());
                                        if (newCity) {
                                            params.set("city", newCity);
                                            params.delete("lat");
                                            params.delete("lng");
                                        } else {
                                            params.delete("city");
                                        }
                                        router.push(`${pathname}?${params.toString()}`);
                                    }}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold role-transition border ${
                                        isSelected
                                            ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)] shadow-xs"
                                            : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)]"
                                    }`}
                                >
                                    {c}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileFiltersOpen((prev) => !prev)}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-bold text-[#111827]"
                    >
                        <span className="inline-flex items-center gap-2">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                            <span>{t("filters.title")}</span>
                            {activeFilterCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[var(--role-accent)] text-white text-[10px] font-black">
                                    {activeFilterCount}
                                </span>
                            )}
                        </span>
                        {mobileFiltersOpen ? (
                            <ChevronUp className="w-4 h-4 text-gray-500" />
                        ) : (
                            <ChevronDown className="w-4 h-4 text-gray-500" />
                        )}
                    </button>
                </div>

                <div className={`${mobileFiltersOpen ? "block mt-4 pt-4 border-t border-[#E2E8F0]" : "hidden"} lg:block space-y-5`}>
                    {/* Booking Type Filter (Replaces SEARCH — Any / Instant Book Only / Request to Book) */}
                    <div className="space-y-1.5" ref={bookingDropdownRef}>
                        <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            {t("bookingMode.filterLabel") || "Tip Rezervare"}
                        </Label>
                        <div className="relative">
                            <button
                                type="button"
                                data-booking-type-trigger="true"
                                onClick={() => setBookingDropdownOpen((prev) => !prev)}
                                aria-expanded={bookingDropdownOpen}
                                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-full border text-sm font-semibold transition-all bg-white dark:bg-gray-900 ${
                                    bookingMode
                                        ? "border-[var(--role-accent)] text-[#111827] ring-2 ring-[var(--role-accent-tint)]"
                                        : "border-[#CBD5E1] text-slate-700 hover:border-[var(--role-accent)]"
                                }`}
                            >
                                <span className="inline-flex items-center gap-2 truncate">
                                    <Zap
                                        className={`w-4 h-4 shrink-0 ${
                                            bookingMode === "INSTANT_BOOK"
                                                ? "text-amber-500 fill-amber-400"
                                                : "text-slate-400"
                                        }`}
                                    />
                                    <span className="truncate">
                                        {bookingMode === "INSTANT_BOOK"
                                            ? t("bookingMode.filterInstantOnly") || "Doar Rezervare Instant"
                                            : bookingMode === "REQUEST_APPROVAL"
                                            ? t("bookingMode.filterRequestOnly") || "Cu aprobare proprietar"
                                            : t("bookingMode.filterAny") || "Oricare (Toate)"}
                                    </span>
                                </span>
                                {bookingDropdownOpen ? (
                                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                                ) : (
                                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                                )}
                            </button>

                            {bookingDropdownOpen && (
                                <div
                                    role="listbox"
                                    aria-label={t("bookingMode.filterLabel") || "Tip Rezervare"}
                                    className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl border border-[#E2E8F0] bg-white dark:bg-gray-900 shadow-xl p-1.5 space-y-1"
                                >
                                    {[
                                        {
                                            value: "",
                                            label: t("bookingMode.filterAny") || "Oricare (Toate)",
                                            icon: null,
                                        },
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
                                                    setBookingDropdownOpen(false);
                                                    pushUpdatedParams({ bookingMode: opt.value || null });
                                                }}
                                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm text-left transition-colors ${
                                                    selected
                                                        ? "bg-amber-50 text-[#111827] font-bold"
                                                        : "text-slate-700 hover:bg-slate-50 font-medium"
                                                }`}
                                            >
                                                <span className="inline-flex items-center gap-2 truncate">
                                                    {opt.icon}
                                                    <span className="truncate">{opt.label}</span>
                                                </span>
                                                {selected && <Check className="w-4 h-4 text-[var(--role-accent)] shrink-0" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Category Dropdown (dynamically switches to Top 10 Services when in service mode) */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                {isServiceMode ? t("filters.serviceCategory") : t("filters.spaceCategory")}
                            </Label>
                            {isServiceMode && (
                                <span className="text-[10px] bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] px-2 py-0.5 rounded-full font-bold role-transition">
                                    {t("filters.modeServices")}
                                </span>
                            )}
                        </div>
                        <select
                            value={category}
                            onChange={(e) => {
                                const newCat = e.target.value;
                                setCategory(newCat);
                                const params = new URLSearchParams(searchParams.toString());
                                if (newCat) params.set("category", newCat);
                                else params.delete("category");
                                if (isServiceMode) params.set("type", "servicii");
                                router.push(`${pathname}?${params.toString()}`);
                            }}
                            className="w-full h-10 px-3 py-2 bg-white dark:bg-gray-900 border border-[#CBD5E1] dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--role-accent)] focus:border-[var(--role-accent)]"
                        >
                            {(isServiceMode ? TOP_SERVICES_KEYS : SPACE_CATEGORY_KEYS).map((c) => (
                                <option key={c.id} value={c.id}>
                                    {t(c.key)}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Location */}
                    <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            {t("filters.city")}
                        </Label>
                        <Input
                            placeholder={t("filters.cityPlaceholder")}
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && applyFilters()}
                            className="text-sm"
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1.5">
                            {availableTopCities.slice(0, 5).map((c) => {
                                const isSelected = mounted && Boolean(
                                    city && (
                                        city.toLowerCase().trim() === c.toLowerCase().trim() ||
                                        city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() ===
                                        c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
                                    )
                                );
                                return (
                                    <button
                                        key={c}
                                        type="button"
                                        onClick={() => {
                                            const newCity = isSelected ? "" : c;
                                            setCity(newCity);
                                            const params = new URLSearchParams(searchParams.toString());
                                            if (newCity) {
                                                params.set("city", newCity);
                                                params.delete("lat");
                                                params.delete("lng");
                                            } else {
                                                params.delete("city");
                                            }
                                            router.push(`${pathname}?${params.toString()}`);
                                        }}
                                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium role-transition border ${
                                            isSelected
                                                ? "bg-[var(--role-accent)] text-white border-[var(--role-accent)] shadow-sm font-bold"
                                                : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] dark:bg-gray-800 dark:text-gray-300"
                                        }`}
                                    >
                                        {c}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Capacity (Only for Spaces) */}
                    {!isServiceMode && (
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                {t("filters.capacity")}
                            </Label>
                            <Input
                                type="number"
                                placeholder={t("filters.capacityPlaceholder")}
                                value={capacity}
                                onChange={(e) => setCapacity(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && applyFilters()}
                                className="text-sm"
                            />
                        </div>
                    )}

                    {/* Price Range */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs">
                            <Label className="font-semibold uppercase tracking-wider text-gray-500">
                                {t("filters.price")}
                            </Label>
                            <span className="font-bold text-[var(--role-accent)]">
                                {!mounted || priceRange[1] >= MAX_PRICE_LIMIT ? t("filters.noLimit") : `${priceRange[1]} RON/h`}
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
                    </div>

                    {/* Sort by Price (Always available, works on selected service/space category) */}
                    <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            {t("filters.sortByPrice")}
                        </Label>
                        <select
                            value={sort}
                            onChange={(e) => {
                                const newSort = e.target.value;
                                setSort(newSort);
                                const params = new URLSearchParams(searchParams.toString());
                                if (newSort) params.set("sort", newSort);
                                else params.delete("sort");
                                if (category) params.set("category", category);
                                if (isServiceMode) params.set("type", "servicii");
                                router.push(`${pathname}?${params.toString()}`);
                            }}
                            className="w-full h-10 px-3 py-2 bg-white dark:bg-gray-900 border border-[#CBD5E1] dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[var(--role-accent)] focus:border-[var(--role-accent)]"
                        >
                            <option value="">{t("filters.sortDefault")}</option>
                            <option value="price_asc">{t("filters.sortPriceAsc")}</option>
                            <option value="price_desc">{t("filters.sortPriceDesc")}</option>
                        </select>
                    </div>

                    {/* Categorized Amenities (Only for Spaces - dynamically synced with platform spaces) */}
                    {!isServiceMode && (
                        <div className="space-y-2.5 relative z-30" data-categorized-amenities="true">
                            <Label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                {t("filters.amenities")}
                            </Label>
                            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1.5">
                                {(amenityCategories && amenityCategories.length > 0
                                    ? amenityCategories
                                    : buildCategorizedAmenities([])
                                ).map((group) => (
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
                                        <div className="space-y-1.5">
                                            {group.items.map((item) => {
                                                const checkId = `filter-amenity-${group.id}-${item.value}`;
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

                    <div className="pt-2 flex flex-col gap-2">
                        <Button onClick={applyFilters} className="w-full bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl shadow-sm role-transition flex items-center justify-center gap-2">
                            <span>{t("filters.apply")}</span>
                            {hasPendingTextChanges && (
                                <span
                                    aria-hidden="true"
                                    className="w-2 h-2 rounded-full bg-amber-300 animate-pulse"
                                />
                            )}
                        </Button>
                        <Button onClick={clearFilters} variant="outline" className="w-full text-xs border-[#CBD5E1] text-[#334155] hover:border-[var(--role-accent)] hover:text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/30 rounded-xl font-semibold">
                            {t("filters.reset")}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
