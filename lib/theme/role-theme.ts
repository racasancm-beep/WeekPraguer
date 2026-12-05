export type RoleThemeKey = "public" | "renter" | "owner" | "service_owner" | "admin";

export interface RoleThemeTokens {
    key: RoleThemeKey;
    accent: string;
    accentHover: string;
    accentTint: string;
    accentBorder: string;
    railBg: string;
    railHighlight: string;
    chartFill: string;
}

export const ROLE_THEMES: Record<RoleThemeKey, RoleThemeTokens> = {
    public: {
        key: "public",
        accent: "#0F5C66",
        accentHover: "#0B4750",
        accentTint: "#E0F2F3",
        accentBorder: "#B4DCE0",
        railBg: "#0F5C66",
        railHighlight: "#93C5FD",
        chartFill: "#0F5C66",
    },
    renter: {
        key: "renter",
        accent: "#0F5C66",
        accentHover: "#0B4750",
        accentTint: "#E0F2F3",
        accentBorder: "#99D1D6",
        railBg: "#0F5C66",
        railHighlight: "#FFFFFF",
        chartFill: "#0F5C66",
    },
    owner: {
        key: "owner",
        accent: "#1E3A8A",
        accentHover: "#172E6E",
        accentTint: "#DBEAFE",
        accentBorder: "#93C5FD",
        railBg: "#1E3A8A",
        railHighlight: "#FFFFFF",
        chartFill: "#1E3A8A",
    },
    service_owner: {
        key: "service_owner",
        accent: "#1F6E58",
        accentHover: "#175745",
        accentTint: "#D1FAE5",
        accentBorder: "#6EE7B7",
        railBg: "#1F6E58",
        railHighlight: "#FFFFFF",
        chartFill: "#1F6E58",
    },
    admin: {
        key: "admin",
        accent: "#111827",
        accentHover: "#1F2937",
        accentTint: "#FEF3C7",
        accentBorder: "#FCD34D",
        railBg: "#111827",
        railHighlight: "#F59E0B",
        chartFill: "#D97706",
    },
};

export function resolveRoleThemeKey(role?: string | null): RoleThemeKey {
    if (role === "RENTER") return "renter";
    if (role === "OWNER") return "owner";
    if (role === "SERVICE_OWNER") return "service_owner";
    if (role === "ADMIN") return "admin";
    return "public";
}
