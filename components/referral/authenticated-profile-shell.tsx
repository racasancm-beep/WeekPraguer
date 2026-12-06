"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
    Activity,
    Building2,
    Calendar,
    DollarSign,
    LogOut,
    MessageSquare,
    Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useLanguage } from "@/lib/i18n/language-context";
import { useUnreadChat } from "@/lib/unread-chat-context";
import { ProfileQrCard } from "@/components/referral/profile-qr-card";

const EXCLUDED_SHELL_PREFIXES = [
    "/owner",
    "/dashboard",
    "/admin",
    "/login",
    "/register",
    "/onboarding",
    "/portal",
    "/cookies",
    "/privacy",
    "/terms",
    "/gdpr",
];

export function AuthenticatedProfileShell({ children }: { children: React.ReactNode }) {
    const { data: session, status } = useSession();
    const pathname = usePathname() || "";
    const { t } = useLanguage();
    const { unreadCount } = useUnreadChat();

    const userRole = (session?.user as any)?.role as string | undefined;
    const isAdmin = userRole === "ADMIN";
    const isAuthenticatedNonAdmin =
        status === "authenticated" && Boolean(session?.user) && !isAdmin;

    const isExcludedRoute = EXCLUDED_SHELL_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix)
    );

    if (!isAuthenticatedNonAdmin || isExcludedRoute) {
        return <>{children}</>;
    }

    const isServiceOwner = userRole === "SERVICE_OWNER";
    const isOwnerOrService = userRole === "OWNER" || isServiceOwner;
    const cardRole: "OWNER" | "SERVICE_OWNER" | "CUSTOMER" = isServiceOwner
        ? "SERVICE_OWNER"
        : isOwnerOrService
        ? "OWNER"
        : "CUSTOMER";

    const roleBadgeLabel = isServiceOwner
        ? t("owner.serviceOwnerRoleBadge") || "Service Owner"
        : isOwnerOrService
        ? t("owner.roleBadge") || "Owner"
        : t("renter.roleBadge") || "Customer";

    const userName = session?.user?.name || session?.user?.email?.split("@")[0] || "Member";
    const userEmail = session?.user?.email || "";
    const userInitial = (userName?.[0] || userEmail?.[0] || "U").toUpperCase();

    const navigation = isOwnerOrService
        ? [
              { name: t("owner.nav.earningsGraphs"), href: "/owner/dashboard/earnings", icon: DollarSign },
              { name: t("owner.nav.aiIntelligence"), href: "/owner/intelligence", icon: Activity },
              { name: t("owner.nav.myListings"), href: "/owner/dashboard/listings", icon: Building2 },
              { name: t("owner.nav.bookings"), href: "/owner/dashboard/bookings", icon: Calendar },
              { name: t("nav.chat") || "Chat", href: "/messages", icon: MessageSquare },
          ]
        : [
              { name: t("renter.nav.myBookings"), href: "/dashboard", icon: Calendar },
              { name: t("nav.explore"), href: "/explore?type=spaces", icon: Building2 },
              { name: t("nav.services"), href: "/explore?type=servicii", icon: Sparkles },
              { name: t("nav.chat") || "Chat", href: "/messages", icon: MessageSquare },
          ];

    return (
        <div className="min-h-screen flex flex-col">
            {/* Persistent Left Profile Sidebar with Screenshot 2 Genie Card (Desktop) */}
            <aside
                aria-label="Profile navigation and Genie card"
                className="fixed top-[116px] bottom-0 left-0 w-64 bg-[var(--role-rail-bg)] border-r border-black/15 z-30 hidden md:block overflow-y-auto shadow-2xl shadow-black/15 role-transition"
            >
                <div className="flex flex-col min-h-full bg-[var(--role-rail-bg)] text-white role-transition">
                    <div className="p-4 border-b border-white/15 bg-black/15">
                        <div className="flex items-center mb-3 px-1">
                            <Avatar className="relative h-9 w-9 mr-3 border-2 border-white/30 shadow-sm shrink-0">
                                <AvatarFallback className="bg-white/20 text-white text-xs font-bold uppercase">
                                    {userInitial}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="text-sm font-bold text-white truncate max-w-[110px]">
                                        {userName}
                                    </p>
                                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/25 tracking-tighter">
                                        {roleBadgeLabel}
                                    </span>
                                </div>
                                <p className="text-[11px] text-white/75 truncate">{userEmail}</p>
                            </div>
                        </div>

                        {unreadCount > 0 && (
                            <Link
                                href="/messages"
                                className="mb-3 w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/40 text-white text-[11px] font-bold transition-colors shadow-xs"
                            >
                                <span className="flex items-center gap-1.5">
                                    <MessageSquare className="w-3.5 h-3.5 text-rose-200" />
                                    <span>
                                        {unreadCount}{" "}
                                        {unreadCount === 1
                                            ? t("chat.newMsgSingle") || "mesaj nou în chat"
                                            : t("chat.newMsgPlural") || "mesaje noi în chat"}
                                    </span>
                                </span>
                                <span className="text-[9px] font-black uppercase bg-rose-500 text-white px-2 py-0.5 rounded-full">
                                    Chat &rarr;
                                </span>
                            </Link>
                        )}

                        <Button
                            variant="outline"
                            className="w-full justify-start text-white hover:text-white hover:bg-white/20 border-white/25 bg-white/10 rounded-xl font-semibold text-xs"
                            onClick={() => signOut({ callbackUrl: "/" })}
                        >
                            <LogOut className="mr-2 h-4 w-4 text-white" />
                            {t("nav.signOut")}
                        </Button>
                    </div>

                    <div className="py-3 px-3 space-y-1">
                        {navigation.map((item) => {
                            const baseHref = item.href.split("?")[0];
                            const isActive =
                                baseHref === "/explore"
                                    ? pathname === "/explore"
                                    : pathname === baseHref || pathname.startsWith(`${baseHref}/`);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`flex items-center px-3 py-2.5 text-sm rounded-xl transition-all ${
                                        isActive
                                            ? "bg-white/20 text-white border-l-[3px] border-white shadow-sm font-bold"
                                            : "text-white/80 hover:bg-white/10 hover:text-white font-medium"
                                    }`}
                                >
                                    <item.icon
                                        className={`mr-3 h-5 w-5 ${isActive ? "text-white" : "text-white/70"}`}
                                    />
                                    {item.name}
                                </Link>
                            );
                        })}
                    </div>

                    {/* Bottom-Left Corner: Consistent White Genie Referral Card inside the Full-Color Rail */}
                    <div className="mt-auto pt-3 pb-20">
                        <div className="mx-3 rounded-2xl bg-white text-[#111827] shadow-lg overflow-hidden">
                            <ProfileQrCard role={cardRole} />
                        </div>
                    </div>
                </div>
            </aside>

            {/* Page Content offset right of the desktop sidebar */}
            <div className="md:pl-64 flex-1 flex flex-col">
                {children}
                {/* Mobile In-Flow Genie Referral Card (never covers page content or floating buttons) */}
                <div className="md:hidden px-4 pt-4 pb-24 max-w-md mx-auto w-full">
                    <ProfileQrCard role={cardRole} />
                </div>
            </div>
        </div>
    );
}
