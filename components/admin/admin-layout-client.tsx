"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { isSigningOut, signOutWithConsentReset } from "@/lib/client-auth";
import { MyGenieBrand } from "@/components/brand/mygenie-brand";
import {
    LayoutDashboard,
    Users,
    ShieldCheck,
    LogOut,
    Menu,
    BarChart3,
    DollarSign,
    Activity,
    Building2,
    Calendar,
    UserCheck,
    Globe,
    Mail,
    Archive,
    HardDrive
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n/language-context";

export function AdminLayoutClient({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const { data: session, status } = useSession();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const { t } = useLanguage();

    const userRole = (session?.user as any)?.role;
    const isAdmin = status === "authenticated" && userRole === "ADMIN";

    useEffect(() => {
        if (status === "unauthenticated") {
            if (isSigningOut()) return;
            router.replace("/login?callbackUrl=/admin/dashboard");
        } else if (status === "authenticated" && userRole !== "ADMIN") {
            router.replace("/");
        }
    }, [status, userRole, router]);

    if (status === "loading") return <div className="flex py-16 items-center justify-center font-bold text-[var(--role-accent)]">{t("admin.loading")}</div>;

    if (!isAdmin) return null;

    const navigation = [
        { name: t("admin.nav.graphsCommand"), href: "/admin/dashboard", icon: BarChart3 },
        { name: t("admin.nav.userProfiles"), href: "/admin/dashboard#profiles", icon: Users },
        { name: t("admin.nav.archive") || "ArhivÄƒ Profiluri", href: "/admin/dashboard#archive", icon: Archive },
        { name: t("admin.nav.siteTraffic"), href: "/admin/dashboard#site-traffic", icon: Globe },
        { name: "Memorie Cloudflare & DB", href: "/admin/dashboard#storage-memory", icon: HardDrive },
        { name: t("admin.nav.emailUsage") || "Emailuri & CotÄƒ (3.000)", href: "/admin/dashboard#email-usage", icon: Mail },
        { name: t("admin.nav.ownerEarnings"), href: "/owner/dashboard/earnings", icon: DollarSign },
        { name: t("admin.nav.ownerIntelligence"), href: "/owner/intelligence", icon: Activity },
        { name: t("admin.nav.allSpaces"), href: "/owner/dashboard/listings", icon: Building2 },
        { name: t("admin.nav.ownerBookings"), href: "/owner/dashboard/bookings", icon: Calendar },
        { name: t("admin.nav.renterDashboard"), href: "/dashboard", icon: LayoutDashboard },
        { name: t("admin.nav.verificationQueue"), href: "/admin/verification", icon: UserCheck },
    ];

    const Sidebar = () => (
        <div className="flex h-full flex-col bg-[#111827] text-white border-r border-slate-800 role-transition">
            <div className="border-b border-white/10 p-4 bg-black/25">
                <div className="flex items-center mb-3 px-1">
                    <Avatar className="h-9 w-9 mr-3 border border-amber-400/50">
                        <AvatarFallback className="bg-amber-500 text-gray-950 font-black">
                            {session?.user?.name?.[0] || "A"}
                        </AvatarFallback>
                    </Avatar>
                    <div className="overflow-hidden">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-white truncate">{session?.user?.name || "MyGenie Super Admin"}</p>
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                                ADMIN
                            </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate">{session?.user?.email}</p>
                    </div>
                </div>
                <Button
                    variant="outline"
                    className="w-full justify-start text-white hover:text-white hover:bg-white/15 border-white/20 bg-white/10 rounded-xl font-semibold text-xs"
                    onClick={() => signOutWithConsentReset("/")}
                >
                    <LogOut className="mr-2 h-4 w-4 text-white" />
                    {t("nav.signOut")}
                </Button>
            </div>
            <div className="px-4 pt-3">
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/30 px-3 py-2 text-[11px] font-bold text-amber-300">
                    {t("admin.superAdminBanner")}
                </div>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
                <nav className="space-y-1 px-3">
                    {navigation.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setIsMobileOpen(false)}
                                className={`flex items-center px-3 py-2.5 text-sm font-semibold rounded-xl transition-colors ${
                                    isActive
                                        ? "bg-amber-500/20 text-amber-300 border-l-[3px] border-amber-400 font-bold"
                                        : "text-slate-300 hover:bg-white/10 hover:text-white"
                                }`}
                            >
                                <item.icon
                                    className={`mr-3 h-5 w-5 ${
                                        isActive ? "text-amber-400" : "text-slate-400"
                                    }`}
                                />
                                {item.name}
                            </Link>
                        );
                    })}
                </nav>
            </div>
        </div>
    );

    return (
        <div className="flex flex-col md:flex-row min-h-screen bg-[#F8FAFC] dark:bg-black">
            {/* Desktop Sidebar positioned below MainNav */}
            <div className="hidden md:flex w-64 flex-col fixed top-[var(--main-nav-height,100px)] bottom-0 left-0 z-30 shadow-2xl shadow-black/20">
                <Sidebar />
            </div>

            {/* Mobile Sidebar */}
            <div className="md:hidden bg-[#111827] text-white border-b border-slate-800 px-4 h-14 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <MyGenieBrand variant="icon" tone="dark" size="sm" iconClassName="w-7 h-7" />
                    <span className="font-bold text-amber-400">MyGenie Admin</span>
                </div>
                <Sheet open={isMobileOpen} onOpenChange={setIsMobileOpen}>
                    <SheetTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Open admin menu"
                            className="text-white hover:bg-white/15"
                        >
                            <Menu className="h-6 w-6 text-white" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="left" className="p-0 w-64 border-none bg-[#111827]">
                        <Sidebar />
                    </SheetContent>
                </Sheet>
            </div>

            <main className="flex-1 md:ml-64 flex flex-col min-w-0">
                <div className="flex-1 p-4 md:p-8 pb-20 md:pb-8">
                    {children}
                </div>
            </main>
        </div>
    );
}

