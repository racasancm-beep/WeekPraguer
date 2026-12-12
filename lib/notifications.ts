import { prisma } from "@/lib/prisma";
import {
    MAGIC_LOGIN_TTL_MS,
    generateResetToken,
    hashToken,
    magicLoginIdentifier,
    sanitizeInternalRedirectPath,
} from "@/lib/auth-server-utils";
import { sendEmail } from "@/lib/email-service";

export interface NotificationRecipient {
    id: string;
    email?: string | null;
    name?: string | null;
    role: string;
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

export function escapeHtml(value: string): string {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function formatBookingInterval(
    startInput: Date | string,
    endInput: Date | string,
    isHourly: boolean = true
): string {
    const start = startInput instanceof Date ? startInput : new Date(startInput);
    const end = endInput instanceof Date ? endInput : new Date(endInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return "";
    }

    const dateStr = start.toLocaleDateString("ro-RO", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });

    if (!isHourly) {
        const endDateStr = end.toLocaleDateString("ro-RO", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
        });
        return dateStr === endDateStr ? `${dateStr} (toată ziua)` : `${dateStr} – ${endDateStr}`;
    }

    const startTime = start.toLocaleTimeString("ro-RO", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "UTC",
    });
    const endTime = end.toLocaleTimeString("ro-RO", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "UTC",
    });

    const endDateStr = end.toLocaleDateString("ro-RO", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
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

function renderNotificationEmail({
    preheader,
    badge,
    badgeColor,
    heading,
    intro,
    details,
    ctaLabel,
    ctaUrl,
    footerNote,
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

    const safeCtaUrl = escapeHtml(ctaUrl);
    const noteText =
        footerNote ||
        "Acest link securizat te duce direct în secțiunea relevantă a profilului tău MyGenie.";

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
    const primaryBooking = bookings[0];
    const totalAmount = bookings.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0);
    const intervalSummary =
        bookings.length === 1
            ? formatBookingInterval(
                  primaryBooking.startTime,
                  primaryBooking.endTime,
                  primaryBooking.isHourly !== false
              )
            : `${bookings.length} intervale (${formatBookingInterval(
                  primaryBooking.startTime,
                  primaryBooking.endTime,
                  primaryBooking.isHourly !== false
              )})`;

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
            const { html, text } = renderNotificationEmail({
                preheader: `Cerere nouă de rezervare pentru ${space.name} — necesită aprobarea ta.`,
                badge: "Acțiune Necesară Gazdă",
                badgeColor: "#D97706",
                heading: `Cerere nouă pentru ${space.name}`,
                intro: `${
                    renter?.name || renter?.email || "Un client"
                } a trimis o cerere de rezervare pentru acest ${itemType} și așteaptă răspunsul tău (Aprobă, Propune alt interval sau Respinge).`,
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Client", value: renter?.name || renter?.email || "Client MyGenie" },
                    { label: "Interval solicitat", value: intervalSummary },
                    { label: "Total estimat", value: `${Math.round(totalAmount)} RON` },
                ],
                ctaLabel: "Deschide cererea și răspunde direct",
                ctaUrl: ownerUrl,
                footerNote:
                    "Apasă butonul de mai sus pentru a merge direct la cererea din panoul tău, fără a introduce email și parolă.",
            });

            await sendEmail({
                to: owner.email,
                subject: `Acțiune necesară: Cerere de rezervare pentru ${space.name}`,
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
            const { html, text } = renderNotificationEmail({
                preheader: `Cererea ta pentru ${space.name} este în așteptarea confirmării gazdei.`,
                badge: "Rezervare în Așteptare",
                badgeColor: "#0F4C5C",
                heading: `Cererea ta pentru ${space.name} a fost trimisă`,
                intro:
                    "Solicitarea ta este în așteptarea confirmării gazdei. Vei primi un nou email imediat ce gazda aprobă rezervarea sau propune un alt interval.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Interval solicitat", value: intervalSummary },
                    { label: "Total estimat", value: `${Math.round(totalAmount)} RON` },
                    { label: "Status", value: "În așteptare (Pending)" },
                ],
                ctaLabel: "Vezi cererea în profilul tău",
                ctaUrl: renterUrl,
            });

            await sendEmail({
                to: renter.email,
                subject: `Rezervare în așteptare: ${space.name}`,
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
    const intervalSummary = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false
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
            const { html, text } = renderNotificationEmail({
                preheader: `Cererea ta pentru ${space.name} a fost aprobată!`,
                badge: "Rezervare Aprobată",
                badgeColor: "#0F766E",
                heading: `Rezervarea ta pentru ${space.name} a fost aprobată!`,
                intro: space.isService
                    ? "Gazda a aprobat cererea pentru serviciu. Poți deschide acum rezervarea și chat-ul direct cu prestatorul."
                    : "Gazda a confirmat disponibilitatea. Accesează profilul tău pentru a finaliza plata și a debloca accesul + chat-ul securizat.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Interval aprobat", value: intervalSummary },
                    {
                        label: "Total",
                        value: booking.totalPrice ? `${Math.round(booking.totalPrice)} RON` : "",
                    },
                ],
                ctaLabel: space.isService ? "Vezi rezervarea confirmată" : "Finalizează plata în profil",
                ctaUrl: renterUrl,
            });

            await sendEmail({
                to: renter.email,
                subject: `Cerere aprobată: ${space.name}`,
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
            const { html, text } = renderNotificationEmail({
                preheader: `Ai aprobat rezervarea pentru ${space.name}.`,
                badge: "Confirmare Gazdă",
                badgeColor: "#0F766E",
                heading: `Ai aprobat cererea pentru ${space.name}`,
                intro: space.isService
                    ? "Rezervarea serviciului este acum confirmată și activă."
                    : "Clientul a fost notificat să finalizeze plata pentru a confirma definitiv rezervarea.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Client", value: renter?.name || renter?.email || "Client MyGenie" },
                    { label: "Interval", value: intervalSummary },
                ],
                ctaLabel: "Deschide rezervarea în profil",
                ctaUrl: ownerUrl,
            });

            await sendEmail({
                to: owner.email,
                subject: `Rezervare aprobată: ${space.name}`,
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
    const originalInterval = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false
    );
    const proposedInterval = formatBookingInterval(
        proposedStartTime,
        proposedEndTime,
        true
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
            const { html, text } = renderNotificationEmail({
                preheader: `Gazda a propus un alt interval pentru ${space.name}.`,
                badge: "Interval Alternativ Propus",
                badgeColor: "#4F46E5",
                heading: `Propunere nouă de interval pentru ${space.name}`,
                intro:
                    "Gazda a propus un nou interval orar pentru rezervarea ta. Intră direct în profil pentru a accepta sau respinge propunerea.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Interval inițial", value: originalInterval },
                    { label: "Nou interval propus", value: proposedInterval },
                ],
                ctaLabel: "Vezi propunerea și răspunde",
                ctaUrl: renterUrl,
            });

            await sendEmail({
                to: renter.email,
                subject: `Propunere nouă de interval pentru ${space.name}`,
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
            const { html, text } = renderNotificationEmail({
                preheader: `Ai propus un nou interval pentru ${space.name}.`,
                badge: "Propunere Trimisă",
                badgeColor: "#4F46E5",
                heading: `Propunere de interval trimisă pentru ${space.name}`,
                intro:
                    "Clientul a primit notificarea cu noul interval propus și poate accepta sau refuza direct din profilul său.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Client", value: renter?.name || renter?.email || "Client MyGenie" },
                    { label: "Interval propus", value: proposedInterval },
                ],
                ctaLabel: "Vezi cererea în profil",
                ctaUrl: ownerUrl,
            });

            await sendEmail({
                to: owner.email,
                subject: `Propunere interval trimisă: ${space.name}`,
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
        const renterUrl = await buildProfileActionUrl(renter, renterPath);
        const intervalSummary = formatBookingInterval(
            booking.startTime,
            booking.endTime,
            booking.isHourly !== false
        );

        const { html, text } = renderNotificationEmail({
            preheader: `Actualizare cerere pentru ${space.name}.`,
            badge: "Cerere Neconfirmată",
            badgeColor: "#DC2626",
            heading: `Cererea pentru ${space.name} nu a putut fi confirmată`,
            intro:
                "Gazda nu a putut confirma rezervarea pentru intervalul solicitat. Poți vedea detaliile în profilul tău sau poți alege un alt interval.",
            details: [
                { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                { label: "Interval solicitat", value: intervalSummary },
            ],
            ctaLabel: "Vezi istoricul rezervărilor",
            ctaUrl: renterUrl,
        });

        await sendEmail({
            to: renter.email,
            subject: `Actualizare rezervare: ${space.name}`,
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
    const intervalSummary = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false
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
                const { html, text } = renderNotificationEmail({
                    preheader: `Clientul a acceptat intervalul propus pentru ${space.name}.`,
                    badge: "Propunere Acceptată",
                    badgeColor: "#0F766E",
                    heading: `Clientul a acceptat noul interval pentru ${space.name}`,
                    intro: space.isService
                        ? "Clientul a acceptat intervalul propus de tine, iar rezervarea este confirmată."
                        : "Clientul a acceptat intervalul propus de tine și poate finaliza acum plata rezervării.",
                    details: [
                        { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                        { label: "Client", value: renter?.name || renter?.email || "Client MyGenie" },
                        { label: "Interval confirmat", value: intervalSummary },
                    ],
                    ctaLabel: "Deschide rezervarea în profil",
                    ctaUrl: ownerUrl,
                });

                await sendEmail({
                    to: owner.email,
                    subject: `Propunere acceptată: ${space.name}`,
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
                const { html, text } = renderNotificationEmail({
                    preheader: `Interval confirmat pentru ${space.name}.`,
                    badge: "Rezervare Confirmată",
                    badgeColor: "#0F766E",
                    heading: `Interval acceptat pentru ${space.name}`,
                    intro: space.isService
                        ? "Noul interval a fost confirmat cu succes."
                        : "Noul interval este confirmat! Poți finaliza plata direct din profilul tău.",
                    details: [
                        { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                        { label: "Interval", value: intervalSummary },
                    ],
                    ctaLabel: "Mergi la rezervare",
                    ctaUrl: renterUrl,
                });

                await sendEmail({
                    to: renter.email,
                    subject: `Interval confirmat: ${space.name}`,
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
            const { html, text } = renderNotificationEmail({
                preheader: `Clientul a refuzat intervalul propus pentru ${space.name}.`,
                badge: "Propunere Refuzată",
                badgeColor: "#DC2626",
                heading: `Intervalul propus pentru ${space.name} a fost refuzat`,
                intro: "Clientul a refuzat propunerea de interval alternativ pentru această cerere.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Client", value: renter?.name || renter?.email || "Client MyGenie" },
                ],
                ctaLabel: "Vezi detalii în profil",
                ctaUrl: ownerUrl,
            });

            await sendEmail({
                to: owner.email,
                subject: `Propunere refuzată: ${space.name}`,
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
    const intervalSummary = formatBookingInterval(
        booking.startTime,
        booking.endTime,
        booking.isHourly !== false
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
            const { html, text } = renderNotificationEmail({
                preheader: `Plată confirmată pentru ${space.name}. Rezervarea este finalizată.`,
                badge: "Rezervare Plătită",
                badgeColor: "#059669",
                heading: `Plată confirmată pentru ${space.name}`,
                intro: "Clientul a finalizat plata, iar rezervarea este acum confirmată complet.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Client", value: renter?.name || renter?.email || "Client MyGenie" },
                    { label: "Interval", value: intervalSummary },
                    {
                        label: "Total",
                        value: booking.totalPrice ? `${Math.round(booking.totalPrice)} RON` : "",
                    },
                ],
                ctaLabel: "Vezi rezervarea confirmată",
                ctaUrl: ownerUrl,
            });

            await sendEmail({
                to: owner.email,
                subject: `Rezervare confirmată cu plată: ${space.name}`,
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
            const { html, text } = renderNotificationEmail({
                preheader: `Plata pentru ${space.name} a fost confirmată!`,
                badge: "Plată Confirmată",
                badgeColor: "#059669",
                heading: `Rezervarea ta pentru ${space.name} este completă!`,
                intro:
                    "Plata a fost confirmată. Chat-ul cu gazda este activ, iar detaliile de acces sunt disponibile în profilul tău.",
                details: [
                    { label: space.isService ? "Serviciu" : "Spațiu", value: space.name },
                    { label: "Interval", value: intervalSummary },
                    ...(booking.accessCode && booking.accessCode !== "OWNER_BLOCK"
                        ? [{ label: "Cod acces rezervare", value: booking.accessCode }]
                        : []),
                ],
                ctaLabel: "Deschide rezervarea în profil",
                ctaUrl: renterUrl,
            });

            await sendEmail({
                to: renter.email,
                subject: `Plată confirmată: ${space.name}`,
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

        const { html, text } = renderNotificationEmail({
            preheader: `Mesaj nou de la ${senderName} despre ${spaceName}.`,
            badge: "Mesaj Nou în Chat",
            badgeColor: "#0F4C5C",
            heading: `Ai primit un mesaj nou pentru ${spaceName}`,
            intro: `${senderName} ți-a trimis un mesaj în conversația de pe MyGenie:`,
            details: [
                { label: "Expeditor", value: senderName },
                { label: "Rezervare", value: spaceName },
                { label: "Mesaj", value: truncated },
            ],
            ctaLabel: "Deschide conversația și răspunde",
            ctaUrl: chatUrl,
        });

        await sendEmail({
            to: recipient.email,
            subject: `Mesaj nou de la ${senderName} (${spaceName})`,
            category: "CHAT_MESSAGE",
            html,
            text,
        });
    } catch (err) {
        console.error("[NOTIFY CHAT -> RECIPIENT ERROR]:", err);
    }
}
