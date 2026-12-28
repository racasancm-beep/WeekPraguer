import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email-service";
import { isBookingChatEligible } from "@/lib/booking-chat-eligibility";
import {
    escapeHtml,
    escapeHtmlWithBreaks,
    sanitizeEmailSubject,
} from "@/lib/email-sanitize";
import { normalizeEmailLang, type SupportedEmailLang } from "@/lib/email-i18n";
import { resolveSpaceTimeZone } from "@/lib/booking-time";

export const MIN_HOURS_FOR_CHECKOUT_EMAIL = 24;

const LOCALE_BY_LANG: Record<SupportedEmailLang, string> = {
    ro: "ro-RO",
    en: "en-GB",
    hu: "hu-HU",
    de: "de-DE",
};

const ACCESS_CODE_PENDING_BY_LANG: Record<SupportedEmailLang, string> = {
    ro: "Va fi comunicat de proprietar",
    en: "Will be shared by the host",
    hu: "A házigazda hamarosan megosztja",
    de: "Wird vom Gastgeber mitgeteilt",
};

const DEFAULT_24H_TEMPLATE_BY_LANG: Record<SupportedEmailLang, string> = {
    ro: 'Bună ziua, {nume_client}! Vă reamintim că rezervarea dumneavoastră pentru spațiul "{nume_spatiu}" începe în 24 de ore (pe data de {data_inceput} la ora {ora_inceput}). Adresa spațiului: {adresa_spatiu}. Cod acces: {cod_acces}. Vă dorim o ședință excelentă!',
    en: 'Hello {nume_client}! This is a reminder that your booking for "{nume_spatiu}" starts within 24 hours (on {data_inceput} at {ora_inceput}). Space address: {adresa_spatiu}. Access code: {cod_acces}. We wish you a great session!',
    hu: 'Üdvözöljük, {nume_client}! Emlékeztetjük, hogy a(z) "{nume_spatiu}" helyszínre szóló foglalása 24 órán belül kezdődik ({data_inceput}, {ora_inceput}). Cím: {adresa_spatiu}. Belépési kód: {cod_acces}. Kellemes időtöltést kívánunk!',
    de: 'Hallo {nume_client}! Dies ist eine Erinnerung, dass Ihre Buchung für „{nume_spatiu}“ innerhalb von 24 Stunden beginnt (am {data_inceput} um {ora_inceput}). Adresse: {adresa_spatiu}. Zugangscode: {cod_acces}. Wir wünschen eine erfolgreiche Zeit!',
};

const DEFAULT_12H_TEMPLATE_BY_LANG: Record<SupportedEmailLang, string> = {
    ro: 'Bună ziua, {nume_client}! Vă reamintim că în 12 ore trebuie să eliberați spațiul "{nume_spatiu}" conform rezervării efectuate (check-out: {data_sfarsit}, ora {ora_sfarsit}). Vă mulțumim!',
    en: 'Hello {nume_client}! This is a reminder that check-out for "{nume_spatiu}" is coming up within 12 hours (check-out: {data_sfarsit} at {ora_sfarsit}). Thank you!',
    hu: 'Üdvözöljük, {nume_client}! Emlékeztetjük, hogy 12 órán belül el kell hagynia a(z) "{nume_spatiu}" helyszínt a foglalás szerint (kijelentkezés: {data_sfarsit}, {ora_sfarsit}). Köszönjük!',
    de: 'Hallo {nume_client}! Dies ist eine Erinnerung, dass der Check-out für „{nume_spatiu}“ in 12 Stunden ansteht (Check-out: {data_sfarsit} um {ora_sfarsit}). Vielen Dank!',
};

const REMINDER_24H_COPY: Record<
    SupportedEmailLang,
    { heading: string; codeLabel: string; locationLabel: string; team: string; subject: (s: string) => string }
