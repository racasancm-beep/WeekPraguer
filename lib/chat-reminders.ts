import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email-service";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";
import {
    escapeHtml,
    escapeHtmlWithBreaks,
    sanitizeEmailSubject,
} from "@/lib/email-sanitize";
import { normalizeEmailLang, type SupportedEmailLang } from "@/lib/email-i18n";

const REMINDER_24H_COPY: Record<SupportedEmailLang, { heading: string; codeLabel: string; locationLabel: string; team: string; subject: (s: string) => string }> = {
    ro: { heading: "Reamintire Închiriere Spațiu (24h)", codeLabel: "Cod de Acces Spațiu:", locationLabel: "Locație:", team: "Echipa MyGenie", subject: (s) => `Reamintire 24h: Rezervarea ta pentru ${s} începe mâine!` },
    en: { heading: "Space Rental Reminder (24h)", codeLabel: "Space Access Code:", locationLabel: "Location:", team: "MyGenie Team", subject: (s) => `24h Reminder: Your booking for ${s} starts tomorrow!` },
    hu: { heading: "Helyszínfoglalás emlékeztető (24ó)", codeLabel: "Belépési kód:", locationLabel: "Helyszín:", team: "MyGenie Csapat", subject: (s) => `24 órás emlékeztető: A(z) ${s} foglalásod holnap kezdődik!` },
    de: { heading: "Raumbuchung-Erinnerung (24 Std.)", codeLabel: "Zugangscode:", locationLabel: "Standort:", team: "MyGenie-Team", subject: (s) => `24h-Erinnerung: Deine Buchung für ${s} beginnt morgen!` },
};

const REMINDER_12H_COPY: Record<SupportedEmailLang, { heading: string; checkoutLabel: string; locationLabel: string; team: string; subject: (s: string) => string }> = {
    ro: { heading: "Reamintire Check-out (12h)", checkoutLabel: "Check-out:", locationLabel: "Locație:", team: "Echipa MyGenie", subject: (s) => `Reamintire 12h: Check-out în curând pentru ${s}` },
    en: { heading: "Check-out Reminder (12h)", checkoutLabel: "Check-out:", locationLabel: "Location:", team: "MyGenie Team", subject: (s) => `12h Reminder: Upcoming check-out for ${s}` },
    hu: { heading: "Kijelentkezés emlékeztető (12ó)", checkoutLabel: "Kijelentkezés:", locationLabel: "Helyszín:", team: "MyGenie Csapat", subject: (s) => `12 órás emlékeztető: Közelgő kijelentkezés (${s})` },
    de: { heading: "Check-out-Erinnerung (12 Std.)", checkoutLabel: "Check-out:", locationLabel: "Standort:", team: "MyGenie-Team", subject: (s) => `12h-Erinnerung: Bevorstehender Check-out für ${s}` },
};

export function renderReminder24hHtml(params: {
    messageText: string;
    accessCode: string;
    address: string;
    city: string;
    lang?: SupportedEmailLang;
}): string {
    const c = REMINDER_24H_COPY[params.lang || "ro"];
    return `
                        <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
                            <h2 style="color: #008080;">${escapeHtml(c.heading)}</h2>
                            <p style="font-size: 15px; line-height: 1.6;">${escapeHtmlWithBreaks(params.messageText)}</p>
                            <div style="margin-top: 20px; padding: 15px; background: #f0fdfa; border-radius: 8px; border: 1px solid #ccfbf1;">
                                <strong style="color: #0f766e;">${escapeHtml(c.codeLabel)}</strong> <span style="font-family: monospace; font-size: 16px; font-weight: bold;">${escapeHtml(params.accessCode)}</span><br/>
                                <strong style="color: #0f766e;">${escapeHtml(c.locationLabel)}</strong> ${escapeHtml(params.address)}, ${escapeHtml(params.city)}
                            </div>
                            <p style="margin-top: 20px; font-size: 12px; color: #64748b;">${escapeHtml(c.team)} • <a href="https://www.mygenieurope.com">www.mygenieurope.com</a></p>
                        </div>
                    `;
}

