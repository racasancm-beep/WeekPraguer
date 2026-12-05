"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { ROLE_THEMES, resolveRoleThemeKey, type RoleThemeTokens } from "@/lib/theme/role-theme";

export function useRoleTheme(): RoleThemeTokens {
    const { data: session } = useSession();
    const role = (session?.user as any)?.role as string | undefined;
    const key = resolveRoleThemeKey(role);
    return ROLE_THEMES[key];
}

export function RoleThemeSync() {
    const { data: session } = useSession();
    const role = (session?.user as any)?.role as string | undefined;
    const key = resolveRoleThemeKey(role);

    useEffect(() => {
        document.documentElement.dataset.roleTheme = key;
    }, [key]);

    return null;
}
