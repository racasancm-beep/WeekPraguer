"use client";

import { Wallet } from "lucide-react";
import { useSession } from "next-auth/react";
import { useLanguage } from "@/lib/i18n/language-context";
import { getBookingBreakdown } from "@/lib/pricing";

interface BookingPriceBreakdownProps {
    booking: any;
    space?: any;
    /** Highlights the owner's price (owner view) */
    highlightOwnerNet?: boolean;
    compact?: boolean;
}

/**
 * Displays the price split for dashboards (Owners and Admin):
 * - Total (Owner price + 15% Platform fee)
 * - Owner Price (the amount the owner put for the space)
 * - Platform Fee (15% from the owner's price)
 */
export function BookingPriceBreakdown({
    booking,
    space,
    highlightOwnerNet = false,
    compact = false,
}: BookingPriceBreakdownProps) {
    const { t } = useLanguage();
    const { data: session } = useSession();
    const isAdmin = (session?.user as any)?.role === "ADMIN";
    if (!booking || booking.accessCode === "OWNER_BLOCK") return null;
    if (booking?.space?.isService || space?.isService) return null;

    const { total, platformFee, ownerPrice } = getBookingBreakdown(booking, space);
    const textSize = compact ? "text-[10px]" : "text-xs";

    if (!isAdmin) {
        if (highlightOwnerNet) {
            return (
                <div className={`inline-flex flex-wrap items-center gap-1.5 ${textSize}`}>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white border border-emerald-600 font-bold">
                        <Wallet className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
                        {t("owner.bookings.ownerPrice")}: {ownerPrice} RON
                    </span>
                </div>
            );
        }

        return (
            <div className={`inline-flex flex-wrap items-center gap-1.5 ${textSize}`}>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-900 text-white font-extrabold">
                    <Wallet className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
                    {t("owner.bookings.totalAmount")}: {total} RON
                </span>
            </div>
        );
    }

    return (
        <div className={`inline-flex flex-wrap items-center gap-1.5 ${textSize}`}>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-900 text-white font-extrabold">
                <Wallet className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} />
                {t("owner.bookings.totalAmount")}: {total} RON
            </span>
            <span
                className={`px-2.5 py-0.5 rounded-full font-bold border ${
                    highlightOwnerNet
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-emerald-50 text-emerald-900 border-emerald-300"
                }`}
            >
                {t("owner.bookings.ownerPrice")}: {ownerPrice} RON
            </span>
            {platformFee > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-bold">
                    {t("owner.bookings.platformFee")}: {platformFee} RON
                </span>
            )}
        </div>
    );
}
