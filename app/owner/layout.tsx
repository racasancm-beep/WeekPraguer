"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutDashboard, Building2, Calendar, LogOut, DollarSign, Activity, ShieldCheck, MessageSquare, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/lib/i18n/language-context";
import { ProfileQrCard } from "@/components/referral/profile-qr-card";
import { useUnreadChat } from "@/lib/unread-chat-context";

export default function OwnerLayout({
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
    ];

    const SidebarContent = () => (
        <div className="flex flex-col min-h-full bg-white dark:bg-gray-800">
            {/* Top-Left User Profile + Type + Log Out */}
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/40">
                <div className="flex items-center mb-2 px-1">
                    <div className="relative h-9 w-9 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center font-bold shrink-0">
                        {(session.user?.name?.[0] || session.user?.email?.[0] || "O").toUpperCase()}
                        {unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md ring-2 ring-white animate-pulse">
                                {unreadCount > 9 ? "9+" : unreadCount}
                            </span>
                        )}
                    </div>
                    <div className="ml-3 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate max-w-[110px]">
                                {session.user?.name || session.user?.email?.split("@")[0]}
                            </p>
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 border border-violet-200">
                                {isAdmin ? "Admin → Owner" : isServiceOwner ? (t("owner.serviceOwnerRoleBadge") || "Service Owner") : t("owner.roleBadge")}
                            </span>
                        </div>
                        <p className="text-xs text-gray-500 truncate max-w-[160px]">
                            {session.user?.email}
                        </p>
                    </div>
                </div>

                {unreadCount > 0 && (
                    <Link
                        href="/messages"
                        onClick={() => setMobileMenuOpen(false)}
                        className="mb-3 w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[11px] font-bold transition-colors shadow-xs"
                    >
                        <span className="flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-rose-600" />
                            <span>{unreadCount} {unreadCount === 1 ? (t("chat.newMsgSingle") || "mesaj nou în chat") : (t("chat.newMsgPlural") || "mesaje noi în chat")}</span>
                        </span>
                        <span className="text-[9px] font-black uppercase bg-rose-500 text-white px-2 py-0.5 rounded-full">
                            Chat &rarr;
                        </span>
                    </Link>
                )}

                <Button
                    variant="outline"
                    className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 bg-white rounded-xl font-semibold text-xs"
                    onClick={() => signOut({ callbackUrl: "/" })}
                >
                    <LogOut className="mr-2.5 h-4 w-4 text-red-600" />
                    {t("nav.signOut")}
                </Button>
            </div>

            {isAdmin && (
                <div className="p-3 bg-amber-50 border-b border-amber-200">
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
                            className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                                isActive
                                    ? "bg-violet-50 text-violet-700 dark:bg-violet-900/20 dark:text-violet-300 font-bold"
                                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            }`}
                        >
                            <item.icon className={`mr-3 h-5 w-5 ${isActive ? "text-violet-600" : "text-gray-400"}`} />
                            {item.name}
                        </Link>
                    );
                })}
            </div>

            {/* Bottom-Left Corner: Unique Referral QR Code with Darker Genie */}
            {!isAdmin && (
                <div className="mt-auto pb-16 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 sticky bottom-0">
                    <ProfileQrCard role={isServiceOwner ? "SERVICE_OWNER" : "OWNER"} />
                </div>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            {/* Sidebar positioned cleanly below MainNav */}
            <div className="fixed top-[116px] bottom-0 left-0 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 z-30 hidden md:block overflow-y-auto">
                <SidebarContent />
            </div>

            {/* Main Content */}
            <div className="md:ml-64 min-h-screen flex flex-col">
                <header className="bg-white dark:bg-gray-800 shadow-sm h-14 flex items-center justify-between px-4 md:hidden border-b border-gray-200 dark:border-gray-700">
                    <span className="text-base font-bold text-gray-900 dark:text-gray-100">{t("owner.dashboardTitle")}</span>
                    <div className="flex items-center gap-2">
                        {isAdmin && (
                            <Link href="/admin/dashboard">
                                <Button size="sm" variant="outline" className="text-xs font-bold h-8">
                                    {t("owner.backToAdminHub")}
                                </Button>
                            </Link>
                        )}
                        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                            <SheetTrigger asChild>
                                <Button variant="ghost" size="icon" className="rounded-xl" aria-label="Open owner menu">
                                    <Menu className="h-5 w-5" />
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-72 border-none overflow-y-auto">
                                <SidebarContent />
                            </SheetContent>
                        </Sheet>
                    </div>
                </header>
                <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 md:pb-8">
                    {children}
                </main>
            </div>
        </div>
    );
}
