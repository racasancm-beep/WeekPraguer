"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
    MessageSquare,
    Send,
    Clock,
    Lock,
    ShieldAlert,
    CheckCircle2,
    Calendar,
    Building2,
    ArrowLeft,
    RefreshCw,
    Bot,
    Bell,
    User,
    KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { formatBookingDateForSpace } from "@/lib/booking-time";
import { useUnreadChat } from "@/lib/unread-chat-context";
import { isChatMessageVisibleToUser } from "@/lib/chat-visibility";

interface ConversationItem {
    id: string;
    bookingId: string;
    space: {
        id: string;
        name: string;
        address: string;
        city: string;
        accessCode?: string | null;
        isService?: boolean;
        serviceCategory?: string | null;
        photos?: { url: string }[];
    };
    booking: {
        id: string;
        startTime: string;
        endTime: string;
        status: string;
        totalPrice: number;
        accessCode?: string | null;
    };
    otherParty: {
        id: string;
        name: string | null;
        email: string;
    };
    isUserOwner: boolean;
    lastMessage?: {
        content: string;
        createdAt: string;
        senderRole: string;
        isAutomated: boolean;
    } | null;
    activeStatus: {
        isActive: boolean;
        expiresAt: string;
        isExpired: boolean;
    };
    status: string;
    unreadCount?: number;
}

interface MessageItem {
    id: string;
    conversationId: string;
    senderId?: string | null;
    senderRole: string;
    content: string;
    isAutomated: boolean;
    automatedType?: string | null;
    createdAt: string;
    sender?: {
        id: string;
        name: string | null;
        email: string;
    } | null;
}

