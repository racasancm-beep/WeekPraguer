"use client";

import { useSession } from "next-auth/react";
import { isSigningOut, signOutWithConsentReset } from "@/lib/client-auth";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Building2, Calendar, LogOut, DollarSign, Activity, ShieldCheck, MessageSquare, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/lib/i18n/language-context";
import { ProfileQrCard } from "@/components/referral/profile-qr-card";
import { useUnreadChat } from "@/lib/unread-chat-context";
import { DeleteProfileSidebarItem } from "@/components/profile/delete-profile-sidebar-item";

export function OwnerLayoutClient({
    children,
}: {
    children: React.ReactNode;
}) {
    const { data: session, status } = useSession();
    const router = useRouter();
    const pathname = usePathname();
    const { t } = useLanguage();
    const { unreadCount } = useUnreadChat();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const role = (session?.user as any)?.role;
    const isAdmin = role === "ADMIN";
    const isServiceOwner = role === "SERVICE_OWNER";
    const isOwnerOrService = role === "OWNER" || role === "SERVICE_OWNER" || isAdmin;

    useEffect(() => {
        if (status === "unauthenticated") {
            if (isSigningOut()) return;
            router.push("/login");
        } else if (status === "authenticated" && !isOwnerOrService) {
            router.push("/dashboard");
        }
    }, [status, isOwnerOrService, router]);

    if (status === "loading") {
        return <div className="min-h-screen flex items-center justify-center">{t("common.loading")}</div>;
    }

    if (!session || !isOwnerOrService) {
        return null;
    }

    const navigation = [
        {
            name: t("owner.nav.earningsGraphs"),
            href: "/owner/dashboard/earnings",
            icon: DollarSign,
        },
        {
            name: t("owner.nav.aiIntelligence"),
            href: "/owner/intelligence",
            icon: Activity,
        },
        {
            name: t("owner.nav.myListings"),
            href: "/owner/dashboard/listings",
            icon: Building2,
        },
        {
            name: t("owner.nav.bookings"),
            href: "/owner/dashboard/bookings",
            icon: Calendar,
        },
        {
            name: t("nav.chat") || "Chat",
            href: "/messages",
            icon: MessageSquare,
        },
    ];

    const SidebarContent = () => (
        <div className="flex flex-col min-h-full bg-[var(--role-rail-bg)] text-white role-transition">
            {/* Top-Left User Profile + Type + Log Out */}
            <div className="p-4 border-b border-white/15 bg-black/15">
                <div className="flex items-center mb-2 px-1">
                    <div className="relative h-9 w-9 rounded-full bg-white/20 text-white border border-white/30 flex items-center justify-center font-bold shrink-0">
                        {(session.user?.name?.[0] || session.user?.email?.[0] || "O").toUpperCase()}
                        {unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md ring-2 ring-white animate-pulse">
                                {unreadCount > 9 ? "9+" : unreadCount}
                            </span>
                        )}
                    </div>
                    <div className="ml-3 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-white truncate max-w-[110px]">
                                {session.user?.name || session.user?.email?.split("@")[0]}
                            </p>
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/25">
                                {isAdmin ? "Admin â†’ Owner" : isServiceOwner ? (t("owner.serviceOwnerRoleBadge") || "Service Owner") : t("owner.roleBadge")}
                            </span>
                        </div>
                        <p className="text-xs text-white/75 truncate max-w-[160px]">
                            {session.user?.email}
                        </p>
                    </div>
                </div>

                {unreadCount > 0 && (
                    <Link
                        href="/messages"
                        onClick={() => setMobileMenuOpen(false)}
                        className="mb-3 w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/40 text-white text-[11px] font-bold transition-colors shadow-xs"
                    >
                        <span className="flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-rose-200" />
                            <span>{unreadCount} {unreadCount === 1 ? (t("chat.newMsgSingle") || "mesaj nou Ã®n chat") : (t("chat.newMsgPlural") || "mesaje noi Ã®n chat")}</span>
                        </span>
                        <span className="text-[9px] font-black uppercase bg-rose-500 text-white px-2 py-0.5 rounded-full">
                            Chat &rarr;
                        </span>
                    </Link>
                )}

                <Button
                    variant="outline"
                    className="w-full justify-start text-white hover:text-white hover:bg-white/20 border-white/25 bg-white/10 rounded-xl font-semibold text-xs"
                    onClick={() => signOutWithConsentReset("/")}
                >
                    <LogOut className="mr-2.5 h-4 w-4 text-white" />
                    {t("nav.signOut")}
                </Button>
            </div>

            {isAdmin && (
                <div className="p-3 bg-amber-500/20 border-b border-amber-400/30">
                    <Link href="/admin/dashboard" onClick={() => setMobileMenuOpen(false)}>
                        <Button size="sm" className="w-full bg-amber-500 hover:bg-amber-600 text-gray-950 font-black text-xs">
                            <ShieldCheck className="w-4 h-4 mr-1.5" />
                            {t("owner.backToAdminHub")}
                        </Button>
                    </Link>
                </div>
            )}

            <div className="py-3 px-3 space-y-1">
                {navigation.map((item) => {
                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center px-3 py-2.5 text-sm rounded-xl transition-all ${
                                isActive
                                    ? "bg-white/20 text-white border-l-[3px] border-white font-bold shadow-sm"
                                    : "text-white/80 hover:bg-white/10 hover:text-white font-medium"
                            }`}
                        >
                            <item.icon className={`mr-3 h-5 w-5 ${isActive ? "text-white" : "text-white/70"}`} />
                            {item.name}
                        </Link>
                    );
                })}
                {!isAdmin && (
                    <DeleteProfileSidebarItem onCloseMobileMenu={() => setMobileMenuOpen(false)} />
                )}
            </div>

            {/* Bottom-Left Corner: Crisp White Referral Link Card inside the Full-Color Rail */}
            {!isAdmin && (
                <div className="mt-auto pt-3 pb-20">
                    <div className="mx-3 rounded-2xl bg-white text-[#111827] shadow-lg overflow-hidden">
                        <ProfileQrCard role={isServiceOwner ? "SERVICE_OWNER" : "OWNER"} />
                    </div>
                </div>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900">
            {/* Sidebar positioned cleanly below MainNav */}
            <div className="fixed top-[var(--main-nav-height,100px)] bottom-0 left-0 w-64 bg-[var(--role-rail-bg)] border-r border-black/15 z-30 hidden md:block overflow-y-auto shadow-2xl shadow-black/15 role-transition">
                <SidebarContent />
            </div>

            {/* Main Content */}
            <div className="md:ml-64 min-h-screen flex flex-col">
                <header className="bg-[var(--role-rail-bg)] text-white shadow-sm h-14 flex items-center justify-between px-4 md:hidden border-b border-white/15 role-transition">
                    <span className="text-base font-bold text-white">{t("owner.dashboardTitle")}</span>
                    <div className="flex items-center gap-2">
                        {isAdmin && (
                            <Link href="/admin/dashboard">
                                <Button size="sm" variant="outline" className="text-xs font-bold h-8 bg-white/15 text-white border-white/30 hover:bg-white/25">
                                    {t("owner.backToAdminHub")}
                                </Button>
                            </Link>
                        )}
                        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" size="icon" className="rounded-xl text-white hover:bg-white/15" aria-label="Open owner menu">
                                    <Menu className="h-5 w-5 text-white" />
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-72 border-none overflow-y-auto bg-[var(--role-rail-bg)]">
                                <SidebarContent />
                            </SheetContent>
                        </Sheet>
                    </div>
                </header>
                <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 md:pb-8">
                    {children}
                    {!isAdmin && (
                        <div className="md:hidden pt-6 pb-8 max-w-md mx-auto w-full">
                            <ProfileQrCard role={isServiceOwner ? "SERVICE_OWNER" : "OWNER"} />
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}

