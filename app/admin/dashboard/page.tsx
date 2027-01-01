"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Home,
    DollarSign,
    Activity,
    TrendingUp,
    ShieldCheck,
    UserCircle,
    ExternalLink,
    Eye,
    Search,
    Building2,
    Calendar,
    BarChart3,
    CheckCircle2,
    X,
    Clock,
    AlertTriangle,
    Trash2,
    MessageSquare,
    HelpCircle,
    ShieldAlert,
    CreditCard,
    Mail,
    Send,
    Loader2,
    Check,
    Sparkles,
    Globe,
    MapPin,
    Monitor,
    Smartphone,
    Tablet,
    Archive
} from "lucide-react";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    Legend,
    LineChart,
    Line,
    AreaChart,
    Area,
    CartesianGrid,
    ReferenceLine
} from "recharts";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { StorageMemoryMonitor } from "@/components/admin/storage-memory-monitor";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { useLanguage } from "@/lib/i18n/language-context";
import { BookingPriceBreakdown } from "@/components/booking/booking-price-breakdown";
import { DarkerGenieBadge } from "@/components/referral/darker-genie-badge";

interface ProfileSpace {
    id: string;
    name: string;
    city: string;
    hourlyRate: number;
    dailyRate: number;
    capacity: number;
    active: boolean;
}

interface ProfileBooking {
    id: string;
    spaceName: string;
    city: string;
    startTime: string;
    endTime: string;
    totalPrice: number;
    platformFee?: number;
    ownerNet?: number;
    accessCode?: string | null;
    status: string;
}

interface UserProfile {
    id: string;
    name: string;
    email: string;
    role: "RENTER" | "OWNER" | "SERVICE_OWNER" | "ADMIN";
    phone: string;
    companyName: string;
    billingAddress: string;
    verified: boolean;
    subscriptionTier: string;
    createdAt: string;
    spacesCount: number;
    bookingsCount: number;
    totalRenterSpend: number;
    totalOwnerEarned: number;
    genieLevel?: number | null;
    confirmedReferrals?: number | null;
    pendingReferrals?: number | null;
    genieLevelName?: string | null;
    genieColorHex?: string | null;
    ownedSpaces: ProfileSpace[];
    recentBookings: ProfileBooking[];
}

interface ArchivedProfileSpace {
    id: string;
    name: string;
    city: string;
    address: string;
    category?: string | null;
    isService: boolean;
    serviceCategory?: string | null;
    hourlyRate: number;
    dailyRate: number;
    capacity: number;
    size: number;
}

interface ArchivedProfileItem {
    id: string;
    originalUserId: string;
    userName: string;
    role: string;
    email?: string | null;
    phone?: string | null;
    companyName?: string | null;
    vatId?: string | null;
    billingAddress?: string | null;
    spacesList: ArchivedProfileSpace[];
    totalSpacesCount: number;
    totalBookingsCount: number;
    lifetimeOwnerEarnings: number;
    lifetimeRenterSpend: number;
    lifetimeAdminCommission: number;
    deletedBy: string;
    deletionReason?: string | null;
    deletedAt: string;
    detailsPurged: boolean;
    detailsPurgedAt?: string | null;
}

interface GenieLevelCorrelationPoint {
    level: number;
    levelLabel: string;
    customers: number;
    owners: number;
    totalProfiles: number;
    customerNames: string[];
    ownerNames: string[];
}

interface PendingOver24hItem {
    bookingId: string;
    spaceId: string;
    spaceName: string;
    city: string;
    address: string;
    ownerId: string;
    ownerName: string;
    ownerEmail: string;
    ownerPhone: string;
    renterName: string;
    renterEmail: string;
    startTime: string;
    endTime: string;
    createdAt: string;
    requestedPeriod: string;
    hoursPending: number;
    chartLabel: string;
}

interface AdminData {
    users: {
        renters: UserProfile[];
        owners: UserProfile[];
        admins: UserProfile[];
        all: UserProfile[];
    };
    archivedProfiles?: ArchivedProfileItem[];
    totalSpaces: number;
    totalBookings: number;
    totalRevenue: number;
    globalFinancials: {
        totalRenterSpend: number;
        totalOwnerYield: number;
        totalAdminShare: number;
    };
    pendingOver24h?: PendingOver24hItem[];
    genieLevelDistribution?: GenieLevelCorrelationPoint[];
    genieSummary?: {
        totalEligibleProfiles: number;
        avgCustomerLevel: number;
        avgOwnerLevel: number;
        highestGenieLevel: number;
        totalConfirmedReferrals: number;
    };
    emailUsage?: {
        monthlyLimit: number;
        provider: "resend" | "cloudflare" | "none" | string;
        fromAddress: string;
        currentMonthLabel: string;
        sentThisMonth: number;
        failedThisMonth: number;
        remaining: number;
        usedPercent: number;
        monthlySeries: {
            month: string;
            sent: number;
            failed: number;
            limit: number;
            usedPercent: number;
            byCategory?: Record<string, number>;
        }[];
        byCategory: Record<string, number>;
    };
    siteTraffic?: {
        totalPageViews: number;
        viewsLast30Days: number;
        viewsToday: number;
        uniqueVisitors30d: number;
        selectedRange?: {
            from: string;
            to: string;
            minDate: string;
            maxDate: string;
            daysCount: number;
        };
        securitySummary?: {
            totalAiBotHits: number;
            totalRiskyHits: number;
            flaggedIpCount: number;
        };
        dailyTrend: {
            date: string;
            isoDate?: string;
            pageViews: number;
            uniqueVisitors: number;
            aiBotHits?: number;
            riskyHits?: number;
            aiAndRiskyHits?: number;
            ipBreakdown?: {
                ip: string;
                location: string;
                views: number;
                device: string;
                role: string;
                pages: { path: string; count: number }[];
                riskLevel: "clean" | "ai" | "risky";
                riskLabel: string;
                reason: string | null;
                lastSeen: string;
            }[];
        }[];
        topPages: {
            path: string;
            views: number;
            uniqueVisitors: number;
        }[];
        topReferrers: {
            source: string;
            views: number;
        }[];
        deviceBreakdown: {
            desktop: number;
            mobile: number;
            tablet: number;
        };
        deviceTrafficDetails?: {
            desktop: { ip: string; location: string; views: number; uniqueVisitors: number; lastSeen: string }[];
            mobile: { ip: string; location: string; views: number; uniqueVisitors: number; lastSeen: string }[];
            tablet: { ip: string; location: string; views: number; uniqueVisitors: number; lastSeen: string }[];
        };
        ga4Configured: boolean;
        ga4MeasurementId: string | null;
    };
    activityTrend: {
        month: string;
        booked: number;
        available: number;
        renterRevenue: number;
        ownerRevenue: number;
        adminRevenue: number;
    }[];
}

