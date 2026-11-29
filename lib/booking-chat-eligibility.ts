/**
 * Evaluates whether chat communication between profiles is unlocked for a booking.
 *
 * Rules:
 * - SPACES: Chat opens ONLY AFTER reservation is CONFIRMED (or COMPLETED) AND PAYMENT IS DONE.
 * - SERVICES: Chat opens AFTER CONFIRMATION, but is NOT linked to payment (paid off-platform).
 * - PENDING or UNPAID SPACES: Chat remains locked with a descriptive explanation.
 */
export function isBookingChatEligible(booking: {
    status?: string | null;
    paymentId?: string | null;
    space?: { isService?: boolean | null } | null;
    transaction?: { paymentStatus?: string | null } | null;
}): { eligible: boolean; reason?: string } {
    if (!booking) {
        return { eligible: false, reason: "Rezervarea nu a fost găsită." };
    }

    const isService = Boolean(booking.space?.isService);
    const isConfirmed = booking.status === "CONFIRMED" || booking.status === "COMPLETED";

    if (!isConfirmed) {
        return {
            eligible: false,
            reason: isService
                ? "Chatul se va deschide după ce cererea de serviciu este aprobată de prestator."
                : "Chatul se va deschide după ce cererea de spațiu este aprobată de proprietar și plata este efectuată.",
        };
    }

    // For services: chat is unlocked immediately upon confirmation (payment is off-platform, not linked)
    if (isService) {
        return { eligible: true };
    }

    // For spaces: must have proof of payment or completed transaction
    const isPaid =
        Boolean(booking.paymentId && String(booking.paymentId).trim().length > 0) ||
        booking.transaction?.paymentStatus === "COMPLETED";

    if (!isPaid) {
        return {
            eligible: false,
            reason: "Chatul se va deschide automat după ce plata pentru spațiu este finalizată.",
        };
    }

    return { eligible: true };
}