> = {
    ro: {
        heading: "Reamintire Închiriere Spațiu (24h)",
        codeLabel: "Cod de Acces Spațiu:",
        locationLabel: "Locație:",
        team: "Echipa MyGenie",
        subject: (s) => `Reamintire 24h: Rezervarea ta pentru ${s} începe mâine!`,
    },
    en: {
        heading: "Space Rental Reminder (24h)",
        codeLabel: "Space Access Code:",
        locationLabel: "Location:",
        team: "MyGenie Team",
        subject: (s) => `24h Reminder: Your booking for ${s} starts tomorrow!`,
    },
    hu: {
        heading: "Helyszínfoglalás emlékeztető (24ó)",
        codeLabel: "Belépési kód:",
        locationLabel: "Helyszín:",
        team: "MyGenie Csapat",
        subject: (s) => `24 órás emlékeztető: A(z) ${s} foglalásod holnap kezdődik!`,
    },
    de: {
        heading: "Raumbuchung-Erinnerung (24 Std.)",
        codeLabel: "Zugangscode:",
        locationLabel: "Standort:",
        team: "MyGenie-Team",
        subject: (s) => `24h-Erinnerung: Deine Buchung für ${s} beginnt morgen!`,
    },
};

const REMINDER_12H_COPY: Record<
    SupportedEmailLang,
    { heading: string; checkoutLabel: string; locationLabel: string; team: string; subject: (s: string) => string }