export default function AdminDashboard() {
    const { data: session } = useSession();
    const isAdmin = (session?.user as any)?.role === "ADMIN";
    const [data, setData] = useState<AdminData | null>(null);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedProfile, setSelectedProfile] = useState<UserProfile | null>(null);
    const [selectedTrafficDevice, setSelectedTrafficDevice] = useState<"all" | "desktop" | "mobile" | "tablet">("all");
    const [trafficFrom, setTrafficFrom] = useState<string>("");
    const [trafficTo, setTrafficTo] = useState<string>("");
    const [trafficPreset, setTrafficPreset] = useState<"7d" | "14d" | "30d" | "since_dec1" | "custom">("14d");
    const [trafficLoading, setTrafficLoading] = useState<boolean>(false);
    const [selectedTrafficDayIso, setSelectedTrafficDayIso] = useState<string | null>(null);
    const [dayDrawerFilter, setDayDrawerFilter] = useState<"all" | "threats">("all");
    const { t } = useLanguage();

    // Public inquiries & reports state (Visible ONLY to Admin)
    const [inquiries, setInquiries] = useState<any[]>([]);
    const [unseenInquiriesCount, setUnseenInquiriesCount] = useState<number>(0);
    const [replyingInquiry, setReplyingInquiry] = useState<any | null>(null);
    const [adminReplyText, setAdminReplyText] = useState("");
    const [sendingReply, setSendingReply] = useState(false);

    // Admin Profile Delete & Archive Purge states
    const [deleteTargetProfile, setDeleteTargetProfile] = useState<UserProfile | null>(null);
    const [deletingProfile, setDeletingProfile] = useState(false);
    const [purgeArchiveTarget, setPurgeArchiveTarget] = useState<ArchivedProfileItem | null>(null);
    const [purgingArchive, setPurgingArchive] = useState(false);

    useEffect(() => {
        fetchStats();
        if (isAdmin) {
            fetchInquiries();
        }
    }, [isAdmin]);

    const fetchInquiries = async () => {
        try {
            const res = await fetch("/api/support/public-inquiry");
            if (res.ok) {
                const d = await res.json();
                setInquiries(d.inquiries || []);
                setUnseenInquiriesCount(d.unseenCount || 0);
            }
        } catch (e) {
            console.error("Failed to fetch public inquiries:", e);
        }
    };

    const handleMarkAsSeen = async (id: string) => {
        try {
            const res = await fetch(`/api/support/public-inquiry/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isSeen: true }),
            });
            if (res.ok) {
                setInquiries((prev) =>
                    prev.map((inq) => (inq.id === id ? { ...inq, isSeen: true, seenAt: new Date() } : inq))
                );
                setUnseenInquiriesCount((prev) => Math.max(0, prev - 1));
            }
        } catch (e) {
            console.error("Error marking inquiry as seen:", e);
        }
    };

    const handleSendReply = async () => {
        if (!replyingInquiry || !adminReplyText.trim() || sendingReply) return;
        setSendingReply(true);
        try {
            const res = await fetch(`/api/support/public-inquiry/${replyingInquiry.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ replyText: adminReplyText.trim(), isSeen: true }),
            });
            if (res.ok) {
                toast.success("Răspunsul a fost trimis pe adresa de email a utilizatorului!");
                setInquiries((prev) =>
                    prev.map((inq) =>
                        inq.id === replyingInquiry.id
                            ? { ...inq, replyText: adminReplyText.trim(), repliedAt: new Date(), isSeen: true }
                            : inq
                    )
                );
                setReplyingInquiry(null);
                setAdminReplyText("");
                fetchInquiries();
            } else {
                toast.error("Eroare la trimiterea răspunsului.");
            }
        } catch {
            toast.error("Eroare de conexiune.");
        } finally {
            setSendingReply(false);
        }
    };

    const fetchStats = async (fromOverride?: string, toOverride?: string) => {
        const isRangeUpdate = Boolean(fromOverride || toOverride);
        if (isRangeUpdate) setTrafficLoading(true);
        try {
            const qs = new URLSearchParams();
            if (fromOverride) qs.set("from", fromOverride);
            if (toOverride) qs.set("to", toOverride);
            const url = qs.toString() ? `/api/admin/stats?${qs.toString()}` : "/api/admin/stats";
            const res = await fetch(url);
            if (res.ok) {
                const d = await res.json();
                setData(d);
                if (d?.siteTraffic?.selectedRange) {
                    setTrafficFrom(d.siteTraffic.selectedRange.from);
                    setTrafficTo(d.siteTraffic.selectedRange.to);
                }
                const trend = d?.siteTraffic?.dailyTrend || [];
                if (trend.length > 0) {
                    const lastActive = [...trend].reverse().find((day: any) => (day.pageViews || 0) > 0) || trend[trend.length - 1];
                    setSelectedTrafficDayIso((prev) =>
                        prev && trend.some((day: any) => day.isoDate === prev)
                            ? prev
                            : lastActive?.isoDate || null
                    );
                }
            }
        } catch (error) {
            console.error("Failed to fetch admin stats:", error);
        } finally {
            setLoading(false);
            if (isRangeUpdate) setTrafficLoading(false);
        }
    };

    const applyTrafficPreset = (preset: "7d" | "14d" | "30d" | "since_dec1") => {
        const minDate = "2026-12-01";
        const today = new Date();
        const toIso = today.toISOString().slice(0, 10);
        let fromIso = minDate;
        if (preset !== "since_dec1") {
            const daysBack = preset === "7d" ? 6 : preset === "14d" ? 13 : 29;
            const startD = new Date(today);
            startD.setDate(startD.getDate() - daysBack);
            const candidate = startD.toISOString().slice(0, 10);
            fromIso = candidate < minDate ? minDate : candidate;
        }
        setTrafficPreset(preset);
        setTrafficFrom(fromIso);
        setTrafficTo(toIso);
        fetchStats(fromIso, toIso);
    };

    const applyCustomTrafficRange = () => {
        const minDate = "2026-12-01";
        const todayIso = new Date().toISOString().slice(0, 10);
        const safeFrom = !trafficFrom || trafficFrom < minDate ? minDate : trafficFrom;
        const safeTo = !trafficTo || trafficTo > todayIso ? todayIso : trafficTo;
        setTrafficPreset("custom");
        fetchStats(safeFrom, safeTo);
    };

    const handleAdminDeleteProfile = async () => {
        if (!deleteTargetProfile || deletingProfile) return;
        setDeletingProfile(true);
        try {
            const res = await fetch(`/api/admin/users/${encodeURIComponent(deleteTargetProfile.id)}`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reason: "Șters din panoul de administrare" }),
            });
            const resp = await res.json().catch(() => ({}));
            if (res.ok) {
                toast.success(`Profilul „${deleteTargetProfile.name}” a fost șters și arhivat.`);
                setDeleteTargetProfile(null);
                if (selectedProfile?.id === deleteTargetProfile.id) {
                    setSelectedProfile(null);
                }
                await fetchStats();
            } else {
                toast.error(resp?.error || "Eroare la ștergerea profilului.");
            }
        } catch {
            toast.error("Eroare de conexiune la ștergerea profilului.");
        } finally {
            setDeletingProfile(false);
        }
    };

    const handleAdminPurgeArchive = async () => {
        if (!purgeArchiveTarget || purgingArchive) return;
        setPurgingArchive(true);
        try {
            const res = await fetch(`/api/admin/archive/${encodeURIComponent(purgeArchiveTarget.id)}`, {
                method: "DELETE",
            });
            const resp = await res.json().catch(() => ({}));
            if (res.ok) {
                toast.success(
                    `Datele de contact și spațiile pentru „${purgeArchiveTarget.userName}” au fost șterse din arhivă (numele și veniturile au rămas salvate).`
                );
                setPurgeArchiveTarget(null);
                await fetchStats();
            } else {
                toast.error(resp?.error || "Eroare la ștergerea din arhivă.");
            }
        } catch {
            toast.error("Eroare de conexiune.");
        } finally {
            setPurgingArchive(false);
        }
    };

    if (loading) {
        return (
            <div className="p-8 py-12 flex items-center justify-center font-bold text-lg text-[var(--role-accent)]">
                <Activity className="animate-spin mr-2 text-[var(--role-accent)]" /> {t("admin.loadingCenter")}
            </div>
        );
    }
    if (!data) {
        return (
            <div className="p-8 py-12 text-center space-y-4">
                <p className="text-lg font-bold text-red-600">{t("admin.loadFailed")}</p>
                <Button onClick={() => { setLoading(true); fetchStats(); }} className="bg-[#111827] hover:bg-[#1F2937] text-white font-bold">
                    {t("admin.retry")}
                </Button>
            </div>
        );
    }

    const filterUser = (u: UserProfile) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        const genieQuery =
            u.role !== "ADMIN"
                ? `level ${u.genieLevel ?? 0} lv ${u.genieLevel ?? 0} genie ${u.genieLevel ?? 0}`
                : "";
        return (
            u.name?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q) ||
            u.id?.toLowerCase().includes(q) ||
            u.role?.toLowerCase().includes(q) ||
            genieQuery.includes(q)
        );
    };

    const renderGenieLevelPill = (level: number, confirmedReferrals?: number | null) => {
        const safeLevel = Math.min(7, Math.max(0, Number(level) || 0));
        const pillStyle =
            safeLevel === 7
                ? "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]"
                : safeLevel > 0
                ? "bg-[#111827] text-white border-[#1F2937]"
                : "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]";
        return (
            <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${pillStyle}`}
                title={`${confirmedReferrals ?? 0} ${t("admin.confirmedReferralsShort") || "confirmed referrals"}`}
            >
                <Sparkles className="w-2.5 h-2.5" />
                <span>{t("admin.genieLevelShort") || "Genie Lv."} {safeLevel}</span>
            </span>
        );
    };

    const filteredRenters = data.users.renters.filter(filterUser);
    const filteredOwners = data.users.owners.filter(filterUser);
    const filteredAdmins = (data.users.admins || []).filter(filterUser);

    return (
        <div className="p-6 lg:p-8 space-y-10 animate-in fade-in duration-700 max-w-[1600px] mx-auto">
            {/* Top Header */}
            <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-black uppercase tracking-wider mb-3 border border-amber-300">
                        <ShieldCheck className="w-4 h-4 text-amber-700" />
                        {t("admin.badge")}
                    </div>
                    <h1 className="text-4xl lg:text-5xl font-black tracking-tighter text-gray-900 dark:text-white">
                        {t("admin.title")}
                    </h1>
                    <p className="text-base lg:text-lg text-muted-foreground mt-1">
                        {t("admin.subtitle")}
                    </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto">
                    <Card className="bg-[#E0F2F3] border-[#99D1D6] p-4">
                        <p className="text-[10px] font-bold text-[#0F5C66] uppercase">{t("admin.kpi.renterSpend")}</p>
                        <p className="text-xl font-black text-[#111827]">{data.globalFinancials.totalRenterSpend.toLocaleString()} RON</p>
                    </Card>
                    <Card className="bg-[#DBEAFE] border-[#93C5FD] p-4">
                        <p className="text-[10px] font-bold text-[#1E3A8A] uppercase">{t("admin.kpi.ownerYield")}</p>
                        <p className="text-xl font-black text-[#111827]">{data.globalFinancials.totalOwnerYield.toLocaleString()} RON</p>
                    </Card>
                    <Card className="bg-[#FEF3C7] border-[#FCD34D] p-4">
                        <p className="text-[10px] font-bold text-[#B45309] uppercase">{t("admin.kpi.adminShare")}</p>
                        <p className="text-xl font-black text-[#111827]">{data.globalFinancials.totalAdminShare.toLocaleString()} RON</p>
                    </Card>
                    <Card className="bg-[#D1FAE5] border-[#6EE7B7] p-4">
                        <p className="text-[10px] font-bold text-[#1F6E58] uppercase">{t("admin.kpi.activeSpaces")}</p>
                        <p className="text-xl font-black text-[#111827]">{data.totalSpaces} {t("admin.spacesUnit")}</p>
                    </Card>
                </div>
            </header>

            {/* Quick Access to All Platform Dashboards */}
            <section className="space-y-3">
                <h2 className="text-sm font-black uppercase tracking-widest text-gray-500">
                    {t("admin.quickAccess")}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <Link href="/owner/dashboard/earnings">
                        <Card className="p-4 hover:border-[#1E3A8A] hover:shadow-lg transition-all cursor-pointer border-l-4 border-l-[#1E3A8A]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-bold text-[#1E3A8A] uppercase">{t("admin.card.ownerDashboard")}</p>
                                    <p className="text-base font-black text-[#111827] mt-0.5">{t("admin.card.earningsGraphs")}</p>
                                </div>
                                <DollarSign className="w-6 h-6 text-[#1E3A8A]" />
                            </div>
                        </Card>
                    </Link>

                    <Link href="/owner/intelligence">
                        <Card className="p-4 hover:border-[#111827] hover:shadow-lg transition-all cursor-pointer border-l-4 border-l-[#111827]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-bold text-[#111827] uppercase">{t("admin.card.aiForecast")}</p>
                                    <p className="text-base font-black text-[#111827] mt-0.5">{t("admin.card.ownerIntelligence")}</p>
                                </div>
                                <BarChart3 className="w-6 h-6 text-[#111827]" />
                            </div>
                        </Card>
                    </Link>

                    <Link href="/owner/dashboard/listings">
                        <Card className="p-4 hover:border-[#1F6E58] hover:shadow-lg transition-all cursor-pointer border-l-4 border-l-[#1F6E58]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-bold text-[#1F6E58] uppercase">{t("admin.card.allSpaces")} ({data.totalSpaces})</p>
                                    <p className="text-base font-black text-[#111827] mt-0.5">{t("admin.card.listingsManager")}</p>
                                </div>
                                <Building2 className="w-6 h-6 text-[#1F6E58]" />
                            </div>
                        </Card>
                    </Link>

                    <Link href="/owner/dashboard/bookings">
                        <Card className="p-4 hover:border-[#D97706] hover:shadow-lg transition-all cursor-pointer border-l-4 border-l-[#D97706]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-bold text-[#B45309] uppercase">{t("admin.card.hostReservations")}</p>
                                    <p className="text-base font-black text-[#111827] mt-0.5">{t("admin.card.ownerBookings")}</p>
                                </div>
                                <Calendar className="w-6 h-6 text-[#D97706]" />
                            </div>
                        </Card>
                    </Link>

                    <Link href="/dashboard">
                        <Card className="p-4 hover:border-[#0F5C66] hover:shadow-lg transition-all cursor-pointer border-l-4 border-l-[#0F5C66]">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-bold text-[#0F5C66] uppercase">{t("admin.card.renterPortal")}</p>
                                    <p className="text-base font-black text-[#111827] mt-0.5">{t("admin.card.renterBookings")}</p>
                                </div>
                                <UserCircle className="w-6 h-6 text-[#0F5C66]" />
                            </div>
                        </Card>
                    </Link>
                </div>
            </section>

            {/* ADMIN ONLY: Public Inquiries & Fraud Reports Chat Box */}
            {isAdmin && (
                <Card className="border border-[#CBD5E1] shadow-xl p-6 bg-white dark:bg-gray-950">
                    <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b">
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-black uppercase tracking-wider mb-1.5 border border-[#FCD34D]">
                                <MessageSquare className="w-3.5 h-3.5 text-[#D97706]" />
                                <span>{t("admin.inquiriesBadge") || "Mesaje Suport & Raportări Fraudă (Exclusiv Admin)"}</span>
                            </div>
                            <h2 className="text-xl sm:text-2xl font-black text-[#111827] dark:text-gray-100">
                                {t("admin.inquiriesTitle") || "Căsuță Mesaje Vizitatori & Utilizatori"}
                            </h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                {t("admin.inquiriesSubtitle") || "Mesaje transmise din widget-ul public (max. 400 caractere). Răspunsul este trimis direct pe email."}
                            </p>
                        </div>

                        {/* Unseen count badge */}
                        <div className="flex items-center gap-2">
                            <div
                                className={`px-4 py-2 rounded-2xl border text-right font-black ${
                                    unseenInquiriesCount > 0
                                        ? "bg-red-50 border-red-300 text-red-700 animate-pulse"
                                        : "bg-emerald-50 border-emerald-200 text-emerald-800"
                                }`}
                            >
                                <p className="text-[10px] uppercase tracking-wider">
                                    {unseenInquiriesCount > 0 ? (t("admin.unseenInquiries") || "Mesaje Necitite") : (t("admin.allInquiriesSeen") || "Toate Văzute")}
                                </p>
                                <p className="text-xl">
                                    {unseenInquiriesCount} <span className="text-xs font-bold">{t("admin.newCount") || "noi"}</span>
                                </p>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={fetchInquiries}
                                className="h-9 px-2 text-gray-500 hover:text-[#111827]"
                                title="Reîmprospătează"
                            >
                                <Activity className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>

                    {inquiries.length === 0 ? (
                        <div className="p-8 text-center text-gray-400 space-y-2">
                            <MessageSquare className="w-10 h-10 mx-auto text-gray-300" />
                            <p className="text-xs font-semibold">
                                Nu există niciun mesaj de suport sau raportare trimis de vizitatori.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {inquiries.map((inq) => {
                                const isFraud = inq.category === "FRAUD_REPORT";
                                const isPayment = inq.category === "PAYMENT_ISSUES";
                                return (
                                    <div
                                        key={inq.id}
                                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                                            !inq.isSeen
                                                ? isFraud
                                                    ? "bg-red-50/70 border-red-300 shadow-md ring-2 ring-red-400/30"
                                                    : "bg-[#FEF3C7]/45 border-[#FCD34D] shadow-md ring-2 ring-[#D97706]/20"
                                                : "bg-white dark:bg-gray-900 border-[#E2E8F0]"
                                        }`}
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between gap-1">
                                                <span
                                                    className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                                        isFraud
                                                            ? "bg-red-100 text-red-800 border border-red-300"
                                                            : isPayment
                                                            ? "bg-amber-100 text-amber-800 border border-amber-300"
                                                            : "bg-blue-100 text-blue-800 border border-blue-300"
                                                    }`}
                                                >
                                                    {isFraud ? (
                                                        <ShieldAlert className="w-3 h-3 text-red-600" />
                                                    ) : isPayment ? (
                                                        <CreditCard className="w-3 h-3 text-amber-600" />
                                                    ) : (
                                                        <HelpCircle className="w-3 h-3 text-blue-600" />
                                                    )}
                                                    {isFraud
                                                        ? "c. Raportare Fraudă"
                                                        : isPayment
                                                        ? "b. Probleme Plăți"
                                                        : "a. Cum funcționează"}
                                                </span>

                                                {!inq.isSeen && (
                                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-red-600 text-white animate-pulse">
                                                        NOU
                                                    </span>
                                                )}
                                            </div>

                                            <div className="text-xs text-gray-900 dark:text-gray-100 font-medium leading-relaxed p-2.5 rounded-xl bg-white/80 dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700 min-h-[70px]">
                                                "{inq.message}"
                                            </div>

                                            <div className="space-y-1 text-[11px] text-gray-500">
                                                <div className="flex items-center gap-1 font-mono text-gray-700 dark:text-gray-300">
                                                    <Mail className="w-3 h-3 text-[#D97706] shrink-0" />
                                                    <span className="truncate font-bold">{inq.email}</span>
                                                </div>
                                                <div className="flex items-center justify-between text-[10px] text-gray-400">
                                                    <span>{new Date(inq.createdAt).toLocaleString("ro-RO")}</span>
                                                    {inq.pageUrl && <span>Pagina: {inq.pageUrl}</span>}
                                                </div>
                                            </div>

                                            {inq.replyText && (
                                                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950">
                                                    <p className="font-bold text-[9px] uppercase text-emerald-800">
                                                        Răspuns trimis pe email:
                                                    </p>
                                                    <p className="italic">"{inq.replyText}"</p>
                                                </div>
                                            )}
                                        </div>

                                        <div className="pt-3 mt-3 border-t flex items-center justify-between gap-2">
                                            {!inq.isSeen ? (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => handleMarkAsSeen(inq.id)}
                                                    className="h-7 text-[10px] font-bold text-gray-500 hover:text-gray-800"
                                                >
                                                    <Check className="w-3 h-3 mr-1" />
                                                    Marchează văzut
                                                </Button>
                                            ) : (
                                                <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    Văzut
                                                </span>
                                            )}

                                            <Button
                                                size="sm"
                                                onClick={() => {
                                                    setReplyingInquiry(inq);
                                                    setAdminReplyText("");
                                                }}
                                                className="h-7 text-[11px] font-bold bg-[#111827] hover:bg-[#D97706] text-white transition-colors"
                                            >
                                                <Send className="w-3 h-3 mr-1" />
                                                Răspunde
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>
            )}

            {/* ADMIN-ONLY: Spaces Pending Approval for More Than 24 Hours Graph & Details */}
            {isAdmin && (
                <Card className="border-2 border-red-200 shadow-2xl p-6 bg-white dark:bg-gray-950">
                    <div className="mb-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-800 text-[11px] font-black uppercase tracking-wider mb-2 border border-red-200">
                                <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                                {t("admin.pending24.badge")}
                            </div>
                            <CardTitle className="text-2xl lg:text-3xl font-black text-gray-900">
                                {t("admin.pending24.title")} ({(data.pendingOver24h || []).length})
                            </CardTitle>
                            <CardDescription className="text-sm mt-1">
                                {t("admin.pending24.desc")}
                            </CardDescription>
                        </div>
                        <div className="px-4 py-2 rounded-2xl bg-red-50 border border-red-200 text-right">
                            <p className="text-[10px] uppercase font-bold text-red-600">{t("admin.pending24.countLabel")}</p>
                            <p className="text-2xl font-black text-red-700">
                                {(data.pendingOver24h || []).length} <span className="text-xs font-bold">{t("admin.bookingsLower")}</span>
                            </p>
                        </div>
                    </div>

                    {(data.pendingOver24h || []).length > 0 ? (
                        <div className="space-y-8">
                            {/* Bar Graph of Spaces Pending Approval > 24h */}
                            <div className="h-[340px] w-full bg-red-50/20 rounded-2xl p-4 border border-red-100">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={data.pendingOver24h}
                                        margin={{ top: 20, right: 30, left: 0, bottom: 10 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#fee2e2" />
                                        <XAxis
                                            dataKey="chartLabel"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fontSize: 12, fontWeight: 700, fill: "#7f1d1d" }}
                                        />
                                        <YAxis
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fontSize: 12, fontWeight: 600 }}
                                            tickFormatter={(v) => `${v}h`}
                                        />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (!active || !payload || !payload.length) return null;
                                                const item = payload[0].payload as PendingOver24hItem;
                                                return (
                                                    <div className="bg-white p-4 rounded-2xl shadow-2xl border border-red-200 space-y-2 text-xs max-w-xs">
                                                        <div className="font-black text-sm text-gray-900 flex items-center justify-between gap-2">
                                                            <span>{item.spaceName}</span>
                                                            <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-black">
                                                                {item.hoursPending}h (&gt; 24h)
                                                            </span>
                                                        </div>
                                                        <div className="text-gray-600">
                                                            <span className="font-bold text-gray-800">{t("admin.pending24.ownerDetails")}:</span>{" "}
                                                            {item.ownerName} ({item.ownerEmail}
                                                            {item.ownerPhone && item.ownerPhone !== "—" ? ` • ${item.ownerPhone}` : ""})
                                                        </div>
                                                        <div className="text-red-700 font-semibold">
                                                            <span className="font-bold text-gray-800">{t("admin.pending24.periodPending")}:</span>{" "}
                                                            {item.requestedPeriod}
                                                        </div>
                                                    </div>
                                                );
                                            }}
                                        />
                                        <Legend verticalAlign="top" align="center" iconType="circle" wrapperStyle={{ paddingBottom: "16px" }} />
                                        <Bar
                                            dataKey="hoursPending"
                                            name={t("admin.pending24.legendHours")}
                                            fill="#dc2626"
                                            radius={[8, 8, 0, 0]}
                                            barSize={42}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Detailed Table/Cards displaying Space Name, Owner Details, and Period Pending for Approval */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {(data.pendingOver24h || []).map((item) => (
                                    <div
                                        key={item.bookingId}
                                        className="p-4 rounded-2xl bg-red-50/40 border border-red-200 flex flex-col justify-between gap-3"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-wider text-red-600 block">
                                                    {t("admin.pending24.spaceName")}
                                                </span>
                                                <Link
                                                    href={`/spaces/${item.spaceId}`}
                                                    className="text-lg font-black text-gray-900 hover:text-[#D97706] transition-colors inline-flex items-center gap-1.5"
                                                >
                                                    {item.spaceName}
                                                    <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
                                                </Link>
                                                <p className="text-xs text-gray-500">
                                                    {item.address ? `${item.address}, ` : ""}{item.city}
                                                </p>
                                            </div>
                                            <span className="px-3 py-1 rounded-full bg-red-600 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1 shrink-0">
                                                <Clock className="w-3.5 h-3.5" />
                                                {item.hoursPending}h (&gt; 24h)
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-red-200/70 text-xs">
                                            <div className="p-2.5 rounded-xl bg-white border border-red-100">
                                                <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">
                                                    {t("admin.pending24.ownerDetails")}
                                                </span>
                                                <p className="font-bold text-gray-900">{item.ownerName}</p>
                                                <p className="text-gray-600 font-mono text-[11px] truncate">{item.ownerEmail}</p>
                                                {item.ownerPhone && item.ownerPhone !== "—" && (
                                                    <p className="text-gray-500 text-[11px]">{item.ownerPhone}</p>
                                                )}
                                            </div>

                                            <div className="p-2.5 rounded-xl bg-white border border-red-100">
                                                <span className="text-[10px] font-black uppercase text-gray-400 block mb-0.5">
                                                    {t("admin.pending24.periodPending")}
                                                </span>
                                                <p className="font-bold text-red-700">{item.requestedPeriod}</p>
                                                <p className="text-[11px] text-gray-500 mt-0.5">
                                                    {t("owner.bookings.requestedBy")}: <span className="font-semibold text-gray-800">{item.renterName}</span>
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="p-8 text-center rounded-2xl bg-gray-50 border border-gray-200 text-gray-500 font-semibold">
                            {t("admin.pending24.empty")}
                        </div>
                    )}
                </Card>
            )}

            {/* All Profiles Directory & Inspector */}
            <section id="profiles" className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-3xl font-black tracking-tight">
                            {t("admin.profilesTitle")} ({data.users.all?.length || (data.users.renters.length + data.users.owners.length)})
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {t("admin.profilesDesc")}
                        </p>
                    </div>
                    <div className="relative w-full sm:w-80">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                            placeholder={t("admin.searchPlaceholder")}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 bg-white"
                        />
                    </div>
                </div>

                {/* Selected Profile Inspector Drawer / Card */}
                {selectedProfile && (
                    <Card className="border-2 border-[#111827] shadow-2xl bg-gradient-to-br from-white to-[#F8FAFC] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <CardHeader className="bg-[#111827] text-white flex flex-row items-center justify-between py-4 px-6">
                            <div className="flex items-center gap-3">
                                <Avatar className="h-11 w-11 border-2 border-[#F59E0B]">
                                    <AvatarFallback className="bg-white text-[#111827] font-black">
                                        {selectedProfile.name?.[0] || "U"}
                                    </AvatarFallback>
                                </Avatar>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <CardTitle className="text-xl font-black text-white">
                                            {selectedProfile.name}
                                        </CardTitle>
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#F59E0B] text-gray-950">
                                            {selectedProfile.role}
                                        </span>
                                        {selectedProfile.role !== "ADMIN" && (
                                            <span className="inline-flex items-center gap-2 text-xs font-black bg-white/95 text-[#111827] pl-1.5 pr-3 py-1 rounded-full border border-[#CBD5E1] shadow-xs">
                                                <DarkerGenieBadge level={selectedProfile.genieLevel ?? 0} size="sm" showTooltip={false} className="!w-10 !h-10" />
                                                <span>{t("admin.field.genieLevel") || "Genie Level"} {selectedProfile.genieLevel ?? 0}</span>
                                            </span>
                                        )}
                                        {selectedProfile.verified && (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-400/20 text-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300/40">
                                                <CheckCircle2 className="w-3 h-3" /> {t("admin.verified")}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-300 font-mono">{selectedProfile.email} • ID: {selectedProfile.id}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {(selectedProfile.role === "OWNER" || selectedProfile.role === "SERVICE_OWNER") && (
                                    <Link href={`/owner/dashboard/earnings?userId=${selectedProfile.id}`}>
                                        <Button size="sm" className="bg-[#F59E0B] hover:bg-[#D97706] text-gray-950 font-black">
                                            <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                                            {t("admin.openOwnerDashboard")}
                                        </Button>
                                    </Link>
                                )}
                                {selectedProfile.role === "RENTER" && (
                                    <Link href={`/dashboard?userId=${selectedProfile.id}`}>
                                        <Button size="sm" className="bg-[#F59E0B] hover:bg-[#D97706] text-gray-950 font-black">
                                            <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                                            {t("admin.openRenterDashboard")}
                                        </Button>
                                    </Link>
                                )}
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => setSelectedProfile(null)}
                                    className="text-white hover:bg-white/20"
                                >
                                    <X className="w-5 h-5" />
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent className="p-6 space-y-6">
                            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
                                <div className="p-3 rounded-xl bg-white border">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">{t("admin.field.role")}</p>
                                    <p className="text-sm font-black text-gray-900">{selectedProfile.role}</p>
                                </div>
                                {selectedProfile.role !== "ADMIN" && (
                                    <div className="p-3 rounded-xl bg-[#FEF3C7]/60 border border-[#FCD34D]">
                                        <p className="text-[10px] font-bold text-[#92400E] uppercase">{t("admin.field.genieLevel") || "Genie Level"}</p>
                                        <p className="text-sm font-black text-[#111827]">
                                            Lv. {selectedProfile.genieLevel ?? 0}
                                        </p>
                                        <p className="text-[10px] font-semibold text-[#B45309]">
                                            {selectedProfile.confirmedReferrals ?? 0} {t("admin.confirmedReferralsShort") || "confirmed referrals"}
                                        </p>
                                    </div>
                                )}
                                <div className="p-3 rounded-xl bg-white border">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">{t("admin.field.subscription")}</p>
                                    <p className="text-sm font-black text-[#1E3A8A]">{selectedProfile.subscriptionTier}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-white border">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">{t("admin.field.phone")}</p>
                                    <p className="text-sm font-bold text-gray-800">{selectedProfile.phone}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-white border">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">{t("admin.field.spacesListed")}</p>
                                    <p className="text-sm font-black text-[#0F5C66]">{selectedProfile.spacesCount}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-white border">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">{t("admin.field.bookingsCount")}</p>
                                    <p className="text-sm font-black text-blue-600">{selectedProfile.bookingsCount}</p>
                                </div>
                                <div className="p-3 rounded-xl bg-white border">
                                    <p className="text-[10px] font-bold text-gray-400 uppercase">
                                        {selectedProfile.role === "OWNER" || selectedProfile.role === "SERVICE_OWNER" ? t("admin.field.ownerYield") : t("admin.field.totalSpend")}
                                    </p>
                                    <p className="text-sm font-black text-emerald-700">
                                        {selectedProfile.role === "OWNER" || selectedProfile.role === "SERVICE_OWNER"
                                            ? `${selectedProfile.totalOwnerEarned.toLocaleString()} RON`
                                            : `${selectedProfile.totalRenterSpend.toLocaleString()} RON`}
                                    </p>
                                </div>
                            </div>

                            {selectedProfile.ownedSpaces.length > 0 && (
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2">
                                        {t("admin.ownedSpaces")} ({selectedProfile.ownedSpaces.length})
                                    </h4>
                                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {selectedProfile.ownedSpaces.map((sp) => (
                                            <div key={sp.id} className="p-3 rounded-xl bg-white border hover:border-[#D97706] transition-colors flex justify-between items-center group">
                                                <Link href={`/spaces/${sp.id}`} className="flex-1 min-w-0 pr-2">
                                                    <p className="text-xs font-bold text-gray-900 truncate">{sp.name}</p>
                                                    <p className="text-[10px] text-gray-500">{sp.city} • {sp.capacity} {t("explore.ppl")}</p>
                                                </Link>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="text-xs font-black text-[#0F5C66]">{sp.hourlyRate} RON/{t("explore.perHour")}</span>
                                                    <button
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            if (!confirm(`Sigur doriți să ștergeți spațiul "${sp.name}"? Această acțiune este ireversibilă.`)) return;
                                                            try {
                                                                const res = await fetch(`/api/spaces/${sp.id}`, { method: "DELETE" });
                                                                if (res.ok) {
                                                                    toast.success("Spațiul a fost șters cu succes!");
                                                                    setSelectedProfile((prev: any) => prev ? {
                                                                        ...prev,
                                                                        ownedSpaces: prev.ownedSpaces.filter((s: any) => s.id !== sp.id),
                                                                        spacesCount: Math.max(0, (prev.spacesCount || 1) - 1),
                                                                    } : null);
                                                                    fetchStats();
                                                                } else {
                                                                    const errData = await res.json();
                                                                    toast.error(errData.message || "Eroare la ștergerea spațiului.");
                                                                }
                                                            } catch {
                                                                toast.error("Eroare la comunicarea cu serverul.");
                                                            }
                                                        }}
                                                        className="p-1 rounded text-red-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                                                        title={t("space.deleteTitle") || "Delete Space"}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {selectedProfile.recentBookings.length > 0 && (
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2">
                                        {t("admin.recentBookings")} ({selectedProfile.recentBookings.length})
                                    </h4>
                                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {selectedProfile.recentBookings.map((bk) => (
                                            <div key={bk.id} className="p-3 rounded-xl bg-white border space-y-2">
                                                <div className="flex justify-between items-center">
                                                    <div>
                                                        <p className="text-xs font-bold text-gray-900">{bk.spaceName}</p>
                                                        <p className="text-[10px] text-gray-500">
                                                            {new Date(bk.startTime).toLocaleDateString()} - {new Date(bk.endTime).toLocaleDateString()} • {bk.status}
                                                        </p>
                                                    </div>
                                                </div>
                                                <BookingPriceBreakdown booking={bk} compact />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* 3 Columns: Renters, Owners, Admins */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Renters */}
                    <Card className="border-none shadow-xl border-t-4 border-t-blue-500 overflow-hidden">
                        <CardHeader className="bg-blue-50/50">
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle className="text-2xl font-black text-blue-900">{t("admin.col.renters")}</CardTitle>
                                    <CardDescription className="font-bold text-blue-600">
                                        {filteredRenters.length} {t("admin.col.profiles")}
                                    </CardDescription>
                                </div>
                                <UserCircle className="w-8 h-8 text-blue-500" />
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="max-h-[380px] overflow-y-auto divide-y">
                                {filteredRenters.map((u) => (
                                    <div key={u.id} className="p-4 hover:bg-blue-50/30 flex items-center justify-between gap-2 transition-colors">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Avatar className="h-9 w-9">
                                                <AvatarFallback className="bg-blue-100 text-blue-700 text-xs font-bold">
                                                    {u.name?.[0] || "C"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <p className="text-xs font-bold text-gray-900 truncate">{u.name}</p>
                                                    {renderGenieLevelPill(u.genieLevel ?? 0, u.confirmedReferrals)}
                                                </div>
                                                <p className="text-[11px] text-gray-500 truncate">{u.email}</p>
                                                <p className="text-[10px] text-blue-600 font-semibold">
                                                    {u.bookingsCount} {t("admin.bookingsLower")} • {u.totalRenterSpend.toLocaleString()} RON
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 flex-shrink-0">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setSelectedProfile(u)}
                                                className="h-8 px-2.5 text-[11px] font-bold"
                                            >
                                                <Eye className="w-3.5 h-3.5 mr-1" />
                                                {t("admin.profileBtn")}
                                            </Button>
                                            <Link href={`/dashboard?userId=${u.id}`}>
                                                <Button size="sm" className="h-8 px-2.5 text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white">
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </Button>
                                            </Link>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                title="Șterge profilul și arhivează datele"
                                                aria-label={`Șterge profil ${u.name}`}
                                                data-admin-delete-user={u.id}
                                                onClick={() => setDeleteTargetProfile(u)}
                                                className="h-8 w-8 p-0 border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Owners */}
                    <Card className="border-none shadow-xl border-t-4 border-t-[#1E3A8A] overflow-hidden">
                        <CardHeader className="bg-[#DBEAFE]/50">
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle className="text-2xl font-black text-[#1E3A8A]">{t("admin.col.owners")}</CardTitle>
                                    <CardDescription className="font-bold text-[#1E3A8A]">
                                        {filteredOwners.length} {t("admin.col.profiles")}
                                    </CardDescription>
                                </div>
                                <Home className="w-8 h-8 text-[#1E3A8A]" />
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="max-h-[380px] overflow-y-auto divide-y">
                                {filteredOwners.map((u) => (
                                    <div key={u.id} className="p-4 hover:bg-[#DBEAFE]/30 flex items-center justify-between gap-2 transition-colors">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Avatar className="h-9 w-9">
                                                <AvatarFallback className="bg-[#DBEAFE] text-[#1E3A8A] text-xs font-bold">
                                                    {u.name?.[0] || "O"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <p className="text-xs font-bold text-gray-900 truncate">{u.name}</p>
                                                    {renderGenieLevelPill(u.genieLevel ?? 0, u.confirmedReferrals)}
                                                    {u.role === "SERVICE_OWNER" && (
                                                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#1F6E58] border border-[#6EE7B7]">
                                                            Service
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-gray-500 truncate">{u.email}</p>
                                                <p className="text-[10px] text-[#1E3A8A] font-semibold">
                                                    {u.spacesCount} {t("admin.spacesLower")} • {u.totalOwnerEarned.toLocaleString()} RON {t("admin.yieldLower")}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 flex-shrink-0">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setSelectedProfile(u)}
                                                className="h-8 px-2.5 text-[11px] font-bold"
                                            >
                                                <Eye className="w-3.5 h-3.5 mr-1" />
                                                {t("admin.profileBtn")}
                                            </Button>
                                            <Link href={`/owner/dashboard/earnings?userId=${u.id}`}>
                                                <Button size="sm" className="h-8 px-2.5 text-[11px] font-bold bg-[#1E3A8A] hover:bg-[#172E6E] text-white">
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </Button>
                                            </Link>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                title="Șterge profilul și arhivează datele"
                                                aria-label={`Șterge profil ${u.name}`}
                                                data-admin-delete-user={u.id}
                                                onClick={() => setDeleteTargetProfile(u)}
                                                className="h-8 w-8 p-0 border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-colors"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Admins */}
                    <Card className="border-none shadow-xl border-t-4 border-t-amber-500 overflow-hidden">
                        <CardHeader className="bg-amber-50/60">
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle className="text-2xl font-black text-amber-900">{t("admin.col.admins")}</CardTitle>
                                    <CardDescription className="font-bold text-amber-700">
                                        {filteredAdmins.length} {t("admin.col.superProfiles")}
                                    </CardDescription>
                                </div>
                                <ShieldCheck className="w-8 h-8 text-amber-600" />
                            </div>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="max-h-[380px] overflow-y-auto divide-y">
                                {filteredAdmins.map((u) => (
                                    <div key={u.id} className="p-4 hover:bg-amber-50/30 flex items-center justify-between gap-2 transition-colors">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Avatar className="h-9 w-9">
                                                <AvatarFallback className="bg-amber-100 text-amber-800 text-xs font-bold">
                                                    {u.name?.[0] || "A"}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-gray-900 truncate">{u.name}</p>
                                                <p className="text-[11px] text-gray-500 truncate">{u.email}</p>
                                                <p className="text-[10px] text-amber-700 font-semibold">
                                                    {t("admin.fullSystemAccess")}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 flex-shrink-0">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setSelectedProfile(u)}
                                                className="h-8 px-2.5 text-[11px] font-bold"
                                            >
                                                <Eye className="w-3.5 h-3.5 mr-1" />
                                                {t("admin.profileBtn")}
                                            </Button>
                                            {u.email?.toLowerCase() !== session?.user?.email?.toLowerCase() && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    title="Șterge profilul și arhivează datele"
                                                    aria-label={`Șterge profil ${u.name}`}
                                                    data-admin-delete-user={u.id}
                                                    onClick={() => setDeleteTargetProfile(u)}
                                                    className="h-8 w-8 p-0 border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-colors"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </section>

            {/* ADMIN ARCHIVE FOLDER: Deleted Profiles Snapshot & Retained Lifetime Ledger */}
            {(() => {
                const archives = data.archivedProfiles || [];
                const totalArchivedLifetimeEarnings = archives.reduce(
                    (sum, a) => sum + (a.lifetimeOwnerEarnings || 0) + (a.lifetimeRenterSpend || 0),
                    0
                );

                return (
                    <Card id="archive" className="scroll-mt-32 border border-[#CBD5E1] shadow-xl p-6 bg-white dark:bg-gray-950">
                        <div className="mb-5 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                            <div>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider mb-2 border border-amber-200">
                                    <Archive className="w-3.5 h-3.5 text-amber-700" />
                                    Folder Arhivă Admin
                                </div>
                                <CardTitle className="text-2xl lg:text-3xl font-black text-gray-900 dark:text-white">
                                    Arhivă Profiluri Șterse ({archives.length})
                                </CardTitle>
                                <CardDescription className="mt-1">
                                    Păstrează datele de contact, spațiile/serviciile și veniturile totale ale profilurilor șterse. Ștergerea din Arhivă elimină datele confidențiale și păstrează definitiv numele utilizatorului și câștigurile totale.
                                </CardDescription>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <div className="px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                                    <span className="font-bold text-slate-500 uppercase tracking-wider mr-2">Profiluri arhivate:</span>
                                    <strong className="text-slate-900 font-black">{archives.length}</strong>
                                </div>
                                <div className="px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs">
                                    <span className="font-bold text-emerald-700 uppercase tracking-wider mr-2">Total rulaj arhivat:</span>
                                    <strong className="text-emerald-900 font-black">{totalArchivedLifetimeEarnings.toLocaleString()} RON</strong>
                                </div>
                            </div>
                        </div>

                        {archives.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
                                Nu există profiluri șterse în arhivă momentan.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                {archives.map((arch) => {
                                    const primaryAmount =
                                        arch.role === "OWNER" || arch.role === "SERVICE_OWNER"
                                            ? arch.lifetimeOwnerEarnings
                                            : arch.lifetimeRenterSpend;

                                    return (
                                        <div
                                            key={arch.id}
                                            data-archive-entry={arch.id}
                                            className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span
                                                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                                                                arch.detailsPurged
                                                                    ? "bg-slate-100 text-slate-700 border-slate-300"
                                                                    : "bg-amber-100 text-amber-900 border-amber-200"
                                                            }`}
                                                        >
                                                            {arch.detailsPurged
                                                                ? "Arhivă curățată de Admin (Registru Păstrat)"
                                                                : `Arhivat (${arch.deletedBy === "ADMIN" ? "Admin" : "Utilizator"})`}
                                                        </span>
                                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                                            {arch.role}
                                                        </span>
                                                    </div>
                                                    <h3 className="text-sm font-black text-slate-900 mt-1 truncate">
                                                        {arch.userName}
                                                    </h3>
                                                    <p className="text-[11px] text-slate-500">
                                                        {new Date(arch.deletedAt).toLocaleString("ro-RO")}
                                                        {arch.deletionReason ? ` • Motiv: ${arch.deletionReason}` : ""}
                                                    </p>
                                                </div>

                                                <div className="text-right shrink-0">
                                                    <p className="text-[10px] font-bold uppercase text-slate-400">
                                                        {arch.role === "OWNER" || arch.role === "SERVICE_OWNER"
                                                            ? "Venituri Totale"
                                                            : "Cheltuieli Totale"}
                                                    </p>
                                                    <p className="text-base font-black text-emerald-700">
                                                        {primaryAmount.toLocaleString()} RON
                                                    </p>
                                                    {arch.lifetimeOwnerEarnings > 0 && arch.lifetimeRenterSpend > 0 && (
                                                        <p className="text-[10px] text-slate-500 font-semibold">
                                                            Proprietar: {arch.lifetimeOwnerEarnings.toLocaleString()} • Client: {arch.lifetimeRenterSpend.toLocaleString()} RON
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {arch.detailsPurged ? (
                                                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500 italic">
                                                    Datele de contact și detaliile spațiilor/serviciilor au fost șterse definitiv din arhivă de către Admin
                                                    {arch.detailsPurgedAt
                                                        ? ` la ${new Date(arch.detailsPurgedAt).toLocaleDateString("ro-RO")}`
                                                        : ""}. Numele utilizatorului și veniturile generate pe platformă sunt păstrate.
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
                                                        <p>
                                                            <span className="font-bold text-slate-600">Contact:</span>{" "}
                                                            {arch.email || "—"} • {arch.phone || "fără telefon"}
                                                        </p>
                                                        {(arch.companyName || arch.billingAddress || arch.vatId) && (
                                                            <p>
                                                                <span className="font-bold text-slate-600">Firmă / Facturare:</span>{" "}
                                                                {[arch.companyName, arch.vatId, arch.billingAddress].filter(Boolean).join(" • ")}
                                                            </p>
                                                        )}
                                                        <p>
                                                            <span className="font-bold text-slate-600">
                                                                Spații / Servicii ({arch.totalSpacesCount}):
                                                            </span>{" "}
                                                            {arch.spacesList.length > 0
                                                                ? arch.spacesList
                                                                      .map(
                                                                          (sp) =>
                                                                              `${sp.name} (${sp.city}, ${sp.hourlyRate} RON/h)`
                                                                      )
                                                                      .join(", ")
                                                                : "Fără spații sau servicii listate"}
                                                        </p>
                                                        <p>
                                                            <span className="font-bold text-slate-600">Rezervări totale:</span>{" "}
                                                            {arch.totalBookingsCount} •{" "}
                                                            <span className="font-bold text-slate-600">Comision platformă:</span>{" "}
                                                            {arch.lifetimeAdminCommission.toLocaleString()} RON
                                                        </p>
                                                    </div>

                                                    <div className="flex justify-end">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            data-admin-purge-archive={arch.id}
                                                            onClick={() => setPurgeArchiveTarget(arch)}
                                                            className="h-8 px-3 rounded-xl border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white hover:border-rose-600 text-xs font-bold transition-colors"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                                                            Șterge din Arhivă (Păstrează Nume &amp; Venituri)
                                                        </Button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>
                );
            })()}

            {/* CORRELATION GRAPH: Profiles (Customers & Owners) vs. Genie Level */}
            <Card id="genie-correlation-graph" className="border border-[#CBD5E1] shadow-xl p-6 bg-white dark:bg-gray-950">
                <div className="mb-6 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-black uppercase tracking-wider mb-2 border border-[#FCD34D]">
                            <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                            {t("admin.graphGenie.badge") || "Profiles × Genie Progression"}
                        </div>
                        <CardTitle className="text-2xl lg:text-3xl font-black text-gray-900 dark:text-white">
                            {t("admin.graphGenie.title") || "Profiles & Genie Level Correlation Graph"}
                        </CardTitle>
                        <CardDescription className="mt-1">
                            {t("admin.graphGenie.desc") || "Distribution of Customer and Owner profiles across Genie Levels 0–7 (Admin accounts excluded)"}
                        </CardDescription>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full xl:w-auto">
                        <div className="px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] text-right">
                            <p className="text-[10px] uppercase font-bold text-[#4B5563]">{t("admin.graphGenie.eligibleProfiles") || "Tracked Profiles"}</p>
                            <p className="text-xl font-black text-[#111827]">{data.genieSummary?.totalEligibleProfiles ?? (data.users.renters.length + data.users.owners.length)}</p>
                        </div>
                        <div className="px-3.5 py-2.5 rounded-2xl bg-[#E0F2F3] border border-[#99D1D6] text-right">
                            <p className="text-[10px] uppercase font-bold text-[#0F5C66]">{t("admin.graphGenie.avgCustomer") || "Avg Customer Lv."}</p>
                            <p className="text-xl font-black text-[#111827]">Lv. {data.genieSummary?.avgCustomerLevel ?? 0}</p>
                        </div>
                        <div className="px-3.5 py-2.5 rounded-2xl bg-[#DBEAFE] border border-[#93C5FD] text-right">
                            <p className="text-[10px] uppercase font-bold text-[#1E3A8A]">{t("admin.graphGenie.avgOwner") || "Avg Owner Lv."}</p>
                            <p className="text-xl font-black text-[#111827]">Lv. {data.genieSummary?.avgOwnerLevel ?? 0}</p>
                        </div>
                        <div className="px-3.5 py-2.5 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] text-right">
                            <p className="text-[10px] uppercase font-bold text-[#B45309]">{t("admin.graphGenie.highestLevel") || "Highest Level"}</p>
                            <p className="text-xl font-black text-[#111827]">Lv. {data.genieSummary?.highestGenieLevel ?? 0}</p>
                        </div>
                    </div>
                </div>
                <div className="h-[340px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.genieLevelDistribution || []} margin={{ top: 20, right: 24, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                            <XAxis dataKey="levelLabel" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 700, fill: "#0f172a" }} />
                            <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 12 }} />
                            <Tooltip
                                cursor={{ fill: "#f0fdfa" }}
                                content={({ active, payload }) => {
                                    if (!active || !payload || !payload.length) return null;
                                    const item = payload[0].payload as GenieLevelCorrelationPoint;
                                    const renderNames = (names: string[]) => {
                                        if (!names.length) return "—";
                                        const shown = names.slice(0, 5).join(", ");
                                        return names.length > 5 ? `${shown} (+${names.length - 5})` : shown;
                                    };
                                    return (
                                        <div className="bg-white p-4 rounded-2xl shadow-2xl border border-[#CBD5E1] space-y-2 text-xs max-w-xs">
                                            <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-1.5">
                                                <span className="font-black text-sm text-[#111827]">
                                                    {t("admin.field.genieLevel") || "Genie Level"} {item.level}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] font-black text-[10px]">
                                                    {item.totalProfiles} {t("admin.graphGenie.totalAtLevel") || "Total profiles"}
                                                </span>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="font-bold text-[#0F5C66]">
                                                    {t("admin.graphGenie.legendCustomers") || "Customers"}: {item.customers}
                                                </p>
                                                <p className="text-[11px] text-gray-600 leading-snug">{renderNames(item.customerNames)}</p>
                                            </div>
                                            <div className="space-y-1 pt-1 border-t border-gray-100">
                                                <p className="font-bold text-[#1E3A8A]">
                                                    {t("admin.graphGenie.legendOwners") || "Owners"}: {item.owners}
                                                </p>
                                                <p className="text-[11px] text-gray-600 leading-snug">{renderNames(item.ownerNames)}</p>
                                            </div>
                                        </div>
                                    );
                                }}
                            />
                            <Legend verticalAlign="top" align="center" iconType="circle" wrapperStyle={{ paddingBottom: "20px" }} />
                            <Bar dataKey="customers" name={t("admin.graphGenie.legendCustomers") || "Customers"} fill="#0F5C66" radius={[6, 6, 0, 0]} barSize={26} />
                            <Bar dataKey="owners" name={t("admin.graphGenie.legendOwners") || "Owners"} fill="#1E3A8A" radius={[6, 6, 0, 0]} barSize={26} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            {/* MONTHLY EMAIL QUOTA & RESEND CAPACITY (3,000 THRESHOLD) */}
            {(() => {
                const eu = data.emailUsage || {
                    monthlyLimit: 3000,
                    provider: "none",
                    fromAddress: "MyGenie <noreply@mygenieurope.com>",
                    currentMonthLabel: "",
                    sentThisMonth: 0,
                    failedThisMonth: 0,
                    remaining: 3000,
                    usedPercent: 0,
                    monthlySeries: [],
                    byCategory: {},
                };
                const clampedPct = Math.min(100, Math.max(0, eu.usedPercent || 0));
                const barColorClass =
                    clampedPct >= 90
                        ? "bg-rose-600"
                        : clampedPct >= 70
                        ? "bg-amber-500"
                        : "bg-emerald-600";
                const categoryLabels: Record<string, string> = {
                    AUTH_OTP: "OTP Verificare",
                    PASSWORD_RESET: "Resetare Parolă",
                    BOOKING_PENDING: "Rezervări Pending",
                    BOOKING_APPROVED: "Rezervări Aprobate",
                    BOOKING_PROPOSED: "Propuneri Interval",
                    BOOKING_REJECTED: "Rezervări Respinse",
                    BOOKING_PAYMENT: "Confirmări Plată",
                    CHAT_MESSAGE: "Mesaje Chat",
                    GENERAL: "Generale",
                };
                const categoryEntries = Object.entries(eu.byCategory || {}).filter(([, count]) => count > 0);

                return (
                    <Card id="email-usage" className="scroll-mt-32 border border-[#CBD5E1] shadow-xl p-6 bg-white dark:bg-gray-950">
                        <div className="mb-5 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                            <div>
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0F2FE] text-[#0369A1] text-[11px] font-black uppercase tracking-wider mb-2 border border-[#BAE6FD]">
                                    <Mail className="w-3.5 h-3.5 text-[#0284C7]" />
                                    Cotă Lunară Emailuri
                                </div>
                                <CardTitle className="text-2xl lg:text-3xl font-black text-gray-900 dark:text-white">
                                    Emailuri Trimise Lunar &amp; Prag 3,000
                                </CardTitle>
                                <CardDescription className="mt-1">
                                    Monitorizare lunară a emailurilor tranzacționale raportată la pragul gratuit de 3,000 emailuri/lună ({eu.currentMonthLabel || "luna curentă"}).
                                </CardDescription>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                        eu.provider === "resend"
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                            : eu.provider === "cloudflare"
                                            ? "bg-amber-50 text-amber-800 border-amber-200"
                                            : "bg-slate-100 text-slate-700 border-slate-200"
                                    }`}
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    {eu.provider === "resend"
                                        ? "Resend Activ (3,000/lună)"
                                        : eu.provider === "cloudflare"
                                        ? "Cloudflare Email Activ"
                                        : "Provider Email Neconfigurat"}
                                </span>
                                <span className="text-[11px] font-mono bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl text-slate-600">
                                    {eu.fromAddress}
                                </span>
                            </div>
                        </div>

                        {/* Top KPI Summary Cards */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                            <div className="p-4 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC]">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Trimise luna aceasta
                                </p>
                                <p className="text-2xl font-black text-slate-900 mt-1">
                                    {eu.sentThisMonth.toLocaleString()}{" "}
                                    <span className="text-sm font-bold text-slate-400">/ {eu.monthlyLimit.toLocaleString()}</span>
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC]">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Capacitate utilizată
                                </p>
                                <p
                                    className={`text-2xl font-black mt-1 ${
                                        clampedPct >= 90
                                            ? "text-rose-600"
                                            : clampedPct >= 70
                                            ? "text-amber-600"
                                            : "text-emerald-700"
                                    }`}
                                >
                                    {eu.usedPercent}%
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC]">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Disponibile până la prag
                                </p>
                                <p className="text-2xl font-black text-slate-900 mt-1">
                                    {eu.remaining.toLocaleString()}
                                </p>
                            </div>
                            <div className="p-4 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC]">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Eșuate luna aceasta
                                </p>
                                <p className={`text-2xl font-black mt-1 ${eu.failedThisMonth > 0 ? "text-rose-600" : "text-slate-900"}`}>
                                    {eu.failedThisMonth.toLocaleString()}
                                </p>
                            </div>
                        </div>

                        {/* Threshold Capacity Bar (3,000 Monthly Limit) */}
                        <div className="p-4 rounded-2xl border border-[#CBD5E1] bg-slate-50/70 mb-6 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                                <span className="font-extrabold text-slate-900">
                                    Utilizare prag lunar: {eu.sentThisMonth.toLocaleString()} / {eu.monthlyLimit.toLocaleString()} emailuri ({eu.usedPercent}%)
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full text-xs">
                                    Prag limită: {eu.monthlyLimit.toLocaleString()} / lună
                                </span>
                            </div>

                            <div
                                role="progressbar"
                                aria-valuenow={eu.sentThisMonth}
                                aria-valuemin={0}
                                aria-valuemax={eu.monthlyLimit}
                                className="w-full h-5 rounded-full bg-white border border-slate-200 overflow-hidden relative shadow-inner"
                            >
                                <div
                                    className={`h-full ${barColorClass} transition-all duration-500 rounded-full`}
                                    style={{
                                        width: eu.sentThisMonth > 0 ? `${Math.max(1.5, clampedPct)}%` : "0%",
                                    }}
                                />
                                <div
                                    title="Prag maxim: 3,000 emailuri/lună"
                                    className="absolute right-0 top-0 bottom-0 w-1 bg-rose-600"
                                />
                            </div>

                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>0</span>
                                <span>750 (25%)</span>
                                <span>1,500 (50%)</span>
                                <span>2,250 (75%)</span>
                                <span className="font-bold text-rose-600">3,000 (100% Prag)</span>
                            </div>
                        </div>

                        {/* Monthly Emails Sent vs 3,000 Limit Bar Chart */}
                        <div className="h-[260px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={eu.monthlySeries} margin={{ top: 16, right: 20, left: 0, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                                    <XAxis dataKey="month" tick={{ fontSize: 12, fontWeight: 700, fill: "#475569" }} />
                                    <YAxis
                                        domain={[0, (dataMax: number) => Math.max(3200, dataMax)]}
                                        tick={{ fontSize: 11, fontWeight: 600, fill: "#64748B" }}
                                    />
                                    <Tooltip
                                        content={({ active, payload, label }) => {
                                            if (!active || !payload || payload.length === 0) return null;
                                            const row = payload[0]?.payload as
                                                | {
                                                      sent?: number;
                                                      failed?: number;
                                                      byCategory?: Record<string, number>;
                                                  }
                                                | undefined;
                                            const sentCount = Number(row?.sent || 0);
                                            const failedCount = Number(row?.failed || 0);
                                            const monthCats = Object.entries(row?.byCategory || {}).filter(
                                                ([, count]) => Number(count) > 0
                                            );
                                            return (
                                                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs">
                                                    <p className="font-bold text-slate-900 mb-1.5">{label}</p>
                                                    <p className="font-semibold text-[#0F4C5C]">
                                                        Trimise: {sentCount.toLocaleString()} emailuri
                                                    </p>
                                                    <p className="font-semibold text-[#EF4444] mt-0.5">
                                                        Eșuate: {failedCount.toLocaleString()} emailuri
                                                    </p>
                                                    {monthCats.length > 0 && (
                                                        <div className="mt-2 pt-2 border-t border-slate-200 space-y-0.5">
                                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                                                Distribuție categorii
                                                            </p>
                                                            {monthCats.map(([cat, count]) => (
                                                                <p
                                                                    key={cat}
                                                                    className="flex items-center justify-between gap-4 text-slate-700"
                                                                >
                                                                    <span>{categoryLabels[cat] || cat}:</span>
                                                                    <strong className="text-slate-900">{count}</strong>
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        }}
                                    />
                                    <ReferenceLine
                                        y={3000}
                                        stroke="#DC2626"
                                        strokeWidth={2}
                                        strokeDasharray="6 4"
                                        label={{
                                            value: "Prag 3,000 / lună",
                                            position: "insideTopRight",
                                            fill: "#DC2626",
                                            fontSize: 11,
                                            fontWeight: 800,
                                        }}
                                    />
                                    <Bar dataKey="sent" name="Trimise" fill="#0F4C5C" radius={[6, 6, 0, 0]} barSize={32} />
                                    <Bar dataKey="failed" name="Eșuate" fill="#EF4444" radius={[6, 6, 0, 0]} barSize={16} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        {categoryEntries.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-slate-500 mr-1">Distribuție luna curentă:</span>
                                {categoryEntries.map(([cat, count]) => (
                                    <span
                                        key={cat}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                                    >
                                        <span>{categoryLabels[cat] || cat}:</span>
                                        <strong className="text-slate-900">{count}</strong>
                                    </span>
                                ))}
                            </div>
                        )}
                    </Card>
                );
            })()}

            {/* WEBSITE TRAFFIC ANALYTICS: Built-in GDPR PageView Stats + GA4 Status */}
            <Card id="site-traffic" className="scroll-mt-32 border border-[#CBD5E1] shadow-xl p-6 bg-white dark:bg-gray-950">
                <div className="mb-6 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-black uppercase tracking-wider mb-2 border border-[#FCD34D]">
                            <Globe className="w-3.5 h-3.5 text-[#D97706]" />
                            {t("admin.traffic.badge") || "Website Traffic Analytics"}
                        </div>
                        <CardTitle className="text-2xl lg:text-3xl font-black text-gray-900 dark:text-white">
                            {t("admin.traffic.title") || "Site Traffic & Visitor Analytics"}
                        </CardTitle>
                        <CardDescription className="mt-1">
                            {t("admin.traffic.desc") || "Live page views, unique visitors, top visited pages, traffic sources, and device breakdown (last 30 days)"}
                        </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                data.siteTraffic?.ga4Configured
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                            }`}
                        >
                            <span
                                className={`w-2 h-2 rounded-full ${
                                    data.siteTraffic?.ga4Configured ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                                }`}
                            />
                            {data.siteTraffic?.ga4Configured
                                ? `${t("admin.traffic.ga4Connected") || "GA4 Connected"} (${data.siteTraffic.ga4MeasurementId})`
                                : (t("admin.traffic.ga4Pending") || "GA4 Ready (set NEXT_PUBLIC_GA_MEASUREMENT_ID)")}
                        </span>
                        <a
                            href="https://analytics.google.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#111827] hover:bg-[#D97706] text-white text-xs font-bold transition-colors"
                        >
                            <span>{t("admin.traffic.openGa4") || "Open Google Analytics"}</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                    </div>
                </div>

                {/* Time Interval Selector (Data collection starts 01 Dec 2026) */}
                <div className="mb-5 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                            Interval:
                        </span>
                        {(
                            [
                                { id: "7d", label: "7 zile" },
                                { id: "14d", label: "14 zile" },
                                { id: "30d", label: "30 zile" },
                                { id: "since_dec1", label: "De la 1 Dec 2026" },
                            ] as const
                        ).map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                disabled={trafficLoading}
                                onClick={() => applyTrafficPreset(p.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                                    trafficPreset === p.id
                                        ? "bg-[#0F5C66] text-white border-[#0F5C66] shadow-xs"
                                        : "bg-white text-slate-700 border-slate-200 hover:border-[#0F5C66]"
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                            <span>De la:</span>
                            <input
                                type="date"
                                min="2026-12-01"
                                max={data.siteTraffic?.selectedRange?.maxDate || new Date().toISOString().slice(0, 10)}
                                value={trafficFrom}
                                onChange={(e) => {
                                    setTrafficFrom(e.target.value);
                                    setTrafficPreset("custom");
                                }}
                                className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold text-xs"
                            />
                        </label>
                        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                            <span>Până la:</span>
                            <input
                                type="date"
                                min="2026-12-01"
                                max={data.siteTraffic?.selectedRange?.maxDate || new Date().toISOString().slice(0, 10)}
                                value={trafficTo}
                                onChange={(e) => {
                                    setTrafficTo(e.target.value);
                                    setTrafficPreset("custom");
                                }}
                                className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold text-xs"
                            />
                        </label>
                        <button
                            type="button"
                            disabled={trafficLoading}
                            onClick={applyCustomTrafficRange}
                            className="h-8 px-3.5 rounded-lg bg-[#111827] hover:bg-[#0F5C66] text-white font-bold text-xs transition-colors disabled:opacity-50"
                        >
                            {trafficLoading ? "Se încarcă..." : "Aplică"}
                        </button>
                    </div>
                </div>

                {/* 5 Traffic & Security KPI Tiles */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 mb-6">
                    <div className="p-4 rounded-2xl bg-[#E0F2F3] border border-[#99D1D6]">
                        <p className="text-[10px] font-bold uppercase text-[#0F5C66]">{t("admin.traffic.viewsToday") || "Views Today"}</p>
                        <p className="text-2xl font-black text-[#111827] mt-0.5">{(data.siteTraffic?.viewsToday ?? 0).toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#DBEAFE] border border-[#93C5FD]">
                        <p className="text-[10px] font-bold uppercase text-[#1E3A8A]">
                            Vizualizări ({data.siteTraffic?.selectedRange?.daysCount || 14} zile)
                        </p>
                        <p className="text-2xl font-black text-[#111827] mt-0.5">{(data.siteTraffic?.viewsLast30Days ?? 0).toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#D1FAE5] border border-[#6EE7B7]">
                        <p className="text-[10px] font-bold uppercase text-[#1F6E58]">Vizitatori Unici (Interval)</p>
                        <p className="text-2xl font-black text-[#111827] mt-0.5">{(data.siteTraffic?.uniqueVisitors30d ?? 0).toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <p className="text-[10px] font-bold uppercase text-gray-500">Total (de la 1 Dec 2026)</p>
                        <p className="text-2xl font-black text-[#111827] mt-0.5">{(data.siteTraffic?.totalPageViews ?? 0).toLocaleString()}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 col-span-2 lg:col-span-1">
                        <p className="text-[10px] font-bold uppercase text-rose-700">Boți AI & Acces Riscant</p>
                        <p className="text-2xl font-black text-rose-900 mt-0.5">
                            {((data.siteTraffic?.securitySummary?.totalAiBotHits ?? 0) + (data.siteTraffic?.securitySummary?.totalRiskyHits ?? 0)).toLocaleString()}
                        </p>
                        <p className="text-[10px] font-semibold text-rose-700/90 mt-0.5">
                            {data.siteTraffic?.securitySummary?.totalAiBotHits ?? 0} AI · {data.siteTraffic?.securitySummary?.totalRiskyHits ?? 0} riscante
                        </p>
                    </div>
                </div>

                {/* Option 1: Interactive Multi-Layer Traffic & Security Area Chart */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
                    <span className="text-xs font-bold text-slate-600">
                        Apasă pe orice zi din grafic sau din bara de mai jos pentru a vedea exact IP-urile, locațiile, paginile verificate și alertele AI / risc.
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                        Start colectare: 01 Dec 2026
                    </span>
                </div>

                <div className="h-[310px] w-full mb-3">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                            data={data.siteTraffic?.dailyTrend || []}
                            margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
                            onClick={(state: any) => {
                                const payload = state?.activePayload?.[0]?.payload;
                                if (payload?.isoDate) {
                                    setSelectedTrafficDayIso(payload.isoDate);
                                }
                            }}
                            style={{ cursor: "pointer" }}
                        >
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                            <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600 }} />
                            <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 12 }} />
                            <Tooltip contentStyle={{ borderRadius: "16px", border: "1px solid #cbd5e1", boxShadow: "0 15px 25px -5px rgb(0 0 0 / 0.1)" }} />
                            <Legend verticalAlign="top" align="center" iconType="circle" wrapperStyle={{ paddingBottom: "16px" }} />
                            <Area
                                type="monotone"
                                dataKey="pageViews"
                                name={t("admin.traffic.legendViews") || "Page Views"}
                                stroke="#0F5C66"
                                fill="#E0F2F3"
                                strokeWidth={2.5}
                                activeDot={{ r: 6, strokeWidth: 2 }}
                            />
                            <Area
                                type="monotone"
                                dataKey="uniqueVisitors"
                                name={t("admin.traffic.legendVisitors") || "Unique Visitors"}
                                stroke="#1E3A8A"
                                fill="#DBEAFE"
                                strokeWidth={2.5}
                            />
                            <Area
                                type="monotone"
                                dataKey="aiAndRiskyHits"
                                name="Boți AI & Acces Riscant"
                                stroke="#E11D48"
                                fill="#FFE4E6"
                                fillOpacity={0.35}
                                strokeWidth={2}
                                strokeDasharray="5 3"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                {/* Clickable Day Strip + Option 1 Day Inspector Drawer (IP, Location, Pages & AI/Risk Alerts) */}
                {(() => {
                    const trend = data.siteTraffic?.dailyTrend || [];
                    const selectedDay =
                        trend.find((d) => d.isoDate === selectedTrafficDayIso) ||
                        [...trend].reverse().find((d) => d.pageViews > 0) ||
                        trend[trend.length - 1];
                    if (!selectedDay) return null;

                    const allIps = selectedDay.ipBreakdown || [];
                    const threatIps = allIps.filter((row) => row.riskLevel !== "clean");
                    const visibleIps = dayDrawerFilter === "threats" ? threatIps : allIps;

                    return (
                        <div className="mb-6 space-y-3">
                            {/* Quick scrollable day selector pills */}
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                {trend.map((day) => {
                                    const isSel = day.isoDate === selectedDay.isoDate;
                                    const hasRisk = (day.riskyHits || 0) > 0;
                                    const hasAi = (day.aiBotHits || 0) > 0;
                                    return (
                                        <button
                                            key={day.isoDate || day.date}
                                            type="button"
                                            onClick={() => setSelectedTrafficDayIso(day.isoDate || null)}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 transition-all ${
                                                isSel
                                                    ? "bg-[#0F5C66] text-white border-[#0F5C66] shadow-xs"
                                                    : hasRisk
                                                    ? "bg-rose-50 text-rose-800 border-rose-200 hover:border-rose-400"
                                                    : hasAi
                                                    ? "bg-violet-50 text-violet-800 border-violet-200 hover:border-violet-400"
                                                    : "bg-white text-slate-600 border-slate-200 hover:border-[#0F5C66]"
                                            }`}
                                        >
                                            <span>{day.date}</span>
                                            <span className={isSel ? "text-white/85" : "text-slate-400"}>({day.pageViews})</span>
                                            {hasRisk && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" title="Accesări riscante detectate" />}
                                            {!hasRisk && hasAi && <span className="w-1.5 h-1.5 rounded-full bg-violet-500" title="Boți AI detectați" />}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Option 1 Day Inspector Drawer */}
                            <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="px-2.5 py-1 rounded-lg bg-[#0F5C66] text-white text-xs font-extrabold">
                                            {selectedDay.date}
                                        </span>
                                        <span className="text-xs font-bold text-slate-800">
                                            {selectedDay.pageViews} vizualizări · {allIps.length} IP-uri distincte
                                        </span>
                                        {(selectedDay.riskyHits || 0) > 0 && (
                                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-extrabold">
                                                ⚠ {selectedDay.riskyHits} accesări riscante
                                            </span>
                                        )}
                                        {(selectedDay.aiBotHits || 0) > 0 && (
                                            <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 text-[11px] font-extrabold">
                                                🤖 {selectedDay.aiBotHits} boți AI
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1.5 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setDayDrawerFilter("all")}
                                            className={`px-3 py-1 rounded-lg font-bold border transition-all ${
                                                dayDrawerFilter === "all"
                                                    ? "bg-[#111827] text-white border-[#111827]"
                                                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                                            }`}
                                        >
                                            Toate IP-urile ({allIps.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDayDrawerFilter("threats")}
                                            className={`px-3 py-1 rounded-lg font-bold border transition-all ${
                                                dayDrawerFilter === "threats"
                                                    ? "bg-rose-600 text-white border-rose-600"
                                                    : "bg-white text-rose-700 border-rose-200 hover:border-rose-400"
                                            }`}
                                        >
                                            AI & Risc ({threatIps.length})
                                        </button>
                                    </div>
                                </div>

                                {visibleIps.length === 0 ? (
                                    <div className="rounded-xl bg-white border border-slate-200 px-4 py-4 text-xs font-semibold text-slate-500 text-center">
                                        {dayDrawerFilter === "threats"
                                            ? `Nicio accesare AI sau riscantă detectată în data de ${selectedDay.date}.`
                                            : `Nicio vizualizare înregistrată în data de ${selectedDay.date}.`}
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                                                    <th className="py-2.5 px-3">IP Address</th>
                                                    <th className="py-2.5 px-3">Locație</th>
                                                    <th className="py-2.5 px-3">Vizualizări</th>
                                                    <th className="py-2.5 px-3">Dispozitiv / Rol</th>
                                                    <th className="py-2.5 px-3">Pagini Verificate</th>
                                                    <th className="py-2.5 px-3">Clasificare</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {visibleIps.map((row) => (
                                                    <tr
                                                        key={`${selectedDay.isoDate}-${row.ip}`}
                                                        className={
                                                            row.riskLevel === "risky"
                                                                ? "bg-rose-50/60"
                                                                : row.riskLevel === "ai"
                                                                ? "bg-violet-50/50"
                                                                : "hover:bg-slate-50/70"
                                                        }
                                                    >
                                                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                                                            {row.ip}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                                                            <span className="inline-flex items-center gap-1">
                                                                <MapPin className="w-3 h-3 text-[#0F5C66] shrink-0" />
                                                                {row.location}
                                                            </span>
                                                        </td>
                                                        <td className="py-2.5 px-3 font-black text-[#0F5C66] whitespace-nowrap">
                                                            {row.views}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                                                            <span className="capitalize">{row.device}</span>
                                                            <span className="text-slate-400"> · {row.role}</span>
                                                        </td>
                                                        <td className="py-2.5 px-3 text-slate-600 max-w-[300px]">
                                                            <div className="flex flex-wrap gap-1">
                                                                {row.pages.slice(0, 4).map((pg) => (
                                                                    <span
                                                                        key={pg.path}
                                                                        title={pg.path}
                                                                        className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] max-w-[180px] truncate"
                                                                    >
                                                                        {pg.path} ({pg.count})
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </td>
                                                        <td className="py-2.5 px-3 whitespace-nowrap">
                                                            {row.riskLevel === "risky" ? (
                                                                <span
                                                                    title={row.reason || undefined}
                                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200"
                                                                >
                                                                    ⚠ {row.riskLabel}
                                                                </span>
                                                            ) : row.riskLevel === "ai" ? (
                                                                <span
                                                                    title={row.reason || undefined}
                                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-100 text-violet-800 border border-violet-200"
                                                                >
                                                                    🤖 {row.riskLabel}
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                                    ✓ {row.riskLabel}
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })()}

                {/* Top Visited Pages + Sources & Devices */}
                {(data.siteTraffic?.viewsLast30Days ?? 0) === 0 ? (
                    <div className="p-6 rounded-2xl bg-gray-50 border border-gray-200 text-center text-xs font-semibold text-gray-500">
                        {t("admin.traffic.noData") || "No consented traffic recorded yet. Visitors who accept Analytics Cookies appear here automatically."}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                            <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                                {t("admin.traffic.topPages") || "Top Visited Pages"}
                            </h3>
                            <div className="space-y-2.5">
                                {(data.siteTraffic?.topPages || []).map((tp) => {
                                    const maxViews = data.siteTraffic?.topPages?.[0]?.views || 1;
                                    const pct = Math.max(8, Math.round((tp.views / maxViews) * 100));
                                    return (
                                        <div key={tp.path} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-mono font-bold text-[#111827] truncate pr-3">{tp.path}</span>
                                                <span className="font-bold text-[#0F5C66] shrink-0">
                                                    {tp.views} ({tp.uniqueVisitors} uniq)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                                                <div className="h-full bg-[#0F5C66] rounded-full" style={{ width: `${pct}%` }} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4">
                            <div className="space-y-2">
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                                    {t("admin.traffic.topSources") || "Traffic Sources"}
                                </h3>
                                <div className="space-y-1.5">
                                    {(data.siteTraffic?.topReferrers || []).map((ref) => (
                                        <div key={ref.source} className="flex items-center justify-between text-xs px-3 py-1.5 rounded-xl bg-white border border-gray-200">
                                            <span className="font-semibold text-gray-800 truncate">{ref.source}</span>
                                            <span className="font-black text-[#1E3A8A]">{ref.views}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3 pt-2 border-t border-gray-200">
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                                    {t("admin.traffic.devices") || "Device Breakdown"}
                                </h3>
                                <div className="grid grid-cols-3 gap-2.5 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTrafficDevice((prev) => (prev === "desktop" ? "all" : "desktop"))}
                                        className={`p-2.5 rounded-xl bg-white border flex items-center gap-2 text-left transition-all cursor-pointer ${
                                            selectedTrafficDevice === "desktop"
                                                ? "border-[#0F5C66] ring-2 ring-[#0F5C66]/20 shadow-xs"
                                                : "border-gray-200 hover:border-gray-300"
                                        }`}
                                    >
                                        <Monitor className="w-4 h-4 text-[#0F5C66] shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">Desktop</p>
                                            <p className="font-black text-gray-900">{data.siteTraffic?.deviceBreakdown?.desktop ?? 0}</p>
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTrafficDevice((prev) => (prev === "mobile" ? "all" : "mobile"))}
                                        className={`p-2.5 rounded-xl bg-white border flex items-center gap-2 text-left transition-all cursor-pointer ${
                                            selectedTrafficDevice === "mobile"
                                                ? "border-[#1E3A8A] ring-2 ring-[#1E3A8A]/20 shadow-xs"
                                                : "border-gray-200 hover:border-gray-300"
                                        }`}
                                    >
                                        <Smartphone className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">Mobile</p>
                                            <p className="font-black text-gray-900">{data.siteTraffic?.deviceBreakdown?.mobile ?? 0}</p>
                                        </div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedTrafficDevice((prev) => (prev === "tablet" ? "all" : "tablet"))}
                                        className={`p-2.5 rounded-xl bg-white border flex items-center gap-2 text-left transition-all cursor-pointer ${
                                            selectedTrafficDevice === "tablet"
                                                ? "border-[#1F6E58] ring-2 ring-[#1F6E58]/20 shadow-xs"
                                                : "border-gray-200 hover:border-gray-300"
                                        }`}
                                    >
                                        <Tablet className="w-4 h-4 text-[#1F6E58] shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase">Tablet</p>
                                            <p className="font-black text-gray-900">{data.siteTraffic?.deviceBreakdown?.tablet ?? 0}</p>
                                        </div>
                                    </button>
                                </div>

                                {/* IP & Location Breakdown per Device */}
                                <div data-device-ip-breakdown="true" className="pt-2 border-t border-gray-200/80 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-[11px] font-black uppercase tracking-wider text-gray-600">
                                            {t("admin.traffic.ipLocationByDevice") || "IP & Location by Device"}
                                        </p>
                                        {selectedTrafficDevice !== "all" && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedTrafficDevice("all")}
                                                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 transition-colors"
                                            >
                                                {t("admin.traffic.allDevices") || "All"}
                                            </button>
                                        )}
                                    </div>
                                    <div className="max-h-[260px] overflow-y-auto space-y-2.5 pr-1">
                                        {(
                                            [
                                                { key: "desktop" as const, label: "Desktop", Icon: Monitor, accent: "text-[#0F5C66]" },
                                                { key: "mobile" as const, label: "Mobile", Icon: Smartphone, accent: "text-[#1E3A8A]" },
                                                { key: "tablet" as const, label: "Tablet", Icon: Tablet, accent: "text-[#1F6E58]" },
                                            ]
                                        )
                                            .filter((grp) => {
                                                if (selectedTrafficDevice !== "all") return selectedTrafficDevice === grp.key;
                                                const list = data.siteTraffic?.deviceTrafficDetails?.[grp.key] || [];
                                                return list.length > 0;
                                            })
                                            .map((grp) => {
                                                const rows = data.siteTraffic?.deviceTrafficDetails?.[grp.key] || [];
                                                return (
                                                    <div key={grp.key} className="rounded-xl bg-white border border-gray-200 p-2.5 space-y-1.5">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-1.5">
                                                                <grp.Icon className={`w-3.5 h-3.5 ${grp.accent}`} />
                                                                <span className="text-[11px] font-black uppercase tracking-wide text-gray-800">
                                                                    {grp.label}
                                                                </span>
                                                            </div>
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                                                {rows.length} {rows.length === 1 ? "IP" : "IPs"}
                                                            </span>
                                                        </div>
                                                        {rows.length === 0 ? (
                                                            <p className="text-[11px] text-gray-400 italic py-1">
                                                                {t("admin.traffic.noDeviceTraffic") || "No traffic recorded for this device."}
                                                            </p>
                                                        ) : (
                                                            <div className="space-y-1">
                                                                {rows.map((entry) => (
                                                                    <div
                                                                        key={`${grp.key}-${entry.ip}-${entry.location}`}
                                                                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1 border-t border-gray-100 first:border-t-0"
                                                                    >
                                                                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                                            <span className="font-mono text-[11px] font-bold text-[#111827] bg-slate-100 px-2 py-0.5 rounded-md">
                                                                                {entry.ip}
                                                                            </span>
                                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-600 truncate max-w-[200px]">
                                                                                <MapPin className="w-3 h-3 text-[#0F5C66] shrink-0" />
                                                                                <span className="truncate">{entry.location}</span>
                                                                            </span>
                                                                        </div>
                                                                        <span className="text-[11px] font-black text-[#0F5C66] shrink-0">
                                                                            {entry.views} {t("admin.traffic.viewsShort") || "views"}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <p className="mt-4 text-[11px] text-gray-500 font-medium">
                    {t("admin.traffic.gdprNote") || "GDPR Compliant: Tracks only visitors who enable Analytics Cookies. Admin routes (/admin/*) are excluded."}
                </p>
            </Card>

            {/* CLOUDFLARE & DATABASE MEMORY USAGE MONITOR (Option 1) */}
            <StorageMemoryMonitor />

            {/* GRAPH 1: Platform Utilization (Hours Based) */}
            <Card className="border-none shadow-2xl p-6 bg-white dark:bg-gray-950">
                <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <CardTitle className="text-3xl font-black">{t("admin.graph1.title")}</CardTitle>
                        <CardDescription>{t("admin.graph1.desc")}</CardDescription>
                    </div>
                    <div className="flex gap-8">
                        <div className="text-right">
                            <p className="text-[10px] uppercase font-bold text-gray-400">{t("admin.graph1.capacity")}</p>
                            <p className="text-2xl font-black">{data.activityTrend[0]?.available?.toLocaleString()} <span className="text-xs text-gray-400">{t("admin.graph1.hoursMo")}</span></p>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] uppercase font-bold text-blue-500">{t("admin.graph1.bookedSessions")}</p>
                            <p className="text-2xl font-black text-blue-600">{data.totalBookings} <span className="text-xs text-blue-400">{t("admin.graph1.bookings")}</span></p>
                        </div>
                    </div>
                </div>
                <div className="h-[420px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.activityTrend} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                            <Tooltip
                                contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)" }}
                                cursor={{ fill: "#f8fafc" }}
                            />
                            <Legend verticalAlign="top" align="center" iconType="circle" wrapperStyle={{ paddingBottom: "24px" }} />
                            <Bar dataKey="available" name={t("admin.graph1.legendAvailable")} fill="#e2e8f0" radius={[6, 6, 0, 0]} barSize={22} />
                            <Bar dataKey="booked" name={t("admin.graph1.legendBooked")} fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={22} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            {/* GRAPH 2: Combined Revenue Distribution Graph */}
            <Card className="border-none shadow-2xl p-6 bg-white dark:bg-gray-950">
                <div className="mb-6">
                    <CardTitle className="text-3xl font-black">{t("admin.graph2.title")}</CardTitle>
                    <CardDescription>{t("admin.graph2.desc")}</CardDescription>
                </div>
                <div className="h-[380px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.activityTrend} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} tickFormatter={(v) => `${v} RON`} />
                            <Tooltip
                                contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)" }}
                            />
                            <Legend verticalAlign="top" align="center" iconType="circle" wrapperStyle={{ paddingBottom: "24px" }} />
                            <Bar dataKey="renterRevenue" name={t("admin.graph2.legendRenter")} fill="#0F5C66" radius={[6, 6, 0, 0]} />
                            <Bar dataKey="ownerRevenue" name={t("admin.graph2.legendOwner")} fill="#1E3A8A" radius={[6, 6, 0, 0]} />
                            <Bar dataKey="adminRevenue" name={t("admin.graph2.legendAdmin")} fill="#D97706" radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            {/* GRAPHS 3, 4, 5: Individual Role Analytics */}
            <div className="space-y-6">
                <h2 className="text-3xl font-black italic border-l-8 border-[#D97706] pl-4 uppercase tracking-tighter">
                    {t("admin.graph3.sectionTitle")}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Renter Insights */}
                    <Card className="p-6 border border-[#E2E8F0] shadow-lg">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-3 bg-[#E0F2F3] rounded-2xl"><DollarSign className="w-6 h-6 text-[#0F5C66]" /></div>
                            <div>
                                <h3 className="font-bold">{t("admin.graph3.renterFlow")}</h3>
                                <p className="text-[10px] text-gray-500">{t("admin.graph3.renterFlowSub")}</p>
                            </div>
                        </div>
                        <div className="h-[170px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={data.activityTrend}>
                                    <Tooltip />
                                    <Line type="monotone" dataKey="renterRevenue" name={t("admin.graph2.legendRenter")} stroke="#0F5C66" strokeWidth={3} dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="mt-4 pt-4 border-t flex justify-between items-end">
                            <span className="text-xs font-bold text-gray-400 uppercase">{t("admin.field.totalSpend")}</span>
                            <span className="text-2xl font-black text-[#0F5C66]">{data.globalFinancials.totalRenterSpend.toLocaleString()} <span className="text-xs text-gray-400">RON</span></span>
                        </div>
                    </Card>

                    {/* Owner Insights */}
                    <Card className="p-6 border border-[#E2E8F0] shadow-lg">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-3 bg-[#DBEAFE] rounded-2xl"><TrendingUp className="w-6 h-6 text-[#1E3A8A]" /></div>
                            <div>
                                <h3 className="font-bold">{t("admin.graph3.ownerYield")}</h3>
                                <p className="text-[10px] text-gray-500">{t("admin.graph3.ownerYieldSub")}</p>
                            </div>
                        </div>
                        <div className="h-[170px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={data.activityTrend}>
                                    <Tooltip />
                                    <Line type="monotone" dataKey="ownerRevenue" name={t("admin.graph2.legendOwner")} stroke="#1E3A8A" strokeWidth={3} dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="mt-4 pt-4 border-t flex justify-between items-end">
                            <span className="text-xs font-bold text-gray-400 uppercase">{t("admin.graph3.totalYield")}</span>
                            <span className="text-2xl font-black text-[#1E3A8A]">{data.globalFinancials.totalOwnerYield.toLocaleString()} <span className="text-xs text-gray-400">RON</span></span>
                        </div>
                    </Card>

                    {/* Admin Share Insights */}
                    <Card className="p-6 border border-[#E2E8F0] shadow-lg">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-3 bg-[#FEF3C7] rounded-2xl"><ShieldCheck className="w-6 h-6 text-[#D97706]" /></div>
                            <div>
                                <h3 className="font-bold">{t("admin.graph3.adminCommission")}</h3>
                                <p className="text-[10px] text-gray-500">{t("admin.graph3.adminCommissionSub")}</p>
                            </div>
                        </div>
                        <div className="h-[170px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={data.activityTrend}>
                                    <Tooltip />
                                    <Area type="monotone" dataKey="adminRevenue" name={t("admin.graph2.legendAdmin")} stroke="#D97706" fill="#FEF3C7" strokeWidth={3} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="mt-4 pt-4 border-t flex justify-between items-end">
                            <span className="text-xs font-bold text-gray-400 uppercase">{t("admin.graph3.totalAdminShare")}</span>
                            <span className="text-2xl font-black text-[#D97706]">{data.globalFinancials.totalAdminShare.toLocaleString()} <span className="text-xs text-gray-400">RON</span></span>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Admin Reply to Public Inquiry Dialog */}
            <Dialog open={Boolean(replyingInquiry)} onOpenChange={(open) => !open && !sendingReply && setReplyingInquiry(null)}>
                <DialogContent className="sm:max-w-lg bg-white rounded-2xl p-6">
                    <DialogHeader className="space-y-1">
                        <DialogTitle className="text-lg font-black text-gray-900">
                            Răspunde utilizatorului pe email
                        </DialogTitle>
                        <DialogDescription className="text-xs text-gray-500">
                            Răspunsul va fi transmis direct pe adresa de email specificată de utilizator:{" "}
                            <span className="font-mono font-bold text-[#111827]">{replyingInquiry?.email}</span>
                        </DialogDescription>
                    </DialogHeader>

                    {replyingInquiry && (
                        <div className="my-2 p-3 bg-gray-50 rounded-xl border text-xs space-y-1">
                            <span className="text-[10px] font-bold uppercase text-gray-500">Mesaj inițial:</span>
                            <p className="text-gray-800 italic">"{replyingInquiry.message}"</p>
                        </div>
                    )}

                    <div className="my-3">
                        <label className="text-xs font-bold text-gray-700 mb-1 block">
                            Răspunsul tău (transmis pe email):
                        </label>
                        <Textarea
                            value={adminReplyText}
                            onChange={(e) => setAdminReplyText(e.target.value)}
                            rows={4}
                            placeholder="Bună ziua! Vă mulțumim pentru mesaj. În legătură cu sesizarea dumneavoastră..."
                            className="text-xs"
                        />
                    </div>

                    <DialogFooter className="flex sm:justify-between gap-2 pt-2">
                        <Button
                            variant="outline"
                            onClick={() => setReplyingInquiry(null)}
                            disabled={sendingReply}
                            className="text-xs font-bold"
                        >
                            {t("common.cancel") || "Cancel"}
                        </Button>
                        <Button
                            onClick={handleSendReply}
                            disabled={sendingReply || !adminReplyText.trim()}
                            className="bg-[#111827] hover:bg-[#D97706] text-white text-xs font-bold transition-colors"
                        >
                            {sendingReply ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                    {t("common.sending") || "Sending..."}
                                </>
                            ) : (
                                <>
                                    <Send className="w-3.5 h-3.5 mr-1.5" />
                                    {t("inquiry.sendEmailReply") || "Send via Email"}
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Admin Confirm Delete User Profile Dialog */}
            <Dialog
                open={Boolean(deleteTargetProfile)}
                onOpenChange={(open) => {
                    if (!deletingProfile && !open) setDeleteTargetProfile(null);
                }}
            >
                <DialogContent className="sm:max-w-md bg-white text-slate-900 rounded-2xl border border-slate-200 p-6">
                    <DialogHeader className="space-y-2 text-left">
                        <DialogTitle className="flex items-center gap-2 text-rose-600 text-lg font-extrabold">
                            <span className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-4 h-4 text-rose-600" />
                            </span>
                            <span>Ștergi profilul „{deleteTargetProfile?.name}”?</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-600 leading-relaxed">
                            Această acțiune va șterge definitiv profilul{" "}
                            <strong>{deleteTargetProfile?.email}</strong> ({deleteTargetProfile?.role}),
                            toate spațiile, serviciile, rezervările și conversațiile chat asociate.
                        </DialogDescription>
                    </DialogHeader>

                    {deleteTargetProfile && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                            <p>
                                <strong>Arhivă Admin:</strong> Contactul, spațiile și rulajul total (
                                <strong>
                                    {(
                                        deleteTargetProfile.totalOwnerEarned +
                                        deleteTargetProfile.totalRenterSpend
                                    ).toLocaleString()}{" "}
                                    RON
                                </strong>
                                ) vor fi salvate automat în folderul Arhivă de mai jos.
                            </p>
                        </div>
                    )}

                    <DialogFooter className="gap-2 pt-2 sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={deletingProfile}
                            onClick={() => setDeleteTargetProfile(null)}
                            className="rounded-xl text-xs font-bold"
                        >
                            Anulează
                        </Button>
                        <Button
                            type="button"
                            data-admin-confirm-delete="true"
                            disabled={deletingProfile}
                            onClick={handleAdminDeleteProfile}
                            className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                        >
                            {deletingProfile ? (
                                <span className="inline-flex items-center gap-1.5">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    Se șterge...
                                </span>
                            ) : (
                                "Da, șterge și arhivează"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Admin Confirm Purge Archive Entry Dialog */}
            <Dialog
                open={Boolean(purgeArchiveTarget)}
                onOpenChange={(open) => {
                    if (!purgingArchive && !open) setPurgeArchiveTarget(null);
                }}
            >
                <DialogContent className="sm:max-w-md bg-white text-slate-900 rounded-2xl border border-slate-200 p-6">
                    <DialogHeader className="space-y-2 text-left">
                        <DialogTitle className="flex items-center gap-2 text-rose-600 text-lg font-extrabold">
                            <span className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                                <Trash2 className="w-4 h-4 text-rose-600" />
                            </span>
                            <span>Ștergi detaliile din Arhivă pentru „{purgeArchiveTarget?.userName}”?</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-600 leading-relaxed">
                            Datele de contact (email, telefon, adresă) și lista de spații/servicii vor fi șterse definitiv din arhivă. Vor rămâne păstrate în registru doar{" "}
                            <strong>numele utilizatorului</strong> și <strong>veniturile totale pe platformă</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="gap-2 pt-2 sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={purgingArchive}
                            onClick={() => setPurgeArchiveTarget(null)}
                            className="rounded-xl text-xs font-bold"
                        >
                            Anulează
                        </Button>
                        <Button
                            type="button"
                            data-admin-confirm-purge="true"
                            disabled={purgingArchive}
                            onClick={handleAdminPurgeArchive}
                            className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                        >
                            {purgingArchive ? (
                                <span className="inline-flex items-center gap-1.5">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    Se șterge...
                                </span>
                            ) : (
                                "Șterge detalii din Arhivă"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
