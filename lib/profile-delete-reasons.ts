export interface SelfDeleteReason {
    code:
        | "NO_LONGER_NEEDED"
        | "FOUND_ALTERNATIVE"
        | "LOW_ACTIVITY"
        | "TECHNICAL_USABILITY"
        | "COST_PRIVACY";
    labelKey: string;
    labelRo: string;
    labelEn: string;
}

export const SELF_DELETE_REASONS: readonly SelfDeleteReason[] = [
    {
        code: "NO_LONGER_NEEDED",
        labelKey: "profile.reasonNoLongerNeeded",
        labelRo: "Nu mai am nevoie de platformă / activitate încheiată",
        labelEn: "No longer need the platform / activity ended",
    },
    {
        code: "FOUND_ALTERNATIVE",
        labelKey: "profile.reasonFoundAlternative",
        labelRo: "Am găsit o altă platformă sau soluție",
        labelEn: "Found another platform or solution",
    },
    {
        code: "LOW_ACTIVITY",
        labelKey: "profile.reasonLowActivity",
        labelRo: "Prea puține rezervări sau oferte potrivite",
        labelEn: "Too few bookings or relevant offers",
    },
    {
        code: "TECHNICAL_USABILITY",
        labelKey: "profile.reasonTechnical",
        labelRo: "Dificultăți de utilizare sau probleme tehnice",
        labelEn: "Usability difficulties or technical issues",
    },
    {
        code: "COST_PRIVACY",
        labelKey: "profile.reasonCostPrivacy",
        labelRo: "Preocupări legate de costuri sau confidențialitatea datelor",
        labelEn: "Cost or data privacy concerns",
    },
];
