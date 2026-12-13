"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";

interface PreferencesFormProps {
    token: string;
    initialFirstName?: string | null;
    initialInterests?: string[];
    initialCity?: string | null;
    initialBudget?: string | null;
    initialUsageType?: string | null;
}

export function NewsletterPreferencesForm({
    token,
    initialFirstName,
    initialInterests = [],
    initialCity,
    initialBudget,
    initialUsageType,
}: PreferencesFormProps) {
    const { t } = useLanguage();
    const [firstName, setFirstName] = useState(initialFirstName || "");
    const [interests, setInterests] = useState<string[]>(initialInterests);
    const [city, setCity] = useState(initialCity || "");
    const [budget, setBudget] = useState(initialBudget || "");
    const [usageType, setUsageType] = useState(initialUsageType || "");
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);

    const interestOptions = [
        { value: "Offices", label: t("newsletter.optOffices") },
        { value: "Coworking", label: t("newsletter.optCoworking") },
        { value: "Meeting Rooms", label: t("newsletter.optMeetingRooms") },
        { value: "Event Spaces", label: t("newsletter.optEventSpaces") },
        { value: "Services", label: t("newsletter.optServices") },
    ];

    const cityOptions = [
        { value: "Bucharest", label: t("newsletter.cityBucharest") },
        { value: "Cluj", label: t("newsletter.cityCluj") },
        { value: "Timisoara", label: t("newsletter.cityTimisoara") },
        { value: "Other", label: t("newsletter.cityOther") },
    ];

    const budgetOptions = [
        { value: "Under €20/day", label: t("newsletter.budgetUnder20") },
        { value: "€20-50/day", label: t("newsletter.budget20to50") },
        { value: "€50-100/day", label: t("newsletter.budget50to100") },
        { value: "€100+/day", label: t("newsletter.budget100Plus") },
    ];

    const usageOptions = [
        { value: "Business", label: t("newsletter.usageBusiness") },
        { value: "Personal", label: t("newsletter.usagePersonal") },
    ];

    const toggleInterest = (val: string) => {
        setSaved(false);
        setInterests((prev) =>
            prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
            const res = await fetch("/api/newsletter/preferences", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    token,
                    firstName: firstName.trim() || null,
                    interests,
                    city: city || null,
                    budget: budget || null,
                    usageType: usageType || null,
                }),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                toast.error(err?.error || "Failed to save preferences.");
                return;
            }
            setSaved(true);
            toast.success(t("newsletter.prefsSaved"));
        } catch {
            toast.error("Connection error.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5 text-left">
            <div>
                <h3 className="text-base font-bold text-[#0F4C5C]">{t("newsletter.prefsHeading")}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{t("newsletter.prefsSub")}</p>
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    {t("newsletter.firstName")}
                </label>
                <Input
                    value={firstName}
                    onChange={(e) => {
                        setSaved(false);
                        setFirstName(e.target.value);
                    }}
                    placeholder={t("newsletter.firstName")}
                    className="h-10 rounded-xl"
                />
            </div>

            <div>
                <p className="text-xs font-semibold text-gray-700 mb-2">{t("newsletter.interestedIn")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {interestOptions.map((opt) => (
                        <label
                            key={opt.value}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                                interests.includes(opt.value)
                                    ? "border-[#0F4C5C] bg-[#0F4C5C]/5 text-[#0F4C5C] font-bold"
                                    : "border-gray-200 text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={interests.includes(opt.value)}
                                onChange={() => toggleInterest(opt.value)}
                                className="accent-[#0F4C5C]"
                            />
                            <span>{opt.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div>
                <p className="text-xs font-semibold text-gray-700 mb-2">{t("newsletter.preferredCity")}</p>
                <div className="grid grid-cols-2 gap-2">
                    {cityOptions.map((opt) => (
                        <label
                            key={opt.value}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                                city === opt.value
                                    ? "border-[#0F4C5C] bg-[#0F4C5C]/5 text-[#0F4C5C] font-bold"
                                    : "border-gray-200 text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={city === opt.value}
                                onChange={() => {
                                    setSaved(false);
                                    setCity(city === opt.value ? "" : opt.value);
                                }}
                                className="accent-[#0F4C5C]"
                            />
                            <span>{opt.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div>
                <p className="text-xs font-semibold text-gray-700 mb-2">{t("newsletter.budget")}</p>
                <div className="grid grid-cols-2 gap-2">
                    {budgetOptions.map((opt) => (
                        <label
                            key={opt.value}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                                budget === opt.value
                                    ? "border-[#0F4C5C] bg-[#0F4C5C]/5 text-[#0F4C5C] font-bold"
                                    : "border-gray-200 text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={budget === opt.value}
                                onChange={() => {
                                    setSaved(false);
                                    setBudget(budget === opt.value ? "" : opt.value);
                                }}
                                className="accent-[#0F4C5C]"
                            />
                            <span>{opt.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div>
                <p className="text-xs font-semibold text-gray-700 mb-2">{t("newsletter.usageType")}</p>
                <div className="grid grid-cols-2 gap-2">
                    {usageOptions.map((opt) => (
                        <label
                            key={opt.value}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                                usageType === opt.value
                                    ? "border-[#0F4C5C] bg-[#0F4C5C]/5 text-[#0F4C5C] font-bold"
                                    : "border-gray-200 text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={usageType === opt.value}
                                onChange={() => {
                                    setSaved(false);
                                    setUsageType(usageType === opt.value ? "" : opt.value);
                                }}
                                className="accent-[#0F4C5C]"
                            />
                            <span>{opt.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <Button
                type="submit"
                disabled={saving}
                className="w-full h-11 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3a46] text-white font-bold text-sm"
            >
                {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : saved ? (
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                ) : null}
                {saved ? t("newsletter.prefsSaved") : t("newsletter.savePrefs")}
            </Button>
        </form>
    );
}
