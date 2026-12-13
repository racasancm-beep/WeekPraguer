"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Clock,
    ShieldCheck,
    LayoutDashboard,
    LogOut,
    MessageSquare,
    Menu,
    Building2,
    Sparkles,
    User,
    PlusCircle,
    HelpCircle,
    LogIn
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/language-context";
import { LanguageSelector } from "@/components/ui/language-selector";
import { useSession } from "next-auth/react";
import { signOutWithConsentReset } from "@/lib/client-auth";
import { ListSpaceModal } from "@/components/owner/list-space-modal";
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle
} from "@/components/ui/sheet";
import { useUnreadChat } from "@/lib/unread-chat-context";

export function MainNav() {
    const { t } = useLanguage();
    const pathname = usePathname();
    const isHomePage = pathname === "/";
    const { data: session, status } = useSession();
    const { unreadCount } = useUnreadChat();
    const [listSpaceModalOpen, setListSpaceModalOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [isScrolled, setIsScrolled] = useState(false);
    const navContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const updateScroll = () => {
            setIsScrolled(window.scrollY > 36);
        };
        updateScroll();
        window.addEventListener("scroll", updateScroll, { passive: true });
        return () => window.removeEventListener("scroll", updateScroll);
    }, [pathname]);

    useEffect(() => {
        const el = navContainerRef.current;
        if (!el) return;
        const setNavHeight = () => {
            const h = Math.ceil(el.getBoundingClientRect().height);
            if (h > 0) {
                document.documentElement.style.setProperty("--main-nav-height", `${h}px`);
            }
        };
        setNavHeight();
        if (typeof ResizeObserver === "undefined") {
            window.addEventListener("resize", setNavHeight);
            return () => window.removeEventListener("resize", setNavHeight);
        }
        const observer = new ResizeObserver(setNavHeight);
        observer.observe(el);
        return () => observer.disconnect();
    }, [pathname, status]);

    const role = (session?.user as any)?.role;
    const isAdmin = role === "ADMIN";
    const isServiceOwner = role === "SERVICE_OWNER";
    const isOwner = role === "OWNER" || isServiceOwner;
    const isOwnerOrAdmin = isOwner || isAdmin;
    const hasDashboardSidebar = Boolean(
        pathname && (pathname.startsWith("/owner") || pathname.startsWith("/dashboard"))
    );
    const isTransparentHeroNav = isHomePage && !isScrolled;
    const listSpaceHref = session ? "/owner/dashboard/listings/create" : "/register?role=OWNER&mode=owner";
    const loginNavHref =
        pathname && pathname.startsWith("/spaces/")
            ? `/login?callbackUrl=${encodeURIComponent(pathname)}`
            : "/login";
    const tickerText = t("nav.tickerText");

    const userName = session?.user?.name || session?.user?.email?.split("@")[0] || "";
    const userEmail = session?.user?.email || "";
    const userInitial = (userName?.[0] || userEmail?.[0] || "U").toUpperCase();
    const userRoleLabel = isAdmin
        ? "ADMIN"
        : isServiceOwner
        ? (t("owner.serviceOwnerRoleBadge") || "SERVICE OWNER")
        : isOwner
        ? t("owner.roleBadge")
        : t("renter.roleBadge");

    return (
        <div
            ref={navContainerRef}
            className={`${isHomePage ? "fixed top-0 left-0 right-0" : "sticky top-0 w-full"} z-50 transition-all duration-300`}
            suppressHydrationWarning
        >
            {/* Top Scrolling Ticker Bar */}
            <div
                className={`text-white text-sm sm:text-base py-2.5 sm:py-3 overflow-hidden border-b role-transition ${
                    isTransparentHeroNav
                        ? "bg-[#111827]/75 backdrop-blur-sm border-white/10 shadow-none"
                        : "bg-[var(--role-rail-bg)] border-black/10 shadow-sm"
                }`}
            >
                <div className="animate-marquee-left whitespace-nowrap font-bold tracking-wide leading-snug">
                    <span className="mx-8">{tickerText}</span>
                    <span className="mx-8" aria-hidden="true">• {tickerText}</span>
                </div>
            </div>

            {/* Second Navigation Bar */}
            <nav
                className={`w-full role-transition ${
                    isTransparentHeroNav
                        ? "bg-gradient-to-b from-[#111827]/75 via-[#111827]/35 to-transparent border-b border-white/10 shadow-none"
                        : "bg-white/95 backdrop-blur-xl border-b border-[#E2E8F0] shadow-sm"
                }`}
            >
                <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-6 min-h-[58px] sm:min-h-[68px] py-1.5 flex justify-between items-center gap-2 sm:gap-3">
                    {/* Top-Left Corner: Logged-in User Profile + Brand Logo */}
                    <div className="flex items-center gap-2.5 sm:gap-5 min-w-0">
                        {status === "authenticated" && session?.user && (
                            <>
                                {/* Mobile-only compact user avatar */}
                                <Link
                                    href={isOwner ? "/owner/dashboard/bookings" : isAdmin ? "/admin/dashboard" : "/dashboard"}
                                    className={`relative flex sm:hidden h-9 w-9 rounded-full items-center justify-center font-bold text-sm shrink-0 border shadow-xs role-transition ${
                                        isTransparentHeroNav
                                            ? "bg-white/20 text-white border-white/30 backdrop-blur-md"
                                            : "bg-[var(--role-accent-tint)] text-[var(--role-accent)] border-[var(--role-accent-border)]"
                                    }`}
                                    title={userName}
                                >
                                    {userInitial}
                                    {unreadCount > 0 && (
                                        <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md ring-2 ring-white animate-pulse">
                                            {unreadCount > 9 ? "9+" : unreadCount}
                                        </span>
                                    )}
                                </Link>

                                {/* Desktop / Tablet full user box (hidden when dashboard sidebar renders its own profile box) */}
                                <div
                                    className={`${hasDashboardSidebar ? "hidden" : "hidden sm:flex"} items-center gap-2.5 sm:gap-3 rounded-2xl px-2.5 sm:px-3.5 py-1.5 shadow-sm border role-transition ${
                                        isTransparentHeroNav
                                            ? "bg-white/15 backdrop-blur-md border-white/25"
                                            : "bg-[#F8FAFC] border-[#CBD5E1]"
                                    }`}
                                >
                                    <Link
                                        href={isOwner ? "/owner/dashboard/bookings" : isAdmin ? "/admin/dashboard" : "/dashboard"}
                                        className="flex items-center gap-2.5 sm:gap-3 hover:opacity-85 transition-opacity min-w-0 cursor-pointer"
                                        title={isOwner ? (t("nav.ownerDashboard") || "Owner Dashboard") : (t("nav.dashboard") || "Dashboard")}
                                    >
                                        <div
                                            className={`relative h-9 w-9 rounded-full flex items-center justify-center font-bold text-sm shrink-0 role-transition ${
                                                isTransparentHeroNav
                                                    ? "bg-white/20 text-white"
                                                    : "bg-[var(--role-accent)] text-white"
                                            }`}
                                        >
                                            {userInitial}
                                            {unreadCount > 0 && (
                                                <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md ring-2 ring-white animate-pulse">
                                                    {unreadCount > 9 ? "9+" : unreadCount}
                                                </span>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span
                                                    className={`text-sm font-bold truncate max-w-[110px] sm:max-w-[150px] ${
                                                        isTransparentHeroNav ? "text-white" : "text-[#111827]"
                                                    }`}
                                                >
                                                    {userName}
                                                </span>
                                                <span
                                                    className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border role-transition ${
                                                        isTransparentHeroNav
                                                            ? "bg-white/20 text-white border-white/30"
                                                            : isAdmin
                                                            ? "bg-amber-100 text-amber-900 border-amber-300"
                                                            : "bg-[var(--role-accent-tint)] text-[var(--role-accent)] border-[var(--role-accent-border)]"
                                                    }`}
                                                >
                                                    {userRoleLabel}
                                                </span>
                                                {unreadCount > 0 && (
                                                    <span
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shadow-xs animate-pulse"
                                                        title="Mesaje noi în chat"
                                                    >
                                                        <MessageSquare className="w-2.5 h-2.5 fill-current" />
                                                        <span>{unreadCount} {unreadCount === 1 ? (t("chat.newMsgSingle") || "mesaj nou") : (t("chat.newMsgPlural") || "mesaje noi")}</span>
                                                    </span>
                                                )}
                                            </div>
                                            {userEmail && (
                                                <p
                                                    className={`text-[11px] truncate max-w-[130px] sm:max-w-[180px] ${
                                                        isTransparentHeroNav ? "text-white/75" : "text-gray-500"
                                                    }`}
                                                >
                                                    {userEmail}
                                                </p>
                                            )}
                                        </div>
                                    </Link>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => signOutWithConsentReset("/")}
                                        className={`font-semibold text-xs rounded-xl px-2.5 sm:px-3 h-9 flex items-center gap-1.5 shrink-0 ${
                                            isTransparentHeroNav
                                                ? "border-white/30 text-white hover:text-white hover:bg-white/20 bg-white/10"
                                                : "border-red-200 text-red-600 hover:text-red-700 hover:bg-red-50 bg-white"
                                        }`}
                                    >
                                        <LogOut className={`w-4 h-4 shrink-0 ${isTransparentHeroNav ? "text-white" : "text-red-600"}`} />
                                        <span>{t("nav.signOut")}</span>
                                    </Button>
                                </div>
                            </>
                        )}

                        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
                            <div
                                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-300 role-transition ${
                                    isTransparentHeroNav
                                        ? "bg-[var(--role-accent)]/95 backdrop-blur-md shadow-black/25 border border-white/20"
                                        : "bg-[var(--role-accent)] shadow-black/10"
                                }`}
                            >
                                <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                            </div>
                            <span
                                className={`text-base sm:text-2xl font-black tracking-tight transition-colors ${
                                    isTransparentHeroNav
                                        ? "text-white drop-shadow-sm"
                                        : "text-[#111827] group-hover:text-[var(--role-accent)]"
                                }`}
                            >
                                My<span className={isTransparentHeroNav ? "text-[#93C5FD]" : "text-[var(--role-accent)]"}>Genie</span>
                            </span>
                        </Link>
                    </div>

                    <div className="hidden lg:flex items-center gap-3 xl:gap-4">
                        <Link
                            href="/how-it-works"
                            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl role-transition ${
                                isTransparentHeroNav
                                    ? "font-semibold text-white/90 hover:text-white hover:bg-white/15"
                                    : pathname === "/how-it-works"
                                    ? "bg-[var(--role-accent-tint)] font-bold text-[var(--role-accent)]"
                                    : "font-semibold text-gray-600 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)]"
                            }`}
                        >
                            <HelpCircle className="w-7 h-7" strokeWidth={2.5} />
                            <span className="text-[11px] leading-tight whitespace-nowrap">
                                {t("nav.howItWorks")}
                            </span>
                        </Link>
                        {!isServiceOwner && (
                            <Link
                                href="/explore?type=spaces"
                                className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl role-transition ${
                                    isTransparentHeroNav
                                        ? "font-semibold text-white/90 hover:text-white hover:bg-white/15"
                                        : isOwner
                                        ? "opacity-45 hover:opacity-100 font-medium text-gray-500 hover:text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/50"
                                        : "font-semibold text-gray-600 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)]"
                                }`}
                            >
                                <Building2 className="w-7 h-7" strokeWidth={2.5} />
                                <span className="text-[11px] leading-tight whitespace-nowrap">
                                    {t("nav.explore")}
                                </span>
                            </Link>
                        )}
                        
                        <Link
                            href="/explore?type=servicii"
                            className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl role-transition ${
                                isTransparentHeroNav
                                    ? "font-semibold text-white/90 hover:text-white hover:bg-white/15"
                                    : isOwner
                                    ? "opacity-45 hover:opacity-100 font-medium text-gray-500 hover:text-[var(--role-accent)] hover:bg-[var(--role-accent-tint)]/50"
                                    : "font-semibold text-gray-600 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)]"
                            }`}
                        >
                            <Sparkles className="w-7 h-7" strokeWidth={2.5} />
                            <span className="text-[11px] leading-tight whitespace-nowrap">
                                {t("nav.services")}
                            </span>
                        </Link>

                        {session?.user && (
                            <Link
                                href="/messages"
                                className={`relative flex items-center gap-1.5 text-sm role-transition ${
                                    isTransparentHeroNav
                                        ? "font-bold text-white hover:text-[#93C5FD] bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-2 rounded-xl backdrop-blur-md"
                                        : isOwner
                                        ? "font-black text-[var(--role-accent)] bg-[var(--role-accent-tint)] hover:opacity-90 border-2 border-[var(--role-accent-border)] px-3.5 py-2 rounded-xl shadow-sm hover:scale-105"
                                        : "font-bold text-gray-700 hover:text-[var(--role-accent)]"
                                }`}
                            >
                                <MessageSquare className={`w-4 h-4 ${isTransparentHeroNav ? "text-[#93C5FD]" : "text-[var(--role-accent)]"}`} />
                                <span>{t("nav.chat") || "Chat"}</span>
                                {unreadCount > 0 && (
                                    <span className="flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs animate-pulse">
                                        {unreadCount > 9 ? "9+" : unreadCount}
                                    </span>
                                )}
                            </Link>
                        )}

                        {isAdmin ? (
                            <Link
                                href="/admin/dashboard"
                                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111827] text-amber-400 border border-amber-500/40 text-xs font-black uppercase tracking-wider hover:bg-[#1F2937] role-transition"
                            >
                                <ShieldCheck className="w-4 h-4 text-amber-400" />
                                {t("nav.adminHub")}
                            </Link>
                        ) : isOwner ? (
                            !hasDashboardSidebar && (
                                <Link
                                    href="/owner/dashboard/bookings"
                                    data-nav-dashboard-btn="true"
                                    className="flex items-center gap-1.5 text-sm font-black text-white bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] px-4 py-2 rounded-xl shadow-md border border-white/15 hover:scale-105 role-transition"
                                >
                                    <LayoutDashboard className="w-4 h-4 text-white" />
                                    <span>{t("nav.dashboard")}</span>
                                </Link>
                            )
                        ) : session ? (
                            !hasDashboardSidebar && (
                                <Link
                                    href="/dashboard"
                                    data-nav-dashboard-btn="true"
                                    className={`flex items-center gap-1.5 text-sm font-bold px-3.5 py-2 rounded-xl role-transition ${
                                        isTransparentHeroNav
                                            ? "text-white bg-white/15 hover:bg-white/25 border border-white/25"
                                            : "text-white bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)]"
                                    }`}
                                >
                                    <LayoutDashboard className="w-4 h-4" />
                                    <span>{t("nav.dashboard")}</span>
                                </Link>
                            )
                        ) : (
                            <Link
                                href={loginNavHref}
                                className={`flex flex-col items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl role-transition ${
                                    isTransparentHeroNav
                                        ? "font-semibold text-white/90 hover:text-white hover:bg-white/15"
                                        : pathname === "/login"
                                        ? "bg-[var(--role-accent-tint)] font-bold text-[var(--role-accent)]"
                                        : "font-semibold text-gray-600 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)]"
                                }`}
                            >
                                <LogIn className="w-7 h-7" strokeWidth={2.5} />
                                <span className="text-[11px] leading-tight whitespace-nowrap">
                                    {t("nav.login")}
                                </span>
                            </Link>
                        )}

                        <LanguageSelector variant="dropdown" theme={isTransparentHeroNav ? "dark" : "light"} />

                        {!session && !isHomePage && (
                            <Button
                                onClick={() => setListSpaceModalOpen(true)}
                                className="bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white rounded-2xl px-5 h-11 font-bold shadow-md role-transition hover:-translate-y-0.5 active:translate-y-0"
                            >
                                {t("nav.listSpaceOrService") || "List a Space / Service Owner"}
                            </Button>
                        )}
                    </div>

                    <ListSpaceModal
                        open={listSpaceModalOpen}
                        onOpenChange={setListSpaceModalOpen}
                    />

                    <div className="flex lg:hidden items-center gap-2">
                        <LanguageSelector variant="dropdown" theme={isTransparentHeroNav ? "dark" : "light"} />
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setMobileMenuOpen(true)}
                            className={`relative h-10 w-10 p-0 rounded-2xl border flex items-center justify-center shadow-xs role-transition ${
                                isTransparentHeroNav
                                    ? "bg-white/15 backdrop-blur-md border-white/30 text-white hover:bg-white/25"
                                    : "bg-[var(--role-accent-tint)] border-[var(--role-accent-border)] text-[var(--role-accent)] hover:opacity-90"
                            }`}
                            aria-label="Open mobile menu"
                        >
                            <Menu className={`w-5 h-5 ${isTransparentHeroNav ? "text-white" : "text-[var(--role-accent)]"}`} />
                            {unreadCount > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs animate-pulse">
                                    {unreadCount > 9 ? "9+" : unreadCount}
                                </span>
                            )}
                        </Button>
                    </div>

                    {/* Mobile Navigation Drawer */}
                    <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                        <SheetContent side="right" className="w-[85vw] max-w-sm p-0 flex flex-col bg-white">
                            <SheetHeader className="p-4 border-b border-gray-100 flex flex-row items-center justify-between text-left">
                                <SheetTitle className="flex items-center gap-2">
                                    <div className="w-8 h-8 bg-[var(--role-accent)] rounded-xl flex items-center justify-center shadow-xs role-transition">
                                        <Clock className="w-4 h-4 text-white" />
                                    </div>
                                    <span className="text-lg font-black tracking-tight text-[#111827]">
                                        My<span className="text-[var(--role-accent)]">Genie</span>
                                    </span>
                                </SheetTitle>
                            </SheetHeader>

                            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                {/* Logged in user profile card */}
                                {status === "authenticated" && session?.user ? (
                                    <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                                        <div className="flex items-center gap-3">
                                            <div className="relative h-10 w-10 rounded-full bg-[var(--role-accent)] text-white flex items-center justify-center font-bold text-base shrink-0 role-transition">
                                                {userInitial}
                                                {unreadCount > 0 && (
                                                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-xs animate-pulse">
                                                        {unreadCount > 9 ? "9+" : unreadCount}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-sm font-bold text-[#111827] truncate">
                                                        {userName}
                                                    </span>
                                                    <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border role-transition ${
                                                        isAdmin
                                                            ? "bg-amber-100 text-amber-900 border-amber-300"
                                                            : "bg-[var(--role-accent-tint)] text-[var(--role-accent)] border-[var(--role-accent-border)]"
                                                    }`}>
                                                        {userRoleLabel}
                                                    </span>
                                                </div>
                                                {userEmail && (
                                                    <p className="text-xs text-gray-500 truncate">{userEmail}</p>
                                                )}
                                            </div>
                                        </div>
                                        {unreadCount > 0 && (
                                            <Link
                                                href="/messages"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="flex items-center justify-between p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold hover:bg-rose-100 transition-colors shadow-xs"
                                            >
                                                <span className="flex items-center gap-1.5">
                                                    <MessageSquare className="w-3.5 h-3.5 text-rose-600" />
                                                    <span>{unreadCount} {unreadCount === 1 ? (t("chat.newMsgSingle") || "mesaj nou în chat") : (t("chat.newMsgPlural") || "mesaje noi în chat")}</span>
                                                </span>
                                                <span className="text-[10px] font-black uppercase bg-rose-500 text-white px-2 py-0.5 rounded-full">
                                                    Chat &rarr;
                                                </span>
                                            </Link>
                                        )}
                                    </div>
                                ) : (
                                    <div className="p-3 rounded-2xl bg-[var(--role-accent-tint)]/70 border border-[var(--role-accent-border)] text-xs text-[#111827] font-medium">
                                        {t("nav.welcomeGuest") || "Bine ai venit pe MyGenie! Închiriază spații și servicii flexibile cu ora."}
                                    </div>
                                )}

                                {/* Main Navigation Links */}
                                <div className="space-y-1">
                                    <Link
                                        href="/how-it-works"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-sm role-transition ${
                                            pathname === "/how-it-works"
                                                ? "bg-[var(--role-accent-tint)] text-[var(--role-accent)]"
                                                : "text-gray-800 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)]"
                                        }`}
                                    >
                                        <HelpCircle className="w-4 h-4 text-[var(--role-accent)]" />
                                        <span>{t("nav.howItWorks")}</span>
                                    </Link>

                                    {!isServiceOwner && (
                                        <Link
                                            href="/explore?type=spaces"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-sm text-gray-800 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)] role-transition"
                                        >
                                            <Building2 className="w-4 h-4 text-[var(--role-accent)]" />
                                            <span>{t("nav.explore")}</span>
                                        </Link>
                                    )}

                                    <Link
                                        href="/explore?type=servicii"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-sm text-gray-800 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)] role-transition"
                                    >
                                        <Sparkles className="w-4 h-4 text-[var(--role-accent)]" />
                                        <span>{t("nav.services")}</span>
                                    </Link>

                                    {session?.user && (
                                        <Link
                                            href="/messages"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="flex items-center justify-between px-3 py-2.5 rounded-xl font-bold text-sm text-gray-800 hover:bg-[var(--role-accent-tint)]/60 hover:text-[var(--role-accent)] role-transition"
                                        >
                                            <div className="flex items-center gap-3">
                                                <MessageSquare className="w-4 h-4 text-[var(--role-accent)]" />
                                                <span>{t("nav.chat") || "Chat"}</span>
                                            </div>
                                            {unreadCount > 0 && (
                                                <span className="flex h-5 min-w-[20px] px-1.5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white shadow-xs animate-pulse">
                                                    {unreadCount > 9 ? "9+" : unreadCount}
                                                </span>
                                            )}
                                        </Link>
                                    )}

                                    {isAdmin ? (
                                        <Link
                                            href="/admin/dashboard"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-sm text-amber-400 bg-[#111827] border border-amber-500/30 hover:bg-[#1F2937] role-transition"
                                        >
                                            <ShieldCheck className="w-4 h-4 text-amber-400" />
                                            <span>{t("nav.adminHub")}</span>
                                        </Link>
                                    ) : isOwner ? (
                                        !hasDashboardSidebar && (
                                            <Link
                                                href="/owner/dashboard/bookings"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-sm text-white bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] role-transition shadow-xs"
                                            >
                                                <LayoutDashboard className="w-4 h-4 text-white" />
                                                <span>{t("nav.dashboard")}</span>
                                            </Link>
                                        )
                                    ) : session ? (
                                        !hasDashboardSidebar && (
                                            <Link
                                                href="/dashboard"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-sm text-white bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] role-transition"
                                            >
                                                <LayoutDashboard className="w-4 h-4 text-white" />
                                                <span>{t("nav.dashboard")}</span>
                                            </Link>
                                        )
                                    ) : null}
                                </div>

                                <div className="border-t border-gray-100 pt-3 space-y-2">
                                    <div className="flex items-center justify-between px-1">
                                        <span className="text-xs font-bold text-gray-500">{t("common.selectLanguage") || "Limbă / Language"}</span>
                                        <LanguageSelector variant="dropdown" />
                                    </div>
                                </div>
                            </div>

                            {/* Mobile Drawer Footer CTA */}
                            <div className="p-4 border-t border-gray-100 bg-gray-50/70 space-y-2">
                                {!session ? (
                                    <>
                                        {!isHomePage && (
                                            <Button
                                                onClick={() => {
                                                    setMobileMenuOpen(false);
                                                    setListSpaceModalOpen(true);
                                                }}
                                                className="w-full bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold h-11 rounded-xl shadow-sm text-xs role-transition"
                                            >
                                                <PlusCircle className="w-4 h-4 mr-1.5" />
                                                {t("nav.listSpaceOrService") || "List a Space / Service Owner"}
                                            </Button>
                                        )}

                                        <Link
                                            href={loginNavHref}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="block w-full"
                                        >
                                            <Button
                                                variant="outline"
                                                className="w-full border-gray-300 text-gray-800 font-bold h-10 rounded-xl text-xs hover:bg-gray-100"
                                            >
                                                <User className="w-4 h-4 mr-1.5" />
                                                {t("nav.login")}
                                            </Button>
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        {isOwnerOrAdmin && (
                                            <Link
                                                href="/owner/dashboard/listings/create"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="block w-full"
                                            >
                                                <Button className="w-full bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold h-11 rounded-xl shadow-sm text-xs role-transition">
                                                    <PlusCircle className="w-4 h-4 mr-1.5" />
                                                    {t("service.addNewServiceBtn") || "+ Adaugă Spațiu / Serviciu"}
                                                </Button>
                                            </Link>
                                        )}

                                        <Button
                                            variant="outline"
                                            onClick={() => {
                                                setMobileMenuOpen(false);
                                                signOutWithConsentReset("/");
                                            }}
                                            className="w-full border-red-200 text-red-600 hover:text-red-700 hover:bg-red-50 font-bold h-10 rounded-xl text-xs"
                                        >
                                            <LogOut className="w-4 h-4 mr-1.5" />
                                            {t("nav.signOut")}
                                        </Button>
                                    </>
                                )}
                            </div>
                        </SheetContent>
                    </Sheet>
                </div>
            </nav>
        </div>
    );
}