function MessagesContent() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const searchParams = useSearchParams();
    const initialBookingId = searchParams.get("bookingId");
    const initialConversationId = searchParams.get("conversationId");
    const { t } = useLanguage();
    const { refreshUnreadCount } = useUnreadChat();

    const [conversations, setConversations] = useState<ConversationItem[]>([]);
    const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
    const [messages, setMessages] = useState<MessageItem[]>([]);
    const [currentConversation, setCurrentConversation] = useState<any | null>(null);
    const [newMessage, setNewMessage] = useState("");
    const [loadingList, setLoadingList] = useState(true);
    const [loadingChat, setLoadingChat] = useState(false);
    const [sending, setSending] = useState(false);

    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Fetch conversation list
    const fetchConversations = async (autoSelectFirst = true) => {
        try {
            const res = await fetch("/api/chat/conversations");
            if (res.ok) {
                const data = await res.json();
                const list: ConversationItem[] = data.conversations || [];
                setConversations(list);

                if (list.length > 0 && autoSelectFirst && !selectedConvId) {
                    if (initialConversationId) {
                        const byConvId = list.find((c) => c.id === initialConversationId);
                        if (byConvId) {
                            setSelectedConvId(byConvId.id);
                            return;
                        }
                    }
                    if (initialBookingId) {
                        const target = list.find((c) => c.bookingId === initialBookingId);
                        if (target) {
                            setSelectedConvId(target.id);
                            return;
                        }
                    }
                    if (typeof window !== "undefined" && window.innerWidth >= 768) {
                        setSelectedConvId(list[0].id);
                    }
                }
            }
        } catch (e) {
            console.error("Error fetching conversations:", e);
        } finally {
            setLoadingList(false);
        }
    };

    // Auto-create/open conversation if initialBookingId is provided
    useEffect(() => {
        if (status === "authenticated" && initialBookingId) {
            fetch("/api/chat/conversations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ bookingId: initialBookingId }),
            })
                .then(async (res) => {
                    const data = await res.json();
                    if (!res.ok) {
                        toast.error(data.message || "Chatul nu este disponibil încă.");
                    } else if (data?.conversation?.id) {
                        setSelectedConvId(data.conversation.id);
                    }
                    fetchConversations(false);
                })
                .catch(() => {
                    fetchConversations(true);
                });
        } else if (status === "authenticated") {
            fetchConversations(true);
        }
    }, [status, initialBookingId]);

    // Fetch messages for selected conversation
    const fetchSelectedChat = async (silent = false) => {
        if (!selectedConvId) return;
        if (!silent) setLoadingChat(true);
        try {
            const res = await fetch(
                `/api/chat/conversations/${selectedConvId}${silent ? "?poll=1" : ""}`
            );
            if (res.ok) {
                const data = await res.json();
                const incomingConv = data.conversation;
                const incomingMessages: MessageItem[] = incomingConv.messages || [];

                setCurrentConversation((prev: any) => {
                    if (
                        incomingConv?.space &&
                        !incomingConv.space.photos &&
                        prev?.id === incomingConv.id &&
                        prev?.space?.photos
                    ) {
                        return {
                            ...incomingConv,
                            space: {
                                ...incomingConv.space,
                                photos: prev.space.photos,
                            },
                        };
                    }
                    return incomingConv;
                });

                let messageCountChanged = false;
                setMessages((prev) => {
                    messageCountChanged = prev.length !== incomingMessages.length;
                    return incomingMessages;
                });

                setConversations((prev) =>
                    prev.map((c) => (c.id === selectedConvId ? { ...c, unreadCount: 0 } : c))
                );
                if (!silent || messageCountChanged) {
                    refreshUnreadCount();
                }
            }
        } catch (e) {
            console.error("Error loading chat messages:", e);
        } finally {
            if (!silent) setLoadingChat(false);
        }
    };

    useEffect(() => {
        if (selectedConvId) {
            fetchSelectedChat(false);

            // Set up visibility-aware polling every 8 seconds for live chat
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            pollTimerRef.current = setInterval(() => {
                if (typeof document !== "undefined" && document.visibilityState === "visible") {
                    fetchSelectedChat(true);
                }
            }, 8000);

            const handleVisibilityChange = () => {
                if (document.visibilityState === "visible") {
                    fetchSelectedChat(true);
                }
            };
            document.addEventListener("visibilitychange", handleVisibilityChange);

            return () => {
                if (pollTimerRef.current) clearInterval(pollTimerRef.current);
                document.removeEventListener("visibilitychange", handleVisibilityChange);
            };
        }

        return () => {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        };
    }, [selectedConvId]);

    useEffect(() => {
        const container = messagesContainerRef.current;
        if (container) {
            container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
        }
    }, [messages]);

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        const content = newMessage.trim();
        if (!content || !selectedConvId || sending) return;

        setSending(true);
        try {
            const res = await fetch(`/api/chat/conversations/${selectedConvId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content }),
            });
            const data = await res.json();
            if (res.ok) {
                setNewMessage("");
                setMessages((prev) => [...prev, data.message]);
                fetchConversations(false);
                refreshUnreadCount();
            } else {
                toast.error(data.message || "Eroare la trimiterea mesajului");
            }
        } catch (err) {
            toast.error("Eroare de rețea.");
        } finally {
            setSending(false);
        }
    };

    // 1. Unauthenticated view with DISCLAIMER as requested
    if (status === "unauthenticated") {
        return (
            <div className="min-h-[70vh] flex items-center justify-center p-4 bg-[#F8FAFC]">
                <div className="max-w-md w-full p-8 bg-white dark:bg-gray-800 rounded-3xl border border-[#E2E8F0] shadow-xl text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] text-[var(--role-accent)] flex items-center justify-center mx-auto shadow-sm">
                        <Lock className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-black text-[#111827] dark:text-gray-100">
                        {t("chat.loginRequiredTitle") || "Autentificare Necesară"}
                    </h2>
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 leading-relaxed">
                        <ShieldAlert className="w-5 h-5 text-amber-600 mx-auto mb-1.5" />
                        {t("chat.loginDisclaimer") ||
                            "Trebuie să fii autentificat pentru a putea discuta cu alți membri ai platformei. Chatul se activează automat după rezervarea unui spațiu și este disponibil până la 48 de ore după check-out."}
                    </div>
                    <Button
                        onClick={() => router.push("/login?callbackUrl=/messages")}
                        className="w-full h-11 bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl role-transition"
                    >
                        {t("nav.login")}
                    </Button>
                </div>
            </div>
        );
    }

    if (status === "loading" || loadingList) {
        return (
            <div className="min-h-[70vh] flex items-center justify-center">
                <div className="flex items-center gap-2 text-[var(--role-accent)] font-bold">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>{t("common.loading") || "Se încarcă mesajele..."}</span>
                </div>
            </div>
        );
    }

    const currentUserId = (session?.user as any)?.id;
    const role = (session?.user as any)?.role;
    const isOwnerRole = role === "OWNER" || role === "SERVICE_OWNER";

    return (
        <div className="max-w-7xl mx-auto py-3 sm:py-5 px-2.5 sm:px-6">
            <div className="mb-3 flex items-center justify-between">
                <div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#111827] dark:text-gray-100 flex items-center gap-2.5">
                        <MessageSquare className="w-6 h-6 text-[var(--role-accent)]" />
                        <span>{t("chat.platformChatTitle") || "Mesagerie & Notificări Platformă"}</span>
                    </h1>
                    <p className="text-xs text-[#4B5563] mt-0.5">
                        {t("chat.platformChatSubtitle") ||
                            "Chat securizat între proprietari și clienți, activ de la confirmare până la 48h după check-out."}
                    </p>
                </div>
            </div>

            {/* Responsive split-pane chat card */}
            <div className="bg-white dark:bg-gray-800 rounded-3xl border border-[#E2E8F0] dark:border-gray-700 shadow-xl overflow-hidden flex flex-col md:flex-row h-[calc(100dvh-215px)] sm:h-[78vh] min-h-[460px] sm:min-h-[580px] max-h-[900px]">
                {/* Left Panel: Conversation List */}
                <div
                    className={`${
                        selectedConvId ? "hidden md:flex" : "flex"
                    } w-full md:w-64 lg:w-72 xl:w-[360px] shrink-0 border-r border-[#E2E8F0] dark:border-gray-700 flex-col h-full min-h-0 bg-[#F8FAFC] dark:bg-gray-900/40`}
                >
                    <div className="p-3.5 border-b border-[#E2E8F0] dark:border-gray-700 flex items-center justify-between shrink-0 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm">
                        <span className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-[var(--role-accent)]" />
                            <span>{t("chat.conversationsTitle") || "Conversații Active"}</span>
                            <span className="bg-[#E2E8F0] dark:bg-gray-700 text-[#111827] dark:text-gray-300 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                                {conversations.length}
                            </span>
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => fetchConversations(false)}
                            className="h-7 w-7 p-0 text-gray-500 hover:text-[var(--role-accent)]"
                            title="Reîmprospătează"
                        >
                            <RefreshCw className="w-3.5 h-3.5" />
                        </Button>
                    </div>

                    <div className="flex-1 overflow-y-auto min-h-0 divide-y divide-gray-100 dark:divide-gray-800 overscroll-contain">
                        {conversations.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 space-y-2">
                                <MessageSquare className="w-10 h-10 mx-auto text-gray-300" />
                                <p className="text-xs font-semibold">
                                    {t("chat.noConversations") ||
                                        "Nu ai nicio conversație activă. Chatul se activează automat atunci când un spațiu este rezervat."}
                                </p>
                            </div>
                        ) : (
                            conversations.map((conv) => {
                                const isSelected = conv.id === selectedConvId;
                                const isExpired = conv.activeStatus?.isExpired;
                                return (
                                    <button
                                        key={conv.id}
                                        onClick={() => setSelectedConvId(conv.id)}
                                        className={`w-full p-3.5 text-left transition-colors flex items-start gap-3 ${
                                            isSelected
                                                ? "bg-[var(--role-accent-tint)]/55 dark:bg-gray-800 border-l-4 border-l-[var(--role-accent)]"
                                                : "hover:bg-white dark:hover:bg-gray-800/60"
                                        }`}
                                    >
                                        <div className="relative w-10 h-10 rounded-2xl bg-[var(--role-accent-tint)] text-[var(--role-accent)] border border-[var(--role-accent-border)] font-bold flex items-center justify-center shrink-0 shadow-sm text-sm">
                                            {(conv.otherParty?.name?.[0] || (role === "ADMIN" ? conv.otherParty?.email?.[0] : null) || (conv.isUserOwner ? "C" : "G")).toUpperCase()}
                                            {conv.unreadCount && conv.unreadCount > 0 && !isSelected ? (
                                                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md ring-2 ring-white animate-pulse">
                                                    {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
                                                </span>
                                            ) : null}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-1 mb-0.5">
                                                <p className="text-xs font-bold text-[#111827] dark:text-gray-100 truncate">
                                                    {conv.otherParty?.name || (role === "ADMIN" ? conv.otherParty?.email?.split("@")[0] : null) || (conv.isUserOwner ? (t("renter.roleBadge") || "Client") : (t("owner.roleBadge") || "Gazdă"))}
                                                </p>
                                                <div className="flex items-center gap-1">
                                                    {conv.unreadCount && conv.unreadCount > 0 && !isSelected ? (
                                                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-rose-500 text-white shadow-xs animate-pulse">
                                                            {conv.unreadCount} nou
                                                        </span>
                                                    ) : null}
                                                    <span
                                                        className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-full ${
                                                            isExpired
                                                                ? "bg-gray-200 text-gray-600"
                                                                : conv.space?.isService
                                                                ? "bg-[#D1FAE5] text-[#1F6E58]"
                                                                : "bg-emerald-100 text-emerald-800"
                                                        }`}
                                                    >
                                                        {isExpired ? "Arhivat" : conv.space?.isService ? "Liber (24h)" : "Activ"}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 mb-0.5">
                                                {conv.space?.isService && (
                                                    <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                                        Serviciu
                                                    </span>
                                                )}
                                                <p className="text-[11px] font-semibold text-[var(--role-accent)] truncate">
                                                    {conv.space.name}
                                                </p>
                                            </div>
                                            <p className="text-[10px] text-gray-400 truncate mt-0.5">
                                                {conv.lastMessage?.content || "Niciun mesaj încă"}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Right Panel: Active Chat Thread */}
                <div
                    className={`${
                        !selectedConvId ? "hidden md:flex" : "flex"
                    } flex-1 flex-col h-full min-h-0 bg-white dark:bg-gray-800 min-w-0`}
                >
                    {!currentConversation ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
                            <div>
                                <MessageSquare className="w-12 h-12 mx-auto text-gray-300 mb-2" />
                                <p className="text-sm font-semibold">
                                    {t("chat.selectAConversation") || "Selectează o conversație din listă pentru a citi și trimite mesaje."}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Chat Header */}
                            <div className="p-3 sm:p-3.5 border-b border-[#E2E8F0] dark:border-gray-700 bg-[#F8FAFC] dark:bg-gray-900/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 shrink-0">
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {/* Mobile Back Button to conversation list */}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setSelectedConvId(null)}
                                        className="md:hidden -ml-1 mr-0.5 p-0 h-8 w-8 rounded-xl text-gray-600 hover:bg-gray-200 shrink-0"
                                        title="Înapoi la lista de conversații"
                                    >
                                        <ArrowLeft className="w-5 h-5 text-gray-700" />
                                    </Button>
                                    <div className="w-10 h-10 rounded-2xl bg-[var(--role-accent)] text-white font-bold flex items-center justify-center shrink-0 shadow-sm text-sm role-transition">
                                        {(currentConversation.otherParty?.name?.[0] || (role === "ADMIN" ? currentConversation.otherParty?.email?.[0] : null) || (currentConversation.isUserOwner ? "C" : "G")).toUpperCase()}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h2 className="text-sm font-black text-[#111827] dark:text-gray-100 truncate">
                                                {currentConversation.otherParty?.name || (role === "ADMIN" ? currentConversation.otherParty?.email : null) || (currentConversation.isUserOwner ? (t("renter.roleBadge") || "Client") : (t("owner.roleBadge") || "Gazdă"))}
                                            </h2>
                                            <span className={`shrink-0 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                                currentConversation.isUserOwner
                                                    ? "bg-[#E0F2F3] text-[#0F5C66]"
                                                    : currentConversation.space?.isService
                                                    ? "bg-[#D1FAE5] text-[#1F6E58]"
                                                    : "bg-[#DBEAFE] text-[#1E3A8A]"
                                            }`}>
                                                {currentConversation.isUserOwner
                                                    ? (t("renter.roleBadge") || "Customer")
                                                    : currentConversation.space?.isService
                                                    ? (t("service.serviceOwner") || "Service Owner")
                                                    : (t("owner.roleBadge") || "Owner")}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500 min-w-0">
                                            <span className="truncate">{currentConversation.space.name}</span>
                                            <span className="shrink-0">•</span>
                                            <span className="shrink-0">
                                                {formatBookingDateForSpace(currentConversation.booking.startTime, currentConversation.space)} -{" "}
                                                {formatBookingDateForSpace(currentConversation.booking.endTime, currentConversation.space)}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pl-10 sm:pl-0 sm:shrink-0 sm:text-right flex sm:justify-end">
                                    {currentConversation.activeStatus?.isExpired ? (
                                        <span className="inline-flex items-center gap-1 max-w-full leading-tight text-[10px] font-extrabold text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                                            <Lock className="w-3 h-3 shrink-0" />
                                            {currentConversation.space?.isService
                                                ? (t("chat.serviceChatClosed24h") || "Închis (+24h după serviciu)")
                                                : "Închis (+48h după check-out)"}
                                        </span>
                                    ) : currentConversation.space?.isService ? (
                                        <span className="inline-flex items-center gap-1 max-w-full leading-tight text-[10px] font-extrabold text-[#1F6E58] bg-[#D1FAE5]/60 border border-[#6EE7B7] px-2.5 py-1 rounded-full">
                                            <CheckCircle2 className="w-3 h-3 shrink-0 text-[#1F6E58]" />
                                            {t("chat.serviceChatActive") || "Chat Activ (deschis până la 24h după serviciu)"}
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 max-w-full leading-tight text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-full">
                                            <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />
                                            Chat Activ (deschis până la 48h post check-out)
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Access code reminder banner inside chat - Only for spaces, NEVER for services */}
                            {!currentConversation.space?.isService && (currentConversation.space.accessCode || currentConversation.booking.accessCode) && (
                                <div className="bg-[var(--role-accent-tint)]/55 px-4 py-2 border-b border-[var(--role-accent-border)] flex items-center justify-between text-xs text-[#111827] shrink-0">
                                    <span className="flex items-center gap-1.5 font-bold">
                                        <KeyRound className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                                        Cod Acces Spațiu:
                                    </span>
                                    <span className="font-mono font-black text-[#111827] bg-white px-2 py-0.5 rounded border border-[var(--role-accent-border)]">
                                        {currentConversation.space.accessCode || currentConversation.booking.accessCode}
                                    </span>
                                </div>
                            )}

                            {/* Visual Role Alignment Guide: Strict Profile Layout */}
                            <div className="bg-[#F8FAFC] dark:bg-slate-900/60 border-b border-[#E2E8F0] dark:border-slate-800 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold shrink-0">
                                <div className={`flex items-center gap-1.5 ${currentConversation.space?.isService ? "text-[#1F6E58]" : "text-[#1E3A8A]"} dark:text-slate-200`}>
                                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${currentConversation.space?.isService ? "bg-[#1F6E58] ring-2 ring-[#6EE7B7]" : "bg-[#1E3A8A] ring-2 ring-[#93C5FD]"}`} />
                                    <span>⬅️ {currentConversation.space?.isService ? "Prestator Serviciu (Stânga)" : "Proprietar / Host (Stânga)"}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-[#0F5C66] dark:text-slate-200">
                                    <span>Client / Customer (Dreapta) ➡️</span>
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#0F5C66] ring-2 ring-[#99D1D6] shrink-0" />
                                </div>
                            </div>

                            {/* Messages Stream - Smoothly scrollable without clipping */}
                            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto min-h-0 p-4 space-y-3.5 overscroll-contain">
                                {(() => {
                                    const visOpts = {
                                        isOwner: Boolean(currentConversation.isUserOwner),
                                        isCustomer: currentConversation.customerId === currentUserId,
                                        isAdmin: role === "ADMIN",
                                        isService: Boolean(currentConversation.space?.isService),
                                    };
                                    const visibleMessages = messages.filter((msg) => isChatMessageVisibleToUser(msg, visOpts));
                                    if (visibleMessages.length === 0) {
                                        return (
                                            <div className="text-center py-12 text-gray-400 text-xs font-semibold">
                                                {currentConversation.space?.isService
                                                    ? (t("chat.serviceChatEmpty") || "Canal direct de comunicare liberă pentru servicii. Scrie un mesaj mai jos!")
                                                    : "Niciun mesaj schimbat încă. Scrie primul mesaj mai jos!"}
                                            </div>
                                        );
                                    }
                                    return visibleMessages.map((msg) => {
                                        // Automated system reminder (24h or 12h)
                                        if (msg.isAutomated && (msg.automatedType === "REMINDER_24H" || msg.automatedType === "REMINDER_12H")) {
                                            return (
                                                <div key={msg.id} className="my-2 p-3.5 rounded-2xl bg-[var(--role-accent-tint)]/60 border border-[var(--role-accent-border)] shadow-sm max-w-lg mx-auto">
                                                    <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase text-[var(--role-accent)] mb-1.5">
                                                        <Bot className="w-3.5 h-3.5 text-[var(--role-accent)]" />
                                                        <span>
                                                            {msg.automatedType === "REMINDER_24H" ? "Reamintire Automată 24h" : "Reamintire Automată Check-out (12h)"}
                                                        </span>
                                                        <span className="text-[9px] text-[var(--role-accent)]/80 font-semibold">• Trimis pe chat & email client</span>
                                                    </div>
                                                    <p className="text-xs text-[#111827] leading-relaxed font-medium">
                                                        {msg.content}
                                                    </p>
                                                    <div className="text-[9px] text-[#4B5563] mt-1 text-right">
                                                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // Owner notification message
                                        if (msg.isAutomated && msg.automatedType === "OWNER_NOTIFICATION") {
                                            return (
                                                <div key={msg.id} className="my-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-950 text-xs font-semibold max-w-md mx-auto flex items-start gap-2 shadow-sm">
                                                    <Bell className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                                    <div className="flex-1 min-w-0">
                                                        <p className="leading-snug">{msg.content}</p>
                                                        <div className="text-[9px] text-amber-600 mt-1 text-right">
                                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // Regular user messages: strictly aligned by profile role
                                        // Customer: ALWAYS ON THE RIGHT SIDE with Deep Petrol (#0F5C66) theme
                                        // Owner/Service Owner: ALWAYS ON THE LEFT SIDE with Executive Navy (#1E3A8A) or Sage Forest (#1F6E58)
                                        const isCustomerMsg =
                                            msg.senderRole === "CUSTOMER" ||
                                            msg.senderRole === "RENTER" ||
                                            msg.senderId === currentConversation.customerId ||
                                            (currentConversation.booking && msg.senderId === currentConversation.booking.renterId);

                                        const isOwnerMsg =
                                            !isCustomerMsg &&
                                            (msg.senderRole === "OWNER" ||
                                                msg.senderRole === "SERVICE_OWNER" ||
                                                msg.senderId === currentConversation.ownerId ||
                                                (currentConversation.space && msg.senderId === currentConversation.space.ownerId));

                                        const isMine = msg.senderId === currentUserId;

                                        // Customer Message Bubble (Always on RIGHT - Deep Petrol #0F5C66)
                                        if (isCustomerMsg) {
                                            const customerName = msg.sender?.name || (msg.senderId === currentConversation.customerId ? currentConversation.customer?.name : null) || (isMine ? "Tu" : "Client");
                                            return (
                                                <div key={msg.id} className="flex flex-col items-end my-2.5 w-full">
                                                    <div className="flex items-center justify-end gap-1.5 mb-1 px-1">
                                                        <span className="text-[9px] text-gray-400 font-medium">
                                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                        </span>
                                                        <span className="text-xs font-bold text-[#111827] dark:text-slate-100">
                                                            {customerName}
                                                        </span>
                                                        {isMine && (
                                                            <span className="text-[10px] font-extrabold text-[#0F5C66] bg-[#E0F2F3] px-1.5 py-0.2 rounded border border-[#99D1D6]">
                                                                (Tu)
                                                            </span>
                                                        )}
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#E0F2F3] text-[#0F5C66] border border-[#99D1D6] shadow-xs">
                                                            👤 {t("renter.roleBadge") || "CLIENT"}
                                                        </span>
                                                    </div>
                                                    <div className="max-w-[78%] px-4 py-2.5 rounded-2xl rounded-tr-xs text-xs sm:text-[13px] leading-relaxed font-medium shadow-md break-words bg-[#0F5C66] text-white border border-[#0B4750]">
                                                        {msg.content}
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // Owner / Service Owner Message Bubble (Always on LEFT)
                                        if (isOwnerMsg) {
                                            const isSvcOwner = currentConversation.space?.isService || msg.senderRole === "SERVICE_OWNER";
                                            const ownerLabel = isSvcOwner
                                                ? (t("service.serviceOwner") || "PRESTATOR SERVICIU")
                                                : (t("owner.roleBadge") || "PROPRIETAR");
                                            const ownerName = msg.sender?.name || (msg.senderId === currentConversation.ownerId ? currentConversation.owner?.name : null) || (isMine ? "Tu" : (isSvcOwner ? "Prestator" : "Proprietar"));
                                            return (
                                                <div key={msg.id} className="flex flex-col items-start my-2.5 w-full">
                                                    <div className="flex items-center justify-start gap-1.5 mb-1 px-1">
                                                        <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shadow-xs border ${
                                                            isSvcOwner
                                                                ? "bg-[#D1FAE5] text-[#1F6E58] border-[#6EE7B7]"
                                                                : "bg-[#DBEAFE] text-[#1E3A8A] border-[#93C5FD]"
                                                        }`}>
                                                            🏢 {ownerLabel}
                                                        </span>
                                                        <span className="text-xs font-bold text-[#111827] dark:text-gray-100">
                                                            {ownerName}
                                                        </span>
                                                        {isMine && (
                                                            <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded border ${
                                                                isSvcOwner
                                                                    ? "text-[#1F6E58] bg-[#D1FAE5]/60 border-[#6EE7B7]"
                                                                    : "text-[#1E3A8A] bg-[#DBEAFE]/60 border-[#93C5FD]"
                                                            }`}>
                                                                (Tu)
                                                            </span>
                                                        )}
                                                        <span className="text-[9px] text-gray-400 font-medium">
                                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                                        </span>
                                                    </div>
                                                    <div className={`max-w-[78%] px-4 py-2.5 rounded-2xl rounded-tl-xs text-xs sm:text-[13px] leading-relaxed font-medium shadow-md break-words bg-[#F8FAFC] dark:bg-slate-800 text-[#111827] dark:text-slate-100 border-2 ${
                                                        isSvcOwner ? "border-[#6EE7B7]" : "border-[#93C5FD]"
                                                    }`}>
                                                        {msg.content}
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // Automated payment & cancellation-window notice (shown cleanly as AUTO)
                                        if (msg.isAutomated && msg.automatedType === "PAYMENT_CONFIRMED") {
                                            return (
                                                <div key={msg.id} className="flex flex-col items-center my-3 w-full">
                                                    <div className="max-w-md px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold shadow-xs text-center">
                                                        <span className="font-bold uppercase text-[10px] bg-amber-200 px-1.5 py-0.2 rounded mr-1.5">
                                                            Auto
                                                        </span>
                                                        {msg.content}
                                                    </div>
                                                </div>
                                            );
                                        }

                                        // Fallback / Admin
                                        return (
                                            <div key={msg.id} className="flex flex-col items-center my-3 w-full">
                                                <div className="max-w-md px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold shadow-xs text-center">
                                                    <span className="font-bold uppercase text-[10px] bg-amber-200 px-1.5 py-0.2 rounded mr-1.5">
                                                        Admin
                                                    </span>
                                                    {msg.content}
                                                </div>
                                            </div>
                                        );
                                    });
                                })()}
                            </div>

                            {/* Chat Input, Locked Gate, or Expired notice */}
                            {currentConversation.isChatLocked ? (
                                <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-800 text-center text-xs text-amber-900 dark:text-amber-200 font-semibold flex items-center justify-center gap-2 shrink-0">
                                    <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                                    <span>
                                        {currentConversation.lockedReason || "Chatul se va deschide automat după ce rezervarea este confirmată și plata este efectuată."}
                                    </span>
                                </div>
                            ) : currentConversation.activeStatus?.isExpired ? (
                                <div className="p-3 bg-gray-100 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 text-center text-xs text-gray-500 font-semibold flex items-center justify-center gap-2 shrink-0">
                                    <Lock className="w-4 h-4 text-gray-400" />
                                    <span>
                                        {currentConversation.space?.isService
                                            ? (t("chat.serviceChatExpiredNotice") || "Acest chat a fost arhivat automat la 24 de ore după data serviciului. Nu mai pot fi trimise mesaje noi.")
                                            : (t("chat.chatExpiredNotice") || "Acest chat a fost arhivat automat la 48 de ore după finalizarea închirierii (check-out). Nu mai pot fi trimise mesaje noi.")}
                                    </span>
                                </div>
                            ) : (
                                <form onSubmit={handleSendMessage} className="p-3 border-t border-gray-200 dark:border-gray-700 flex items-center gap-2 bg-white dark:bg-gray-800 shrink-0">
                                    <Input
                                        value={newMessage}
                                        onChange={(e) => setNewMessage(e.target.value)}
                                        placeholder={
                                            currentConversation.space?.isService
                                                ? (t("chat.serviceInputPlaceholder") || "Scrie liber orice detaliu sau întrebare despre acest serviciu...")
                                                : (t("chat.inputPlaceholder") || "Scrie un mesaj către proprietar sau client...")
                                        }
                                        className="text-xs h-10 rounded-xl"
                                        disabled={sending}
                                    />
                                    <Button
                                        type="submit"
                                        disabled={!newMessage.trim() || sending}
                                        className="h-10 px-4 bg-[var(--role-accent)] hover:bg-[var(--role-accent-hover)] text-white font-bold rounded-xl shrink-0 role-transition"
                                    >
                                        <Send className="w-4 h-4 mr-1" />
                                        <span>{t("common.send") || "Trimite"}</span>
                                    </Button>
                                </form>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function MessagesPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-[var(--role-accent)] font-bold">Se încarcă chat-ul...</div>}>
            <MessagesContent />
        </Suspense>
    );
}