export function renderReminder12hHtml(params: {
    messageText: string;
    endDateStr: string;
    endTimeStr: string;
    address: string;
    city: string;
    lang?: SupportedEmailLang;
}): string {
    const c = REMINDER_12H_COPY[params.lang || "ro"];
    return `
                        <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
                            <h2 style="color: #008080;">${escapeHtml(c.heading)}</h2>
                            <p style="font-size: 15px; line-height: 1.6;">${escapeHtmlWithBreaks(params.messageText)}</p>
                            <div style="margin-top: 20px; padding: 15px; background: #f0fdfa; border-radius: 8px; border: 1px solid #ccfbf1;">
                                <strong style="color: #0f766e;">${escapeHtml(c.checkoutLabel)}</strong> ${escapeHtml(params.endDateStr)}, ${escapeHtml(params.endTimeStr)}<br/>
                                <strong style="color: #0f766e;">${escapeHtml(c.locationLabel)}</strong> ${escapeHtml(params.address)}, ${escapeHtml(params.city)}
                            </div>
                            <p style="margin-top: 20px; font-size: 12px; color: #64748b;">${escapeHtml(c.team)} • <a href="https://www.mygenieurope.com">www.mygenieurope.com</a></p>
                        </div>
                    `;
}

interface ReminderCheckResult {
    processedBookings: number;
    reminders24hSent: number;
    reminders12hSent: number;
}

function renderTemplate(template: string, vars: Record<string, string>): string {
    let result = template;
    for (const [key, val] of Object.entries(vars)) {
        result = result.split(`{${key}}`).join(val);
    }
    return result;
}

export function isChatActive(endTime: Date | string, isService = false): { isActive: boolean; expiresAt: Date; isExpired: boolean } {
    const end = new Date(endTime);
    const postHours = isService ? 24 : 48;

    if (isNaN(end.getTime())) {
        return {
            isActive: true,
            expiresAt: new Date(Date.now() + postHours * 60 * 60 * 1000),
            isExpired: false,
        };
    }
    // Active until 24 hours post-service date for services, 48 hours after checkout for spaces
    const expiresAt = new Date(end.getTime() + postHours * 60 * 60 * 1000);
    const isExpired = Date.now() > expiresAt.getTime();
    return {
        isActive: !isExpired,
        expiresAt,
        isExpired,
    };
}