> = {
    ro: {
        heading: "Reamintire Check-out (12h)",
        checkoutLabel: "Check-out:",
        locationLabel: "Locație:",
        team: "Echipa MyGenie",
        subject: (s) => `Reamintire 12h: Check-out în curând pentru ${s}`,
    },
    en: {
        heading: "Check-out Reminder (12h)",
        checkoutLabel: "Check-out:",
        locationLabel: "Location:",
        team: "MyGenie Team",
        subject: (s) => `12h Reminder: Upcoming check-out for ${s}`,
    },
    hu: {
        heading: "Kijelentkezés emlékeztető (12ó)",
        checkoutLabel: "Kijelentkezés:",
        locationLabel: "Helyszín:",
        team: "MyGenie Csapat",
        subject: (s) => `12 órás emlékeztető: Közelgő kijelentkezés (${s})`,
    },
    de: {
        heading: "Check-out-Erinnerung (12 Std.)",
        checkoutLabel: "Check-out:",
        locationLabel: "Standort:",
        team: "MyGenie-Team",
        subject: (s) => `12h-Erinnerung: Bevorstehender Check-out für ${s}`,
    },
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

function formatZonedDate(date: Date, lang: SupportedEmailLang, timeZone: string): string {
    return new Intl.DateTimeFormat(LOCALE_BY_LANG[lang], {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(date);
}

function formatZonedTime(date: Date, lang: SupportedEmailLang, timeZone: string): string {
    return new Intl.DateTimeFormat(LOCALE_BY_LANG[lang], {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(date);
}

/**
 * Formats an instant into wall-clock milliseconds strictly in the booking city's IANA timezone
 * (zero UTC references in reminder window comparisons).
 */
function toCityWallClockMs(date: Date, timeZone: string): number {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
    const yr = get("year");
    const mo = get("month") - 1;
    const dy = get("day");
    const hr = get("hour") === 24 ? 0 : get("hour");
    const mn = get("minute");
    const sc = get("second");
    // Pure local wall-clock calendar epoch in the city's timezone
    return new Date(yr, mo, dy, hr, mn, sc).getTime();
}

function diffHoursInCityTimeZone(target: Date, referenceNow: Date, timeZone: string): number {
    return (
        (toCityWallClockMs(target, timeZone) - toCityWallClockMs(referenceNow, timeZone)) /
        (1000 * 60 * 60)
    );
}

/**
 * Pure helper enforcing the strict >= 24h confirmed booking rule for check-out emails,
 * measured in the booking city's local timezone.
 */
export function isEligibleForCheckoutReminderEmail(
    startTime: Date,
    endTime: Date,
    timeZone = "Europe/Bucharest"
): boolean {
    const durationHours = diffHoursInCityTimeZone(endTime, startTime, timeZone);
    return durationHours >= MIN_HOURS_FOR_CHECKOUT_EMAIL;
}

export function isChatActive(
    endTime: Date | string,
    isService = false
): { isActive: boolean; expiresAt: Date; isExpired: boolean } {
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

let lastSweepAtMs = 0;
const SWEEP_THROTTLE_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Secondary safety-net sweep wrapped in Next.js `after()` so the runtime stays alive
 * until emails finish sending (primary trigger is the 15-minute Cloudflare Worker cron).
 */
export function triggerThrottledReminderSweep(): void {
    const nowMs = Date.now();
    if (nowMs - lastSweepAtMs < SWEEP_THROTTLE_MS) return;
    lastSweepAtMs = nowMs;
    const runSweep = () =>
        checkAndSendBookingReminders().catch((err) => {
            console.error("[THROTTLED REMINDER SWEEP ERROR]:", err);
        });
    try {
        after(runSweep);
    } catch {
        void runSweep();
    }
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
                OR: [{ accessCode: null }, { accessCode: { not: "OWNER_BLOCK" } }],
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
                        latitude: true,
                        longitude: true,
                        createdAt: true,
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
            const spaceTimeZone = resolveSpaceTimeZone(booking.space);
            const start = new Date(booking.startTime);
            const end = new Date(booking.endTime);
            // Strictly evaluate check-in and check-out windows in the booking city's local timezone
            const diffHours = diffHoursInCityTimeZone(start, now, spaceTimeZone);
            const diffHoursToEnd = diffHoursInCityTimeZone(end, now, spaceTimeZone);
            const qualifiesForCheckoutEmail = isEligibleForCheckoutReminderEmail(
                start,
                end,
                spaceTimeZone
            );

            const needs24h = diffHours <= 24 && diffHours > 0 && !booking.reminder24hSentAt;
            const needs12h =
                qualifiesForCheckoutEmail &&
                diffHoursToEnd <= 12 &&
                diffHoursToEnd > 0 &&
                !booking.reminder12hSentAt;

            if (!needs24h && !needs12h) continue;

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

            const renterLang = normalizeEmailLang(booking.renter.preferredLanguage);
            const customerName = booking.renter.name || booking.renter.email.split("@")[0];
            const spaceName = booking.space.name;
            const effectiveCode =
                booking.space.accessCode || booking.accessCode || ACCESS_CODE_PENDING_BY_LANG[renterLang];
            const dateStr = formatZonedDate(start, renterLang, spaceTimeZone);
            const timeStr = formatZonedTime(start, renterLang, spaceTimeZone);
            const endDateStr = formatZonedDate(end, renterLang, spaceTimeZone);
            const endTimeStr = formatZonedTime(end, renterLang, spaceTimeZone);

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

            // 1. Check 24h pre-check-in reminder (between 0 and 24 hours before start)
            if (needs24h) {
                const rawTemplate =
                    booking.space.reminder24hTemplate?.trim() || DEFAULT_24H_TEMPLATE_BY_LANG[renterLang];
                const messageText = renderTemplate(rawTemplate, templateVars);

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

                await sendEmail({
                    to: booking.renter.email,
                    subject: sanitizeEmailSubject(REMINDER_24H_COPY[renterLang].subject(spaceName)),
                    html: renderReminder24hHtml({
                        messageText,
                        accessCode: effectiveCode,
                        address: booking.space.address,
                        city: booking.space.city,
                        lang: renterLang,
                    }),
                    text: messageText,
                    category: "REMINDER_24H",
                });

                await prisma.booking.update({
                    where: { id: booking.id },
                    data: { reminder24hSentAt: now },
                });

                result.reminders24hSent++;
            }

            // 2. Check 12h pre-check-out reminder — STRICTLY ONLY for bookings >= 24 hours
            if (needs12h) {
                const rawTemplate =
                    booking.space.reminder12hTemplate?.trim() || DEFAULT_12H_TEMPLATE_BY_LANG[renterLang];
                const messageText = renderTemplate(rawTemplate, templateVars);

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

                await sendEmail({
                    to: booking.renter.email,
                    subject: sanitizeEmailSubject(REMINDER_12H_COPY[renterLang].subject(spaceName)),
                    html: renderReminder12hHtml({
                        messageText,
                        endDateStr,
                        endTimeStr,
                        address: booking.space.address,
                        city: booking.space.city,
                        lang: renterLang,
                    }),
                    text: messageText,
                    category: "REMINDER_12H",
                });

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
