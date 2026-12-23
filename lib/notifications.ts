import { prisma } from "@/lib/prisma";
import {
    MAGIC_LOGIN_TTL_MS,
    generateResetToken,
    hashToken,
    magicLoginIdentifier,
    sanitizeInternalRedirectPath,
} from "@/lib/auth-server-utils";
import { sendEmail } from "@/lib/email-service";
import { escapeHtml, sanitizeEmailUrl } from "@/lib/email-sanitize";
import { normalizeEmailLang, type SupportedEmailLang } from "@/lib/email-i18n";
import { buildNotificationCopy, getDefaultNotificationFooter } from "@/lib/notification-email-copy";
import { getSpaceTimeZoneIfEnabled } from "@/lib/booking-time";

export { escapeHtml };

export interface NotificationRecipient {
    id: string;
    email?: string | null;
    name?: string | null;
    role: string;
    preferredLanguage?: string | null;
}

async function resolveRecipientLang(recipient?: NotificationRecipient | null): Promise<SupportedEmailLang> {
    if (recipient?.preferredLanguage) {
        return normalizeEmailLang(recipient.preferredLanguage);
    }
    if (!recipient?.id) return "ro";
    try {
        const u = await prisma.user.findUnique({
            where: { id: recipient.id },
            select: { preferredLanguage: true },
        });
        return normalizeEmailLang(u?.preferredLanguage);
    } catch {
        return "ro";
    }
}

interface BookingSummary {
    id: string;
    startTime: Date | string;
    endTime: Date | string;
    isHourly?: boolean | null;
    totalPrice?: number | null;
    status: string;
    accessCode?: string | null;
    paymentId?: string | null;
}

interface SpaceSummary {
    id: string;
    name: string;
    isService?: boolean | null;
    city?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    createdAt?: Date | string | null;
}

export function getPublicBaseUrl(): string {
    return (
        process.env.NEXTAUTH_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "https://www.mygenieurope.com"
    )
        .trim()
        .replace(/\/$/, "");
}

async function resolveSpaceForNotification(space: SpaceSummary): Promise<SpaceSummary> {
    if (space.createdAt && space.city !== undefined) {
        return space;
    }
    if (!space.id) return space;
    try {
        const dbSpace = await prisma.space.findUnique({
            where: { id: space.id },
            select: {
                city: true,
                latitude: true,
                longitude: true,
                createdAt: true,
            },
        });
        if (!dbSpace) return space;
        return {
            ...space,
            city: space.city ?? dbSpace.city,
            latitude: space.latitude ?? dbSpace.latitude,
            longitude: space.longitude ?? dbSpace.longitude,
            createdAt: space.createdAt ?? dbSpace.createdAt,
        };
    } catch {
        return space;
    }
}

const FULL_DAY_LABEL: Record<SupportedEmailLang, string> = {
    ro: "toată ziua",
    en: "full day",
    hu: "egész nap",
    de: "ganztägig",
};

const INTL_LOCALE_BY_LANG: Record<SupportedEmailLang, string> = {
    ro: "ro-RO",
    en: "en-GB",
    hu: "hu-HU",
    de: "de-DE",
};

export function formatBookingInterval(
    startInput: Date | string,
    endInput: Date | string,
    isHourly: boolean = true,
    space?: SpaceSummary | null,
    lang: SupportedEmailLang = "ro"
): string {
    const start = startInput instanceof Date ? startInput : new Date(startInput);
    const end = endInput instanceof Date ? endInput : new Date(endInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return "";
    }

    const tz = getSpaceTimeZoneIfEnabled(space) || "UTC";
    const locale = INTL_LOCALE_BY_LANG[lang] || "ro-RO";

    const dateStr = start.toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: tz,
    });

    if (!isHourly) {
        const endDateStr = end.toLocaleDateString(locale, {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: tz,
        });
        const fullDayWord = FULL_DAY_LABEL[lang] || "toată ziua";
        return dateStr === endDateStr ? `${dateStr} (${fullDayWord})` : `${dateStr} – ${endDateStr}`;
    }

    const startTime = start.toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: tz,
    });
    const endTime = end.toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: tz,
    });

    const endDateStr = end.toLocaleDateString(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: tz,
    });

    if (dateStr === endDateStr) {
        return `${dateStr}, ${startTime} – ${endTime}`;
    }
    return `${dateStr} ${startTime} – ${endDateStr} ${endTime}`;
}