export async function checkAndSendBookingReminders(targetBookingId?: string): Promise<ReminderCheckResult> {
    const now = new Date();
    const result: ReminderCheckResult = {
        processedBookings: 0,
        reminders24hSent: 0,
        reminders12hSent: 0,
    };

    try {
        const bookings = await prisma.booking.findMany({
            where: {
                status: { in: ["CONFIRMED", "COMPLETED"] },
                OR: [
                    { accessCode: null },
                    { accessCode: { not: "OWNER_BLOCK" } },
                ],
                // Automated messages are strictly for space rentals, NEVER for services
                space: {
                    isService: false,
                },
                ...(targetBookingId ? { id: targetBookingId } : {}),
            },
            include: {
                space: {
                    select: {
                        id: true,
                        name: true,
                        address: true,
                        city: true,
                        accessCode: true,
                        isService: true,
                        reminder24hTemplate: true,
                        reminder12hTemplate: true,
                        ownerId: true,
                        owner: { select: { id: true, name: true, email: true } },
                    },
                },
                renter: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        preferredLanguage: true,
                    },
                },
                transaction: { select: { paymentStatus: true } },
                conversation: true,
            },
        });

        for (const booking of bookings) {
            // Strictly guard against services
            if (booking.space.isService) continue;

            // Strictly guard against unpaid spaces: reminders only send once booking is paid
            if (!isBookingChatEligible(booking).eligible) continue;

            result.processedBookings++;
            const start = new Date(booking.startTime);
            const diffHours = (start.getTime() - now.getTime()) / (1000 * 60 * 60);
            const end = new Date(booking.endTime);
            const diffHoursToEnd = (end.getTime() - now.getTime()) / (1000 * 60 * 60);

            // Ensure conversation exists
            let conversation = booking.conversation;
            if (!conversation) {
                conversation = await prisma.conversation.upsert({
                    where: { bookingId: booking.id },
                    create: {
                        bookingId: booking.id,
                        spaceId: booking.spaceId,
                        ownerId: booking.space.ownerId,
                        customerId: booking.renterId,
                        status: "ACTIVE",
                    },
                    update: {},
                });
            }

            const customerName = booking.renter.name || booking.renter.email.split("@")[0];
            const spaceName = booking.space.name;
            const effectiveCode = booking.space.accessCode || booking.accessCode || "Va fi comunicat de proprietar";
            const dateStr = start.toLocaleDateString("ro-RO");
            const timeStr = start.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
            const endDateStr = end.toLocaleDateString("ro-RO");
            const endTimeStr = end.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });

            const templateVars: Record<string, string> = {
                nume_client: customerName,
                nume_spatiu: spaceName,
                data_inceput: dateStr,
                ora_inceput: timeStr,
                data_sfarsit: endDateStr,
                ora_sfarsit: endTimeStr,
                adresa_spatiu: `${booking.space.address}, ${booking.space.city}`,
                cod_acces: effectiveCode,
            };

            // 1. Check 24h reminder (between 0 and 24 hours before start)
            if (diffHours <= 24 && diffHours > 0 && !booking.reminder24hSentAt) {
                const default24h =
                    "Bună ziua, {nume_client}! Vă reamintim că rezervarea dumneavoastră pentru spațiul \"{nume_spatiu}\" începe în 24 de ore (pe data de {data_inceput} la ora {ora_inceput}). Adresa spațiului: {adresa_spatiu}. Cod acces: {cod_acces}. Vă dorim o ședință excelentă!";
                const rawTemplate = booking.space.reminder24hTemplate?.trim() || default24h;
                const messageText = renderTemplate(rawTemplate, templateVars);

                // Add automated message to customer in chat
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "REMINDER_24H",
                        content: messageText,
                        readByCustomer: false,
                        readByOwner: true,
                    },
                });

                // Add notification to Owner in chat only
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "OWNER_NOTIFICATION",
                        content: `🔔 [Notificare Proprietar]: Mesajul automat de 24h înainte de închiriere a fost trimis către clientul ${customerName}.`,
                        readByCustomer: true,
                        readByOwner: true,
                    },
                });

                // Send email to customer
                const renterLang24 = normalizeEmailLang(booking.renter.preferredLanguage);
                await sendEmail({
                    to: booking.renter.email,
                    subject: sanitizeEmailSubject(REMINDER_24H_COPY[renterLang24].subject(spaceName)),
                    html: renderReminder24hHtml({
                        messageText,
                        accessCode: effectiveCode,
                        address: booking.space.address,
                        city: booking.space.city,
                        lang: renterLang24,
                    }),
                    text: messageText,
                });

                // Mark 24h reminder sent
                await prisma.booking.update({
                    where: { id: booking.id },
                    data: { reminder24hSentAt: now },
                });

                result.reminders24hSent++;
            }

            // 2. Check 12h pre-check-out reminder (between 0 and 12 hours before booking endTime)
            if (diffHoursToEnd <= 12 && diffHoursToEnd > 0 && !booking.reminder12hSentAt) {
                const default12h =
                    "Bună ziua, {nume_client}! Vă reamintim că în 12 ore de la primirea acestui mesaj trebuie să eliberați spațiul \"{nume_spatiu}\" conform rezervării efectuate (check-out: {data_sfarsit}, ora {ora_sfarsit}). Vă mulțumim!";
                const rawTemplate = booking.space.reminder12hTemplate?.trim() || default12h;
                const messageText = renderTemplate(rawTemplate, templateVars);

                // Add automated message to customer in chat
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "REMINDER_12H",
                        content: messageText,
                        readByCustomer: false,
                        readByOwner: true,
                    },
                });

                // Add notification to Owner in chat only
                await prisma.chatMessage.create({
                    data: {
                        conversationId: conversation.id,
                        senderRole: "SYSTEM",
                        isAutomated: true,
                        automatedType: "OWNER_NOTIFICATION",
                        content: `🔔 [Notificare Proprietar]: Mesajul automat de 12h înainte de check-out a fost trimis către clientul ${customerName}.`,
                        readByCustomer: true,
                        readByOwner: true,
                    },
                });

                // Send email to customer
                const renterLang12 = normalizeEmailLang(booking.renter.preferredLanguage);
                await sendEmail({
                    to: booking.renter.email,
                    subject: sanitizeEmailSubject(REMINDER_12H_COPY[renterLang12].subject(spaceName)),
                    html: renderReminder12hHtml({
                        messageText,
                        endDateStr,
                        endTimeStr,
                        address: booking.space.address,
                        city: booking.space.city,
                        lang: renterLang12,
                    }),
                    text: messageText,
                });

                // Mark 12h reminder sent
                await prisma.booking.update({
                    where: { id: booking.id },
                    data: { reminder12hSentAt: now },
                });

                result.reminders12hSent++;
            }
        }
    } catch (err) {
        console.error("[REMINDER CRON ERROR]:", err);
    }

    return result;
}
