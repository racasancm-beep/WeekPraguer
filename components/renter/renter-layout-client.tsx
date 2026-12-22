"use client";

import { useSession } from "next-auth/react";
import { isSigningOut, signOutWithConsentReset } from "@/lib/client-auth";
import { MyGenieBrand } from "@/components/brand/mygenie-brand";
import { useRouter, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Calendar, LogOut, Menu, MessageSquare, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useLanguage } from "@/lib/i18n/language-context";
import { ProfileQrCard } from "@/components/referral/profile-qr-card";
import { DeleteProfileSidebarItem } from "@/components/profile/delete-profile-sidebar-item";

export function RenterLayoutClient({
    children,
}: {
    children: React.ReactNode;
}) {
    const { data: session, status } = useSession();
    const router = useRouter();
    const pathname = usePathname();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const { t } = useLanguage();
    const userRole = (session?.user as any)?.role;
    const isAdmin = userRole === "ADMIN";
    const isOwnerOrService = userRole === "OWNER" || userRole === "SERVICE_OWNER";

    useEffect(() => {
        if (status === "unauthenticated") {
            if (isSigningOut()) return;
            router.push("/login");
        } else if (status === "authenticated" && isOwnerOrService) {
            router.replace("/owner/dashboard/bookings");
        }
    }, [status, isOwnerOrService, router]);

    if (status === "loading" || (status === "authenticated" && isOwnerOrService)) {
        return (
            <div className="min-h-screen flex items-center justify-center text-gray-500 font-medium">
                {t("common.redirecting") || "RedirecÈ›ionare cÄƒtre panoul tÄƒu..."}
            </div>
        );
    }

    if (!session) {
        return null;
    }

    const navigation = [
        { name: t("renter.nav.myBookings"), href: "/dashboard", icon: Calendar },
        { name: t("nav.explore"), href: "/explore?type=spaces", icon: Building2 },
        { name: t("nav.services"), href: "/explore?type=servicii", icon: Sparkles },
        { name: t("nav.chat") || "Chat", href: "/messages", icon: MessageSquare },
    ];

    const Sidebar = () => (
        <div className="flex min-h-full flex-col bg-[var(--role-rail-bg)] text-white border-r border-black/15 overflow-y-auto role-transition">
            <div className="p-4 border-b border-white/15 bg-black/15">
                <div className="flex items-center mb-3 px-1">
                    <Avatar className="h-9 w-9 mr-3 border-2 border-white/30 shadow-sm">
                        <AvatarFallback className="bg-white/20 text-white text-xs font-bold uppercase">
                            {session.user?.name?.[0] || session.user?.email?.[0] || "U"}
                        </AvatarFallback>
                    </Avatar>
                    <div className="overflow-hidden">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-white truncate">
                                {session.user?.name || session.user?.email?.split("@")[0] || "Member"}
                            </p>
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/25 uppercase tracking-tighter">
                                {isAdmin ? "Admin â†’ Customer" : t("renter.roleBadge")}
                            </span>
                        </div>
                        <p className="text-[11px] text-white/75 truncate">{session.user?.email}</p>
                    </div>
                </div>
                <Button
                    variant="outline"
                    className="w-full justify-start text-white hover:text-white hover:bg-white/20 border-white/25 bg-white/10 rounded-xl font-semibold text-xs"
                    onClick={() => signOutWithConsentReset("/")}
                >
                    <LogOut className="mr-2 h-4 w-4 text-white" />
                    {t("nav.signOut")}
                </Button>
            </div>

            {isAdmin && (
                <div className="p-3 bg-amber-500/20 border-b border-amber-400/30">
                    <Link href="/admin/dashboard">
                        <Button size="sm" className="w-full bg-amber-500 hover:bg-amber-600 text-gray-950 font-black text-xs">
                            <ShieldCheck className="w-4 h-4 mr-1.5" />
                            {t("owner.backToAdminHub")}
                        </Button>
                    </Link>
                </div>
            )}

            <div className="py-4 px-3">
                <nav className="space-y-1">
                    {navigation.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setIsMobileOpen(false)}
                                className={`flex items-center px-3 py-2.5 text-sm rounded-xl transition-all ${
                                    isActive
                                        ? "bg-white/20 text-white border-l-[3px] border-white shadow-sm font-bold"
                                        : "text-white/80 hover:bg-white/10 hover:text-white font-medium"
                                }`}
                            >
                                <item.icon className={`mr-3 h-5 w-5 ${isActive ? "text-white" : "text-white/70"}`} />
                                {item.name}
                            </Link>
                        );
                    })}
                    {!isAdmin && (
                        <DeleteProfileSidebarItem onCloseMobileMenu={() => setIsMobileOpen(false)} />
                    )}
                </nav>
            </div>

            {/* Bottom-Left Corner: Crisp White Referral Link Card nestled inside the Full-Color Rail */}
            {!isAdmin && (
                <div className="mt-auto pt-3 pb-20">
                    <div className="mx-3 rounded-2xl bg-white text-[#111827] shadow-lg overflow-hidden">
                        <ProfileQrCard role="CUSTOMER" />
                    </div>
                </div>
            )}
        </div>
    );

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-[#F8FAFC] dark:bg-black">
            {/* Desktop Sidebar positioned below MainNav */}
            <aside className="hidden md:block w-64 fixed top-[var(--main-nav-height,100px)] bottom-0 left-0 z-30 bg-[var(--role-rail-bg)] border-r border-black/15 overflow-y-auto shadow-2xl shadow-black/15 role-transition">
                <Sidebar />
            </aside>

            {/* Mobile Header */}
            <div className="md:hidden bg-[var(--role-rail-bg)] text-white border-b border-white/15 px-4 h-14 flex items-center justify-between role-transition">
                <MyGenieBrand variant="split" tone="dark" size="sm" wordmarkClassName="text-base font-bold" />
                <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
                    <SheetTrigger asChild>
                        <Button variant="ghost" size="icon" className="rounded-full text-white hover:bg-white/15" aria-label="Open navigation menu">
                            <Menu className="h-6 w-6 text-white" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="left" className="p-0 w-72 border-none bg-[var(--role-rail-bg)]">
                        <Sidebar />
                    </SheetContent>
                </Sheet>
            </div>

            <main className="flex-1 md:ml-64 flex flex-col overflow-y-auto">
                <div className="flex-1 p-4 md:p-6 pb-20 md:pb-6 max-w-6xl mx-auto w-full">
                    {children}
                    {!isAdmin && (
                        <div className="md:hidden pt-6 pb-8 max-w-md mx-auto w-full">
                            <ProfileQrCard role="CUSTOMER" />
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