export function resolveBookingProfilePath({
    role,
    perspective,
    bookingId,
    status,
    isService,
    hasPayment,
}: {
    role: string;
    perspective: "OWNER" | "RENTER";
    bookingId: string;
    status: string;
    isService?: boolean | null;
    hasPayment?: boolean;
}): string {
    const encodedId = encodeURIComponent(bookingId);
    const serviceFlag = Boolean(isService);
    const paidFlag = Boolean(hasPayment);

    if (perspective === "OWNER") {
        const needsRequestsTab =
            status === "PENDING" ||
            status === "OWNER_PROPOSED" ||
            (!serviceFlag && status === "CONFIRMED" && !paidFlag);
        const tab = needsRequestsTab ? "REQUESTS" : "CONFIRMED";
        return `/owner/dashboard/bookings?tab=${tab}&bookingId=${encodedId}`;
    }

    if (role === "OWNER" || role === "SERVICE_OWNER") {
        return `/owner/dashboard/bookings?tab=MY_BOOKINGS&bookingId=${encodedId}`;
    }

    if (
        status === "PENDING" ||
        status === "OWNER_PROPOSED" ||
        (!serviceFlag && status === "CONFIRMED" && !paidFlag)
    ) {
        return `/dashboard?tab=ATTENTION&bookingId=${encodedId}`;
    }
    if (status === "CONFIRMED" || status === "COMPLETED") {
        return `/dashboard?tab=CONFIRMED&bookingId=${encodedId}`;
    }
    return `/dashboard?tab=HISTORY&bookingId=${encodedId}`;
}

export function resolveChatProfilePath(conversationId: string, bookingId: string): string {
    return `/messages?conversationId=${encodeURIComponent(conversationId)}&bookingId=${encodeURIComponent(bookingId)}`;
}

export async function buildProfileActionUrl(
    recipient: Pick<NotificationRecipient, "id" | "role">,
    targetPath: string
): Promise<string> {
    const baseUrl = getPublicBaseUrl();
    const safePath = sanitizeInternalRedirectPath(targetPath);

    if (!recipient?.id || recipient.role === "ADMIN") {
        return `${baseUrl}${safePath}`;
    }

    const rawToken = generateResetToken();
    const hashedToken = hashToken(rawToken);
    const identifier = magicLoginIdentifier(recipient.id, safePath);
    const expires = new Date(Date.now() + MAGIC_LOGIN_TTL_MS);

    await prisma.verificationToken.create({
        data: {
            identifier,
            token: hashedToken,
            expires,
        },
    });

    return `${baseUrl}/auth/magic?token=${encodeURIComponent(rawToken)}&next=${encodeURIComponent(safePath)}`;
}

