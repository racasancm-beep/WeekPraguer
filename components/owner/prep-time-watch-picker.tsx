"use client";

import React, { useState } from "react";
import { Clock, AlertCircle } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";

export const MAX_PREP_BUFFER_MINUTES = 720; // 12 hours

const QUICK_PRESETS = [
    { minutes: 0, label: "0m" },
    { minutes: 15, label: "15m" },
    { minutes: 30, label: "30m" },
    { minutes: 45, label: "45m" },
    { minutes: 60, label: "1h" },
    { minutes: 90, label: "1h 30m" },
    { minutes: 120, label: "2h" },
    { minutes: 180, label: "3h" },
    { minutes: 240, label: "4h" },
    { minutes: 360, label: "6h" },
    { minutes: 480, label: "8h" },
    { minutes: 720, label: "12h" },
];

export function formatPrepDuration(minutes: number, noBufferLabel = "0 min"): string {
    if (!minutes || minutes <= 0) return noBufferLabel;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h}h (${minutes} min)`;
    return `${h}h ${m}m (${minutes} min)`;
}

interface PrepTimeWatchPickerProps {
    value: number;
    onChange: (minutes: number) => void;
}

export function PrepTimeWatchPicker({ value, onChange }: PrepTimeWatchPickerProps) {
    const { t } = useLanguage();
    const safeMinutes = Math.max(0, Math.min(MAX_PREP_BUFFER_MINUTES, Math.round(Number(value) || 0)));
    const [over12hWarning, setOver12hWarning] = useState(false);
    const [rawInput, setRawInput] = useState<string>(String(safeMinutes));

    const selectMinutes = (mins: number) => {
        if (mins > MAX_PREP_BUFFER_MINUTES) {
            setOver12hWarning(true);
            setRawInput(String(MAX_PREP_BUFFER_MINUTES));
            onChange(MAX_PREP_BUFFER_MINUTES);
            return;
        }
        const clamped = Math.max(0, Math.round(mins));
        setOver12hWarning(false);
        setRawInput(String(clamped));
        onChange(clamped);
    };

    // Analog watch geometry (0..720 min mapped to 0..360 deg clockwise from 12 o'clock)
    const cx = 90;
    const cy = 90;
    const rOuter = 78;
    const rArc = 58;
    const angleDeg = (safeMinutes / MAX_PREP_BUFFER_MINUTES) * 360;
    const angleRad = ((angleDeg - 90) * Math.PI) / 180;
    const handX = cx + Math.cos(angleRad) * 48;
    const handY = cy + Math.sin(angleRad) * 48;

    const describeArc = (endAngleDeg: number) => {
        if (endAngleDeg <= 0) return "";
        if (endAngleDeg >= 360) {
            return `M ${cx} ${cy - rArc} A ${rArc} ${rArc} 0 1 1 ${cx - 0.01} ${cy - rArc}`;
        }
        const endRad = ((endAngleDeg - 90) * Math.PI) / 180;
        const x2 = cx + Math.cos(endRad) * rArc;
        const y2 = cy + Math.sin(endRad) * rArc;
        const largeArc = endAngleDeg > 180 ? 1 : 0;
        return `M ${cx} ${cy - rArc} A ${rArc} ${rArc} 0 ${largeArc} 1 ${x2} ${y2}`;
    };

    const hoursDial = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

    return (
        <div
            data-prep-buffer-picker="true"
            className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/45 p-4 sm:p-5 space-y-4 animate-in fade-in slide-in-from-top-1 duration-200"
        >
            <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[#111827]">
                        {t("prepBuffer.title") || "Timp de pregătire între rezervări consecutive"}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
                        {t("prepBuffer.subtitle") ||
                            "Alege câte minute ai nevoie între două rezervări consecutive pentru a pregăti spațiul sau serviciul pentru următorul client. Acest interval este blocat automat în calendarul clienților (0 – 12 ore)."}
                    </p>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
                {/* Interactive 12-Hour Analog Watch Dial */}
                <div className="relative shrink-0 flex flex-col items-center">
                    <svg
                        viewBox="0 0 180 180"
                        className="w-44 h-44 select-none drop-shadow-sm"
                        role="group"
                        aria-label={t("prepBuffer.title") || "Preparation time watch"}
                    >
                        {/* Watch Bezel */}
                        <circle cx={cx} cy={cy} r={rOuter} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
                        <circle cx={cx} cy={cy} r={rArc} fill="none" stroke="#F1F5F9" strokeWidth="10" />

                        {/* Selected Time Sweeping Sector Arc */}
                        {safeMinutes > 0 && (
                            <path
                                d={describeArc(angleDeg)}
                                fill="none"
                                stroke="#0F4C5C"
                                strokeWidth="10"
                                strokeLinecap="round"
                            />
                        )}

                        {/* Interactive Hour Markers (1h..12h) */}
                        {hoursDial.map((hr, idx) => {
                            const deg = idx * 30;
                            const rad = ((deg - 90) * Math.PI) / 180;
                            const tx = cx + Math.cos(rad) * 68;
                            const ty = cy + Math.sin(rad) * 68;
                            const targetMinutes = hr === 12 ? (safeMinutes === 720 ? 0 : 720) : hr * 60;
                            const isSelectedHour =
                                (hr === 12 && (safeMinutes === 720 || safeMinutes === 0)) ||
                                safeMinutes === hr * 60;
                            return (
                                <g
                                    key={hr}
                                    onClick={() => selectMinutes(targetMinutes)}
                                    className="cursor-pointer group"
                                >
                                    <circle
                                        cx={tx}
                                        cy={ty}
                                        r="10"
                                        fill={isSelectedHour ? "#0F4C5C" : "transparent"}
                                        className="transition-colors group-hover:fill-amber-100"
                                    />
                                    <text
                                        x={tx}
                                        y={ty + 3.5}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fontWeight="800"
                                        fill={isSelectedHour ? "#FFFFFF" : "#334155"}
                                    >
                                        {hr}h
                                    </text>
                                </g>
                            );
                        })}

                        {/* Watch Hand */}
                        <line
                            x1={cx}
                            y1={cy}
                            x2={handX}
                            y2={handY}
                            stroke="#D97706"
                            strokeWidth="3.2"
                            strokeLinecap="round"
                        />
                        <circle cx={cx} cy={cy} r="5" fill="#0F4C5C" stroke="#FFFFFF" strokeWidth="1.5" />
                    </svg>

                    <span className="mt-1 inline-flex items-center px-3 py-1 rounded-full bg-[#0F4C5C] text-white text-xs font-extrabold shadow-xs">
                        {formatPrepDuration(safeMinutes, t("prepBuffer.noBuffer") || "Fără pauză (0 min)")}
                    </span>
                </div>

                {/* Minute Input + Quick Presets + > 12h Option */}
                <div className="flex-1 w-full space-y-3 min-w-0">
                    <div className="space-y-1">
                        <label
                            htmlFor="prepBufferMinutesInput"
                            className="block text-xs font-bold text-slate-700"
                        >
                            {t("prepBuffer.minutesLabel") || "Minute (0 – 720 min)"}
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                id="prepBufferMinutesInput"
                                type="number"
                                min={0}
                                step={15}
                                value={rawInput}
                                onChange={(e) => {
                                    const str = e.target.value;
                                    setRawInput(str);
                                    const num = parseInt(str, 10);
                                    if (!Number.isFinite(num) || num < 0) {
                                        setOver12hWarning(false);
                                        onChange(0);
                                    } else if (num > MAX_PREP_BUFFER_MINUTES) {
                                        setOver12hWarning(true);
                                        onChange(MAX_PREP_BUFFER_MINUTES);
                                    } else {
                                        setOver12hWarning(false);
                                        onChange(num);
                                    }
                                }}
                                onBlur={() => {
                                    const num = parseInt(rawInput, 10);
                                    if (!Number.isFinite(num) || num < 0) {
                                        setRawInput("0");
                                    } else if (num > MAX_PREP_BUFFER_MINUTES) {
                                        setRawInput(String(MAX_PREP_BUFFER_MINUTES));
                                    }
                                }}
                                className="w-32 h-9 px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
                            />
                            <span className="text-xs font-semibold text-slate-500">min</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {QUICK_PRESETS.map((p) => {
                            const active = safeMinutes === p.minutes && !over12hWarning;
                            return (
                                <button
                                    key={p.minutes}
                                    type="button"
                                    onClick={() => selectMinutes(p.minutes)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                        active
                                            ? "bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs"
                                            : "bg-white text-slate-700 border-slate-200 hover:border-[#0F4C5C]"
                                    }`}
                                >
                                    {p.label}
                                </button>
                            );
                        })}
                        <button
                            type="button"
                            onClick={() => selectMinutes(MAX_PREP_BUFFER_MINUTES + 60)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                                over12hWarning
                                    ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                                    : "bg-amber-100/80 text-amber-900 border-amber-300 hover:bg-amber-200/80"
                            }`}
                        >
                            {t("prepBuffer.over12hBtn") || "> 12 ore"}
                        </button>
                    </div>
                </div>
            </div>

            {over12hWarning && (
                <div
                    role="alert"
                    data-prep-over12h-alert="true"
                    className="rounded-xl border border-amber-300 bg-amber-100/80 px-3.5 py-2.5 text-xs font-semibold text-amber-950 flex items-start gap-2"
                >
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                        {t("prepBuffer.over12hNotice") ||
                            "Timpul de pregătire între rezervări consecutive poate fi setat până la maxim 12 ore (720 minute). Dacă ai nevoie de o pauză mai mare de 12 ore, ai opțiunea de a bloca manual rezervările în calendar după crearea spațiului sau serviciului, pentru orice perioadă dorești."}
                    </span>
                </div>
            )}
        </div>
    );
}
