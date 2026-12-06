export const CUSTOMER_ONLY_AUTOMATED_TYPES = new Set([
    "BOOKING_APPROVED",
    "BOOKING_REJECTED",
    "PROPOSAL_SENT",
]);

export const OWNER_ONLY_AUTOMATED_TYPES = new Set(["OWNER_NOTIFICATION"]);

export interface ChatVisibilityOptions {
    isOwner: boolean;
    isCustomer: boolean;
    isAdmin: boolean;
    isService: boolean;
}

/**
 * Determine whether a chat message should be visible to the current viewer.
 * - Service conversations never display automated messages.
 * - Real human messages (!isAutomated) are always visible to participants.
 * - Customer-only status/reminder prompts (BOOKING_APPROVED, BOOKING_REJECTED, PROPOSAL_SENT)
 *   are hidden from owners; owners only see PAYMENT_CONFIRMED and OWNER_NOTIFICATION alerts.
 */
export function isChatMessageVisibleToUser(
    msg: { isAutomated?: boolean; automatedType?: string | null },
    opts: ChatVisibilityOptions
): boolean {
    if (opts.isService && msg.isAutomated) {
        return false;
    }
    if (!msg.isAutomated) {
        return true;
    }
    if (opts.isAdmin) {
        return true;
    }
    if (opts.isOwner) {
        if (msg.automatedType && CUSTOMER_ONLY_AUTOMATED_TYPES.has(msg.automatedType)) {
            return false;
        }
        return true;
    }
    if (opts.isCustomer) {
        if (msg.automatedType && OWNER_ONLY_AUTOMATED_TYPES.has(msg.automatedType)) {
            return false;
        }
        return true;
    }
    return true;
}