export function renderNotificationEmail({
    preheader,
    badge,
    badgeColor,
    heading,
    intro,
    details,
    ctaLabel,
    ctaUrl,
    footerNote,
    lang = "ro",
}: {
    preheader: string;
    badge: string;
    badgeColor: string;
    heading: string;
    intro: string;
    details: Array<{ label: string; value: string }>;
    ctaLabel: string;
    ctaUrl: string;
    footerNote?: string;
    lang?: SupportedEmailLang;
}): { html: string; text: string } {
    const detailsHtml = details
        .filter((d) => d.value && d.value.trim().length > 0)
        .map(
            (d) => `
            <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; font-weight: 600; width: 40%; vertical-align: top;">${escapeHtml(d.label)}</td>
                <td style="padding: 8px 0; color: #0f172a; font-size: 14px; font-weight: 700; vertical-align: top;">${escapeHtml(d.value)}</td>
            </tr>`
        )
        .join("");

    const safeCtaUrl = escapeHtml(sanitizeEmailUrl(ctaUrl, getPublicBaseUrl()));
    const noteText = footerNote || getDefaultNotificationFooter(lang);

    const html = `
        <div style="background-color: #f8fafc; padding: 28px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
            <span style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${escapeHtml(preheader)}</span>
            <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-top: 4px solid ${badgeColor}; border-radius: 18px; overflow: hidden; box-shadow: 0 6px 24px rgba(15, 23, 42, 0.06);">
                <div style="padding: 28px 28px 20px;">
                    <div style="margin-bottom: 14px;">
                        <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; background: ${badgeColor}15; color: ${badgeColor}; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase;">
                            ${escapeHtml(badge)}
                        </span>
                    </div>
                    <h1 style="margin: 0 0 10px; font-size: 21px; line-height: 1.3; font-weight: 800; color: #0f172a;">
                        ${escapeHtml(heading)}
                    </h1>
                    <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #334155;">
                        ${escapeHtml(intro)}
                    </p>
                    ${
                        detailsHtml
                            ? `<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 16px; margin-bottom: 22px;">
                                <table style="width: 100%; border-collapse: collapse;">${detailsHtml}</table>
                               </div>`
                            : ""
                    }
                    <div style="margin: 24px 0 14px;">
                        <a href="${safeCtaUrl}" style="display: inline-block; background-color: ${badgeColor}; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 14px; padding: 13px 24px; border-radius: 12px;">
                            ${escapeHtml(ctaLabel)}
                        </a>
                    </div>
                    <p style="margin: 14px 0 0; font-size: 12px; line-height: 1.5; color: #64748b;">
                        ${escapeHtml(noteText)}
                    </p>
                </div>
                <div style="background: #f1f5f9; padding: 14px 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0;">
                    MyGenie • <a href="${escapeHtml(getPublicBaseUrl())}" style="color: #0F4C5C; text-decoration: none; font-weight: 600;">${escapeHtml(getPublicBaseUrl().replace(/^https?:\/\//, ""))}</a>
                </div>
            </div>
        </div>
    `;

    const detailsText = details
        .filter((d) => d.value && d.value.trim().length > 0)
        .map((d) => `${d.label}: ${d.value}`)
        .join("\n");

    const text = [heading, "", intro, "", detailsText, "", `${ctaLabel}: ${ctaUrl}`, "", noteText]
        .filter(Boolean)
        .join("\n");

    return { html, text };
}

export async function notifyReservationPending({
    bookings,
    space,
    owner,
    renter,
}: {
    bookings: BookingSummary[];
    space: SpaceSummary;
    owner?: NotificationRecipient | null;
    renter?: NotificationRecipient | null;
}): Promise<void> {
    if (!bookings || bookings.length === 0) return;
    const resolvedSpace = await resolveSpaceForNotification(space);
    const primaryBooking = bookings[0];
    const totalAmount = bookings.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
    const formatAllSlots = (lang: SupportedEmailLang) =>
        bookings
            .map((b) =>
                formatBookingInterval(b.startTime, b.endTime, b.isHourly !== false, resolvedSpace, lang)
            )
            .filter(Boolean)
            .join(" • ");
    const intervalSummary = formatAllSlots("ro");

    const itemType = space.isService ? "serviciu" : "spațiu";

    try {
        if (owner?.email) {
            const ownerPath = resolveBookingProfilePath({
                role: owner.role,
                perspective: "OWNER",
                bookingId: primaryBooking.id,
                status: "PENDING",
                isService: space.isService,
                hasPayment: false,
            });
            const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
            const ownerLang = await resolveRecipientLang(owner);
            const copy = buildNotificationCopy(ownerLang, "PENDING_OWNER", {
                spaceName: space.name,
                isService: space.isService,
                renterName: renter?.name || renter?.email || undefined,
                interval: formatAllSlots(ownerLang),
                total: `${Math.round(totalAmount)} RON`,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#D97706",
                ctaUrl: ownerUrl,
                lang: ownerLang,
            });

            await sendEmail({
                to: owner.email,
                subject: copy.subject,
                category: "BOOKING_PENDING",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PENDING -> OWNER ERROR]:", err);
    }

    try {
        if (renter?.email && renter.id !== owner?.id) {
            const renterPath = resolveBookingProfilePath({
                role: renter.role,
                perspective: "RENTER",
                bookingId: primaryBooking.id,
                status: "PENDING",
                isService: space.isService,
                hasPayment: false,
            });
            const renterUrl = await buildProfileActionUrl(renter, renterPath);
            const renterLang = await resolveRecipientLang(renter);
            const copy = buildNotificationCopy(renterLang, "PENDING_RENTER", {
                spaceName: space.name,
                isService: space.isService,
                interval: formatAllSlots(renterLang),
                total: `${Math.round(totalAmount)} RON`,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#0F4C5C",
                ctaUrl: renterUrl,
                lang: renterLang,
            });

            await sendEmail({
                to: renter.email,
                subject: copy.subject,
                category: "BOOKING_PENDING",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PENDING -> RENTER ERROR]:", err);
    }
}

export async function notifyReservationApproved({
    booking,
    space,
    owner,
    renter,
}: {
    booking: BookingSummary;
    space: SpaceSummary;
    owner?: NotificationRecipient | null;
    renter?: NotificationRecipient | null;
}): Promise<void> {
    const resolvedSpace = await resolveSpaceForNotification(space);
    const intervalSummary = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false,
        resolvedSpace
    );
    const hasPayment = Boolean(booking.paymentId);

    try {
        if (renter?.email) {
            const renterPath = resolveBookingProfilePath({
                role: renter.role,
                perspective: "RENTER",
                bookingId: booking.id,
                status: "CONFIRMED",
                isService: space.isService,
                hasPayment,
            });
            const renterUrl = await buildProfileActionUrl(renter, renterPath);
            const renterLang = await resolveRecipientLang(renter);
            const copy = buildNotificationCopy(renterLang, "APPROVED_RENTER", {
                spaceName: space.name,
                isService: space.isService,
                interval: intervalSummary,
                total: booking.totalPrice ? `${Math.round(booking.totalPrice)} RON` : "",
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#0F766E",
                ctaUrl: renterUrl,
                lang: renterLang,
            });

            await sendEmail({
                to: renter.email,
                subject: copy.subject,
                category: "BOOKING_APPROVED",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY APPROVED -> RENTER ERROR]:", err);
    }

    try {
        if (owner?.email && owner.id !== renter?.id) {
            const ownerPath = resolveBookingProfilePath({
                role: owner.role,
                perspective: "OWNER",
                bookingId: booking.id,
                status: "CONFIRMED",
                isService: space.isService,
                hasPayment,
            });
            const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
            const ownerLang = await resolveRecipientLang(owner);
            const copy = buildNotificationCopy(ownerLang, "APPROVED_OWNER", {
                spaceName: space.name,
                isService: space.isService,
                renterName: renter?.name || renter?.email || undefined,
                interval: intervalSummary,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#0F766E",
                ctaUrl: ownerUrl,
                lang: ownerLang,
            });

            await sendEmail({
                to: owner.email,
                subject: copy.subject,
                category: "BOOKING_APPROVED",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY APPROVED -> OWNER ERROR]:", err);
    }
}

export async function notifyAlternativeIntervalProposed({
    booking,
    space,
    owner,
    renter,
    proposedStartTime,
    proposedEndTime,
}: {
    booking: BookingSummary;
    space: SpaceSummary;
    owner?: NotificationRecipient | null;
    renter?: NotificationRecipient | null;
    proposedStartTime: Date | string;
    proposedEndTime: Date | string;
}): Promise<void> {
    const resolvedSpace = await resolveSpaceForNotification(space);
    const originalInterval = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false,
        resolvedSpace
    );
    const proposedInterval = formatBookingInterval(
        proposedStartTime,
        proposedEndTime,
        true,
        resolvedSpace
    );

    try {
        if (renter?.email) {
            const renterPath = resolveBookingProfilePath({
                role: renter.role,
                perspective: "RENTER",
                bookingId: booking.id,
                status: "OWNER_PROPOSED",
                isService: space.isService,
                hasPayment: false,
            });
            const renterUrl = await buildProfileActionUrl(renter, renterPath);
            const renterLang = await resolveRecipientLang(renter);
            const copy = buildNotificationCopy(renterLang, "PROPOSED_RENTER", {
                spaceName: space.name,
                isService: space.isService,
                originalInterval,
                proposedInterval,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#4F46E5",
                ctaUrl: renterUrl,
                lang: renterLang,
            });

            await sendEmail({
                to: renter.email,
                subject: copy.subject,
                category: "BOOKING_PROPOSED",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PROPOSED -> RENTER ERROR]:", err);
    }

    try {
        if (owner?.email && owner.id !== renter?.id) {
            const ownerPath = resolveBookingProfilePath({
                role: owner.role,
                perspective: "OWNER",
                bookingId: booking.id,
                status: "OWNER_PROPOSED",
                isService: space.isService,
                hasPayment: false,
            });
            const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
            const ownerLang = await resolveRecipientLang(owner);
            const copy = buildNotificationCopy(ownerLang, "PROPOSED_OWNER", {
                spaceName: space.name,
                isService: space.isService,
                renterName: renter?.name || renter?.email || undefined,
                proposedInterval,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#4F46E5",
                ctaUrl: ownerUrl,
                lang: ownerLang,
            });

            await sendEmail({
                to: owner.email,
                subject: copy.subject,
                category: "BOOKING_PROPOSED",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PROPOSED -> OWNER ERROR]:", err);
    }
}

export async function notifyReservationRejected({
    booking,
    space,
    renter,
}: {
    booking: BookingSummary;
    space: SpaceSummary;
    renter?: NotificationRecipient | null;
}): Promise<void> {
    try {
        if (!renter?.email) return;
        const renterPath = resolveBookingProfilePath({
            role: renter.role,
            perspective: "RENTER",
            bookingId: booking.id,
            status: "REJECTED",
            isService: space.isService,
            hasPayment: false,
        });
        const resolvedSpace = await resolveSpaceForNotification(space);
        const renterUrl = await buildProfileActionUrl(renter, renterPath);
        const intervalSummary = formatBookingInterval(
            booking.startTime,
            booking.endTime,
            booking.isHourly !== false,
            resolvedSpace
        );

        const renterLang = await resolveRecipientLang(renter);
        const copy = buildNotificationCopy(renterLang, "REJECTED_RENTER", {
            spaceName: space.name,
            isService: space.isService,
            interval: intervalSummary,
        });
        const { html, text } = renderNotificationEmail({
            ...copy,
            badgeColor: "#DC2626",
            ctaUrl: renterUrl,
            lang: renterLang,
        });

        await sendEmail({
            to: renter.email,
            subject: copy.subject,
            category: "BOOKING_REJECTED",
            html,
            text,
        });
    } catch (err) {
        console.error("[NOTIFY REJECTED -> RENTER ERROR]:", err);
    }
}

export async function notifyProposalResponded({
    booking,
    space,
    owner,
    renter,
    accepted,
}: {
    booking: BookingSummary;
    space: SpaceSummary;
    owner?: NotificationRecipient | null;
    renter?: NotificationRecipient | null;
    accepted: boolean;
}): Promise<void> {
    const resolvedSpace = await resolveSpaceForNotification(space);
    const intervalSummary = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false,
        resolvedSpace
    );

    if (accepted) {
        try {
            if (owner?.email) {
                const ownerPath = resolveBookingProfilePath({
                    role: owner.role,
                    perspective: "OWNER",
                    bookingId: booking.id,
                    status: "CONFIRMED",
                    isService: space.isService,
                    hasPayment: Boolean(booking.paymentId),
                });
                const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
                const ownerLang = await resolveRecipientLang(owner);
                const copy = buildNotificationCopy(ownerLang, "PROPOSAL_ACCEPTED_OWNER", {
                    spaceName: space.name,
                    isService: space.isService,
                    renterName: renter?.name || renter?.email || undefined,
                    interval: intervalSummary,
                });
                const { html, text } = renderNotificationEmail({
                    ...copy,
                    badgeColor: "#0F766E",
                    ctaUrl: ownerUrl,
                    lang: ownerLang,
                });

                await sendEmail({
                    to: owner.email,
                    subject: copy.subject,
                    category: "BOOKING_PROPOSED",
                    html,
                    text,
                });
            }
        } catch (err) {
            console.error("[NOTIFY PROPOSAL ACCEPTED -> OWNER ERROR]:", err);
        }

        try {
            if (renter?.email && renter.id !== owner?.id) {
                const renterPath = resolveBookingProfilePath({
                    role: renter.role,
                    perspective: "RENTER",
                    bookingId: booking.id,
                    status: "CONFIRMED",
                    isService: space.isService,
                    hasPayment: Boolean(booking.paymentId),
                });
                const renterUrl = await buildProfileActionUrl(renter, renterPath);
                const renterLang = await resolveRecipientLang(renter);
                const copy = buildNotificationCopy(renterLang, "PROPOSAL_ACCEPTED_RENTER", {
                    spaceName: space.name,
                    isService: space.isService,
                    interval: intervalSummary,
                });
                const { html, text } = renderNotificationEmail({
                    ...copy,
                    badgeColor: "#0F766E",
                    ctaUrl: renterUrl,
                    lang: renterLang,
                });

                await sendEmail({
                    to: renter.email,
                    subject: copy.subject,
                    category: "BOOKING_PROPOSED",
                    html,
                    text,
                });
            }
        } catch (err) {
            console.error("[NOTIFY PROPOSAL ACCEPTED -> RENTER ERROR]:", err);
        }
        return;
    }

    try {
        if (owner?.email) {
            const ownerPath = resolveBookingProfilePath({
                role: owner.role,
                perspective: "OWNER",
                bookingId: booking.id,
                status: "REJECTED",
                isService: space.isService,
                hasPayment: false,
            });
            const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
            const ownerLang = await resolveRecipientLang(owner);
            const copy = buildNotificationCopy(ownerLang, "PROPOSAL_REJECTED_OWNER", {
                spaceName: space.name,
                isService: space.isService,
                renterName: renter?.name || renter?.email || undefined,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#DC2626",
                ctaUrl: ownerUrl,
                lang: ownerLang,
            });

            await sendEmail({
                to: owner.email,
                subject: copy.subject,
                category: "BOOKING_PROPOSED",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PROPOSAL REJECTED -> OWNER ERROR]:", err);
    }
}

export async function notifyPaymentConfirmed({
    booking,
    space,
    owner,
    renter,
}: {
    booking: BookingSummary;
    space: SpaceSummary;
    owner?: NotificationRecipient | null;
    renter?: NotificationRecipient | null;
}): Promise<void> {
    const resolvedSpace = await resolveSpaceForNotification(space);
    const intervalSummary = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false,
        resolvedSpace
    );

    try {
        if (owner?.email) {
            const ownerPath = resolveBookingProfilePath({
                role: owner.role,
                perspective: "OWNER",
                bookingId: booking.id,
                status: "CONFIRMED",
                isService: space.isService,
                hasPayment: true,
            });
            const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
            const ownerLang = await resolveRecipientLang(owner);
            const copy = buildNotificationCopy(ownerLang, "PAYMENT_OWNER", {
                spaceName: space.name,
                isService: space.isService,
                renterName: renter?.name || renter?.email || undefined,
                interval: intervalSummary,
                total: booking.totalPrice ? `${Math.round(booking.totalPrice)} RON` : "",
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#059669",
                ctaUrl: ownerUrl,
                lang: ownerLang,
            });

            await sendEmail({
                to: owner.email,
                subject: copy.subject,
                category: "BOOKING_PAYMENT",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PAYMENT -> OWNER ERROR]:", err);
    }

    try {
        if (renter?.email && renter.id !== owner?.id) {
            const renterPath = resolveBookingProfilePath({
                role: renter.role,
                perspective: "RENTER",
                bookingId: booking.id,
                status: "CONFIRMED",
                isService: space.isService,
                hasPayment: true,
            });
            const renterUrl = await buildProfileActionUrl(renter, renterPath);
            const renterLang = await resolveRecipientLang(renter);
            const copy = buildNotificationCopy(renterLang, "PAYMENT_RENTER", {
                spaceName: space.name,
                isService: space.isService,
                interval: intervalSummary,
                accessCode:
                    booking.accessCode && booking.accessCode !== "OWNER_BLOCK"
                        ? booking.accessCode
                        : undefined,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#059669",
                ctaUrl: renterUrl,
                lang: renterLang,
            });

            await sendEmail({
                to: renter.email,
                subject: copy.subject,
                category: "BOOKING_PAYMENT",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY PAYMENT -> RENTER ERROR]:", err);
    }
}

export async function notifyChatMessageReceived({
    conversationId,
    bookingId,
    spaceName,
    senderName,
    recipient,
    contentPreview,
}: {
    conversationId: string;
    bookingId: string;
    spaceName: string;
    senderName: string;
    recipient?: NotificationRecipient | null;
    contentPreview: string;
}): Promise<void> {
    try {
        if (!recipient?.id || !recipient.email) return;

        const cleanPreview = String(contentPreview || "").trim();
        const truncated =
            cleanPreview.length > 240 ? `${cleanPreview.slice(0, 237)}...` : cleanPreview;

        const chatPath = resolveChatProfilePath(conversationId, bookingId);
        const chatUrl = await buildProfileActionUrl(recipient, chatPath);
        const recipientLang = await resolveRecipientLang(recipient);
        const copy = buildNotificationCopy(recipientLang, "CHAT_MESSAGE", {
            spaceName,
            senderName,
            preview: truncated,
        });

        const { html, text } = renderNotificationEmail({
            ...copy,
            badgeColor: "#0F4C5C",
            ctaUrl: chatUrl,
            lang: recipientLang,
        });

        await sendEmail({
            to: recipient.email,
            subject: copy.subject,
            category: "CHAT_MESSAGE",
            html,
            text,
        });
    } catch (err) {
        console.error("[NOTIFY CHAT -> RECIPIENT ERROR]:", err);
    }
}

export async function notifyInstantBookingConfirmed({
    bookings,
    space,
    owner,
    renter,
}: {
    bookings: BookingSummary[];
    space: SpaceSummary;
    owner?: NotificationRecipient | null;
    renter?: NotificationRecipient | null;
}): Promise<void> {
    if (!bookings.length) return;
    const resolvedSpace = await resolveSpaceForNotification(space);
    const primaryBooking = bookings[0];
    const totalAmount = bookings.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
    const formatAllSlots = (lang: SupportedEmailLang) =>
        bookings
            .map((b) =>
                formatBookingInterval(b.startTime, b.endTime, b.isHourly !== false, resolvedSpace, lang)
            )
            .filter(Boolean)
            .join(" • ");

    try {
        if (owner?.email) {
            const ownerPath = resolveBookingProfilePath({
                role: owner.role,
                perspective: "OWNER",
                bookingId: primaryBooking.id,
                status: "CONFIRMED",
                isService: space.isService,
                hasPayment: true,
            });
            const ownerUrl = await buildProfileActionUrl(owner, ownerPath);
            const ownerLang = await resolveRecipientLang(owner);
            const copy = buildNotificationCopy(ownerLang, "INSTANT_BOOKED_OWNER", {
                spaceName: space.name,
                isService: space.isService,
                renterName: renter?.name || renter?.email || undefined,
                interval: formatAllSlots(ownerLang),
                total: `${Math.round(totalAmount)} RON`,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#0F5C66",
                ctaUrl: ownerUrl,
                lang: ownerLang,
            });
            await sendEmail({
                to: owner.email,
                subject: copy.subject,
                category: "BOOKING_PAYMENT",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY INSTANT -> OWNER ERROR]:", err);
    }

    try {
        if (renter?.email && renter.id !== owner?.id) {
            const renterPath = resolveBookingProfilePath({
                role: renter.role,
                perspective: "RENTER",
                bookingId: primaryBooking.id,
                status: "CONFIRMED",
                isService: space.isService,
                hasPayment: true,
            });
            const renterUrl = await buildProfileActionUrl(renter, renterPath);
            const renterLang = await resolveRecipientLang(renter);
            const copy = buildNotificationCopy(renterLang, "INSTANT_BOOKED_RENTER", {
                spaceName: space.name,
                isService: space.isService,
                interval: formatAllSlots(renterLang),
                total: `${Math.round(totalAmount)} RON`,
                accessCode: primaryBooking.accessCode || undefined,
            });
            const { html, text } = renderNotificationEmail({
                ...copy,
                badgeColor: "#0F5C66",
                ctaUrl: renterUrl,
                lang: renterLang,
            });
            await sendEmail({
                to: renter.email,
                subject: copy.subject,
                category: "BOOKING_PAYMENT",
                html,
                text,
            });
        }
    } catch (err) {
        console.error("[NOTIFY INSTANT -> RENTER ERROR]:", err);
    }
}

export async function notifyOwnerCancelledBooking({
    booking,
    space,
    renter,
    reason,
}: {
    booking: BookingSummary;
    space: SpaceSummary;
    renter?: NotificationRecipient | null;
    reason: string;
}): Promise<void> {
    try {
        if (!renter?.email) return;
        const resolvedSpace = await resolveSpaceForNotification(space);
        const renterPath = resolveBookingProfilePath({
            role: renter.role,
            perspective: "RENTER",
            bookingId: booking.id,
            status: "CANCELLED",
            isService: space.isService,
            hasPayment: false,
        });
        const renterUrl = await buildProfileActionUrl(renter, renterPath);
        const renterLang = await resolveRecipientLang(renter);
        const intervalSummary = formatBookingInterval(
            booking.startTime,
            booking.endTime,
            booking.isHourly !== false,
            resolvedSpace,
            renterLang
        );
        const copy = buildNotificationCopy(renterLang, "OWNER_CANCELLED_RENTER", {
            spaceName: space.name,
            isService: space.isService,
            interval: intervalSummary,
            cancellationReason: reason,
        });
        const { html, text } = renderNotificationEmail({
            ...copy,
            badgeColor: "#DC2626",
            ctaUrl: renterUrl,
            lang: renterLang,
        });
        await sendEmail({
            to: renter.email,
            subject: copy.subject,
            category: "BOOKING_REJECTED",
            html,
            text,
        });
    } catch (err) {
        console.error("[NOTIFY OWNER CANCELLED -> RENTER ERROR]:", err);
    }
}
