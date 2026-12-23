import type { SupportedEmailLang } from "@/lib/email-i18n";

export type NotificationTemplateKey =
    | "PENDING_OWNER"
    | "PENDING_RENTER"
    | "APPROVED_RENTER"
    | "APPROVED_OWNER"
    | "PROPOSED_RENTER"
    | "PROPOSED_OWNER"
    | "REJECTED_RENTER"
    | "PROPOSAL_ACCEPTED_OWNER"
    | "PROPOSAL_ACCEPTED_RENTER"
    | "PROPOSAL_REJECTED_OWNER"
    | "PAYMENT_OWNER"
    | "PAYMENT_RENTER"
    | "INSTANT_BOOKED_OWNER"
    | "INSTANT_BOOKED_RENTER"
    | "OWNER_CANCELLED_RENTER"
    | "CHAT_MESSAGE";

interface CopyArgs {
    spaceName: string;
    isService?: boolean | null;
    renterName?: string;
    senderName?: string;
    interval?: string;
    originalInterval?: string;
    proposedInterval?: string;
    total?: string;
    accessCode?: string;
    preview?: string;
    cancellationReason?: string;
}

export interface RenderedCopy {
    subject: string;
    preheader: string;
    badge: string;
    heading: string;
    intro: string;
    details: { label: string; value: string }[];
    ctaLabel: string;
    footerNote?: string;
}

const LABELS: Record<
    SupportedEmailLang,
    {
        space: string;
        service: string;
        spaceWord: string;
        serviceWord: string;
        client: string;
        interval: string;
        requestedInterval: string;
        approvedInterval: string;
        initialInterval: string;
        newProposedInterval: string;
        proposedInterval: string;
        confirmedInterval: string;
        total: string;
        estimatedTotal: string;
        status: string;
        pendingStatus: string;
        accessCode: string;
        sender: string;
        booking: string;
        message: string;
        defaultFooter: string;
    }
> = {
    ro: {
        space: "Spațiu",
        service: "Serviciu",
        spaceWord: "spațiu",
        serviceWord: "serviciu",
        client: "Client",
        interval: "Interval",
        requestedInterval: "Interval solicitat",
        approvedInterval: "Interval aprobat",
        initialInterval: "Interval inițial",
        newProposedInterval: "Nou interval propus",
        proposedInterval: "Interval propus",
        confirmedInterval: "Interval confirmat",
        total: "Total",
        estimatedTotal: "Total estimat",
        status: "Status",
        pendingStatus: "În așteptare (Pending)",
        accessCode: "Cod acces rezervare",
        sender: "Expeditor",
        booking: "Rezervare",
        message: "Mesaj",
        defaultFooter: "Acest link securizat te duce direct în secțiunea relevantă a profilului tău MyGenie.",
    },
    en: {
        space: "Space",
        service: "Service",
        spaceWord: "space",
        serviceWord: "service",
        client: "Customer",
        interval: "Time slot",
        requestedInterval: "Requested time slot",
        approvedInterval: "Approved time slot",
        initialInterval: "Original time slot",
        newProposedInterval: "New proposed slot",
        proposedInterval: "Proposed time slot",
        confirmedInterval: "Confirmed time slot",
        total: "Total",
        estimatedTotal: "Estimated total",
        status: "Status",
        pendingStatus: "Pending",
        accessCode: "Booking access code",
        sender: "Sender",
        booking: "Booking",
        message: "Message",
        defaultFooter: "This secure link takes you directly to the relevant section of your MyGenie profile.",
    },
    hu: {
        space: "Helyszín",
        service: "Szolgáltatás",
        spaceWord: "helyszín",
        serviceWord: "szolgáltatás",
        client: "Ügyfél",
        interval: "Idősáv",
        requestedInterval: "Kért idősáv",
        approvedInterval: "Jóváhagyott idősáv",
        initialInterval: "Eredeti idősáv",
        newProposedInterval: "Új javasolt idősáv",
        proposedInterval: "Javasolt idősáv",
        confirmedInterval: "Megerősített idősáv",
        total: "Végösszeg",
        estimatedTotal: "Becsült végösszeg",
        status: "Állapot",
        pendingStatus: "Függőben (Pending)",
        accessCode: "Belépési kód",
        sender: "Feladó",
        booking: "Foglalás",
        message: "Üzenet",
        defaultFooter: "Ez a biztonságos link közvetlenül a MyGenie profilod megfelelő részéhez visz.",
    },
    de: {
        space: "Raum",
        service: "Service",
        spaceWord: "Raum",
        serviceWord: "Service",
        client: "Kunde",
        interval: "Zeitraum",
        requestedInterval: "Angefragter Zeitraum",
        approvedInterval: "Bestätigter Zeitraum",
        initialInterval: "Ursprünglicher Zeitraum",
        newProposedInterval: "Neu vorgeschlagener Zeitraum",
        proposedInterval: "Vorgeschlagener Zeitraum",
        confirmedInterval: "Bestätigter Zeitraum",
        total: "Gesamt",
        estimatedTotal: "Geschätzter Gesamtbetrag",
        status: "Status",
        pendingStatus: "Ausstehend (Pending)",
        accessCode: "Zugangscode",
        sender: "Absender",
        booking: "Buchung",
        message: "Nachricht",
        defaultFooter: "Dieser sichere Link führt dich direkt in den entsprechenden Bereich deines MyGenie-Profils.",
    },
};

export function getDefaultNotificationFooter(lang: SupportedEmailLang): string {
    return LABELS[lang].defaultFooter;
}

export function buildNotificationCopy(
    lang: SupportedEmailLang,
    key: NotificationTemplateKey,
    a: CopyArgs
): RenderedCopy {
    const l = LABELS[lang];
    const itemLabel = a.isService ? l.service : l.space;
    const itemWord = a.isService ? l.serviceWord : l.spaceWord;
    const clientName = a.renterName || "Client MyGenie";
    const s = a.spaceName;

    if (key === "INSTANT_BOOKED_OWNER") {
        const copyByLang: Record<SupportedEmailLang, RenderedCopy> = {
            ro: {
                subject: `⚡ Rezervare Instant confirmată și plătită: ${s}`,
                preheader: `Ai o Rezervare Instant nouă și plătită pentru ${s}.`,
                badge: "⚡ Rezervare Instant",
                heading: `Rezervare Instant confirmată pentru ${s}`,
                intro: "Clientul a efectuat o Rezervare Instant și a finalizat plata imediat. Rezervarea este confirmată automat; o poți gestiona sau anula cu motiv din profilul tău (conform politicii de anulare).",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Tip rezervare", value: "⚡ Rezervare Instant" },
                    { label: l.client, value: clientName },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                ],
                ctaLabel: "Deschide rezervarea în profil",
            },
            en: {
                subject: `⚡ Instant Booking confirmed & paid: ${s}`,
                preheader: `You received a new paid Instant Booking for ${s}.`,
                badge: "⚡ Instant Booking",
                heading: `Instant Booking confirmed for ${s}`,
                intro: "The customer completed an Instant Booking with immediate payment. The booking is automatically confirmed; you can manage it or cancel with a reason from your dashboard (payment fees apply per the cancellation policy).",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Booking type", value: "⚡ Instant Booking" },
                    { label: l.client, value: clientName },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                ],
                ctaLabel: "Open booking in dashboard",
            },
            hu: {
                subject: `⚡ Azonnali foglalás megerősítve és kifizetve: ${s}`,
                preheader: `Új kifizetett Azonnali foglalás érkezett: ${s}.`,
                badge: "⚡ Azonnali foglalás",
                heading: `Azonnali foglalás megerősítve: ${s}`,
                intro: "Az ügyfél Azonnali foglalást végzett és azonnal fizetett. A foglalás automatikusan megerősítésre került.",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Foglalás típusa", value: "⚡ Azonnali foglalás" },
                    { label: l.client, value: clientName },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                ],
                ctaLabel: "Foglalás megnyitása",
            },
            de: {
                subject: `⚡ Sofortbuchung bestätigt & bezahlt: ${s}`,
                preheader: `Neue bezahlte Sofortbuchung für ${s}.`,
                badge: "⚡ Sofortbuchung",
                heading: `Sofortbuchung bestätigt für ${s}`,
                intro: "Der Kunde hat eine Sofortbuchung direkt bezahlt. Die Buchung ist automatisch bestätigt.",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Buchungsart", value: "⚡ Sofortbuchung" },
                    { label: l.client, value: clientName },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                ],
                ctaLabel: "Buchung im Profil öffnen",
            },
        };
        return copyByLang[lang] || copyByLang.ro;
    }

    if (key === "INSTANT_BOOKED_RENTER") {
        const copyByLang: Record<SupportedEmailLang, RenderedCopy> = {
            ro: {
                subject: `⚡ Rezervare Instant confirmată: ${s}`,
                preheader: `Rezervarea ta Instant pentru ${s} este confirmată și plătită!`,
                badge: "⚡ Rezervare Instant Confirmată",
                heading: `Rezervarea ta Instant pentru ${s} este confirmată!`,
                intro: "Plata a fost procesată cu succes. Chat-ul cu proprietarul este activ, iar opțiunile tale de anulare rămân valabile conform politicii spațiului.",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Tip rezervare", value: "⚡ Rezervare Instant" },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                    ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                ],
                ctaLabel: "Deschide rezervarea în profil",
            },
            en: {
                subject: `⚡ Instant Booking confirmed: ${s}`,
                preheader: `Your Instant Booking for ${s} is confirmed and paid!`,
                badge: "⚡ Instant Booking Confirmed",
                heading: `Your Instant Booking for ${s} is confirmed!`,
                intro: "Your payment has been confirmed. Chat with the owner is active, and your cancellation options remain available according to the listing's cancellation policy.",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Booking type", value: "⚡ Instant Booking" },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                    ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                ],
                ctaLabel: "Open booking in profile",
            },
            hu: {
                subject: `⚡ Azonnali foglalás megerősítve: ${s}`,
                preheader: `Azonnali foglalásod megerősítve: ${s}!`,
                badge: "⚡ Azonnali foglalás megerősítve",
                heading: `Azonnali foglalásod megerősítve: ${s}!`,
                intro: "A fizetés sikeres volt. A chat a tulajdonossal aktív, és a lemondási lehetőségek a szabályzat szerint érvényesek.",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Foglalás típusa", value: "⚡ Azonnali foglalás" },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                    ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                ],
                ctaLabel: "Foglalás megnyitása",
            },
            de: {
                subject: `⚡ Sofortbuchung bestätigt: ${s}`,
                preheader: `Deine Sofortbuchung für ${s} ist bestätigt und bezahlt!`,
                badge: "⚡ Sofortbuchung Bestätigt",
                heading: `Deine Sofortbuchung für ${s} ist bestätigt!`,
                intro: "Deine Zahlung wurde bestätigt. Der Chat mit dem Eigentümer ist aktiv und deine Stornierungsoptionen gelten gemäß der gewählten Richtlinie.",
                details: [
                    { label: itemLabel, value: s },
                    { label: "Buchungsart", value: "⚡ Sofortbuchung" },
                    { label: l.confirmedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                    ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                ],
                ctaLabel: "Buchung im Profil öffnen",
            },
        };
        return copyByLang[lang] || copyByLang.ro;
    }

    if (key === "OWNER_CANCELLED_RENTER") {
        const reasonText = a.cancellationReason || "—";
        const copyByLang: Record<SupportedEmailLang, RenderedCopy> = {
            ro: {
                subject: `Rezervare anulată de proprietar: ${s}`,
                preheader: `Proprietarul a anulat rezervarea pentru ${s}.`,
                badge: "Anulată de Proprietar",
                heading: `Rezervarea ta pentru ${s} a fost anulată de proprietar`,
                intro: "Proprietarul a anulat această rezervare. Conform politicii de anulare, comisioanele de plată sunt suportate integral de proprietar.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.interval, value: a.interval || "" },
                    { label: "Motivul proprietarului", value: reasonText },
                    { label: "Comisioane plată", value: "Suportate de proprietar conform politicii de anulare" },
                ],
                ctaLabel: "Vezi detalii în profil",
            },
            en: {
                subject: `Booking cancelled by owner: ${s}`,
                preheader: `The owner cancelled your booking for ${s}.`,
                badge: "Cancelled by Owner",
                heading: `Your booking for ${s} was cancelled by the owner`,
                intro: "The owner had to cancel this booking. In accordance with the cancellation policy, payment processing fees are covered by the owner.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.interval, value: a.interval || "" },
                    { label: "Owner's reason", value: reasonText },
                    { label: "Payment fees", value: "Covered by the owner per cancellation policy" },
                ],
                ctaLabel: "View details in profile",
            },
            hu: {
                subject: `Tulajdonos által lemondott foglalás: ${s}`,
                preheader: `A tulajdonos lemondta a foglalásodat: ${s}.`,
                badge: "Tulajdonos által lemondva",
                heading: `A foglalásodat (${s}) a tulajdonos lemondta`,
                intro: "A tulajdonos lemondta ezt a foglalást. A lemondási szabályzat szerint a fizetési díjakat a tulajdonos viseli.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.interval, value: a.interval || "" },
                    { label: "Tulajdonos indoka", value: reasonText },
                    { label: "Fizetési díjak", value: "A tulajdonos viseli a szabályzat szerint" },
                ],
                ctaLabel: "Részletek megtekintése",
            },
            de: {
                subject: `Buchung vom Eigentümer storniert: ${s}`,
                preheader: `Der Eigentümer hat deine Buchung für ${s} storniert.`,
                badge: "Vom Eigentümer storniert",
                heading: `Deine Buchung für ${s} wurde vom Eigentümer storniert`,
                intro: "Der Eigentümer hat diese Buchung storniert. Gemäß den Stornierungsbedingungen trägt der Eigentümer die Zahlungsgebühren.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.interval, value: a.interval || "" },
                    { label: "Grund des Eigentümers", value: reasonText },
                    { label: "Zahlungsgebühren", value: "Vom Eigentümer gemäß Richtlinie getragen" },
                ],
                ctaLabel: "Details im Profil ansehen",
            },
        };
        return copyByLang[lang] || copyByLang.ro;
    }

    if (lang === "en") {
        switch (key) {
            case "PENDING_OWNER":
                return {
                    subject: `Action required: Booking request for ${s}`,
                    preheader: `New request from ${clientName} for ${s}.`,
                    badge: "Owner Action Required",
                    heading: `New request for ${s}`,
                    intro: `${clientName} submitted a booking request for this ${itemWord} and is waiting for your response (Approve, Propose another slot, or Decline).`,
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.requestedInterval, value: a.interval || "" },
                        { label: l.estimatedTotal, value: a.total || "" },
                    ],
                    ctaLabel: "Open request & respond directly",
                    footerNote: "Click the button above to go directly to the request in your dashboard without entering email and password.",
                };
            case "PENDING_RENTER":
                return {
                    subject: `Booking pending: ${s}`,
                    preheader: `Your request for ${s} is awaiting owner confirmation.`,
                    badge: "Booking Pending",
                    heading: `Your request for ${s} was sent`,
                    intro: "Your request is awaiting the owner's confirmation. You will receive another email as soon as the owner approves or proposes a new time.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.requestedInterval, value: a.interval || "" },
                        { label: l.estimatedTotal, value: a.total || "" },
                        { label: l.status, value: l.pendingStatus },
                    ],
                    ctaLabel: "View request in your profile",
                };
            case "APPROVED_RENTER":
                return {
                    subject: `Request approved: ${s}`,
                    preheader: `Your request for ${s} was approved!`,
                    badge: "Booking Approved",
                    heading: `Your booking for ${s} has been approved!`,
                    intro: a.isService
                        ? "The owner approved your service request. You can now open the booking and chat directly."
                        : "The owner confirmed availability. Open your profile to complete payment and unlock access + secure chat.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.approvedInterval, value: a.interval || "" },
                        { label: l.total, value: a.total || "" },
                    ],
                    ctaLabel: a.isService ? "View confirmed booking" : "Complete payment in profile",
                };
            case "APPROVED_OWNER":
                return {
                    subject: `Booking approved: ${s}`,
                    preheader: `You approved the booking for ${s}.`,
                    badge: "Owner Confirmation",
                    heading: `You approved the request for ${s}`,
                    intro: a.isService
                        ? "The service booking is now confirmed and active."
                        : "The customer has been notified to complete payment to finalize the booking.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.interval, value: a.interval || "" },
                    ],
                    ctaLabel: "Open booking in profile",
                };
            case "PROPOSED_RENTER":
                return {
                    subject: `New time slot proposed for ${s}`,
                    preheader: `The owner proposed another time slot for ${s}.`,
                    badge: "Alternative Slot Proposed",
                    heading: `New time slot proposal for ${s}`,
                    intro: "The owner proposed a different time slot for your booking. Open your profile to accept or decline the proposal.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.initialInterval, value: a.originalInterval || "" },
                        { label: l.newProposedInterval, value: a.proposedInterval || "" },
                    ],
                    ctaLabel: "View proposal & respond",
                };
            case "PROPOSED_OWNER":
                return {
                    subject: `Time proposal sent: ${s}`,
                    preheader: `You proposed a new time slot for ${s}.`,
                    badge: "Proposal Sent",
                    heading: `Time slot proposal sent for ${s}`,
                    intro: "The customer received your proposed time slot and can accept or decline directly from their profile.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.proposedInterval, value: a.proposedInterval || "" },
                    ],
                    ctaLabel: "View request in profile",
                };
            case "REJECTED_RENTER":
                return {
                    subject: `Booking update: ${s}`,
                    preheader: `Update on your request for ${s}.`,
                    badge: "Request Declined",
                    heading: `Your request for ${s} could not be confirmed`,
                    intro: "The owner could not confirm the requested time slot. You can view the details in your profile or choose another time.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.requestedInterval, value: a.interval || "" },
                    ],
                    ctaLabel: "View booking history",
                };
            case "PROPOSAL_ACCEPTED_OWNER":
                return {
                    subject: `Proposal accepted: ${s}`,
                    preheader: `The customer accepted your proposed slot for ${s}.`,
                    badge: "Proposal Accepted",
                    heading: `Customer accepted the new time slot for ${s}`,
                    intro: a.isService
                        ? "The customer accepted your proposed time slot and the booking is confirmed."
                        : "The customer accepted your proposed time slot and can now complete payment.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.confirmedInterval, value: a.interval || "" },
                    ],
                    ctaLabel: "Open booking in profile",
                };
            case "PROPOSAL_ACCEPTED_RENTER":
                return {
                    subject: `Time slot confirmed: ${s}`,
                    preheader: `Time slot confirmed for ${s}.`,
                    badge: "Booking Confirmed",
                    heading: `Time slot accepted for ${s}`,
                    intro: a.isService
                        ? "The new time slot has been confirmed."
                        : "The new time slot is confirmed! You can complete payment directly from your profile.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.interval, value: a.interval || "" },
                    ],
                    ctaLabel: "Go to booking",
                };
            case "PROPOSAL_REJECTED_OWNER":
                return {
                    subject: `Proposal declined: ${s}`,
                    preheader: `The customer declined your proposed slot for ${s}.`,
                    badge: "Proposal Declined",
                    heading: `The proposed time slot for ${s} was declined`,
                    intro: "The customer declined the alternative time slot proposal for this request.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                    ],
                    ctaLabel: "View details in profile",
                };
            case "PAYMENT_OWNER":
                return {
                    subject: `Booking paid & confirmed: ${s}`,
                    preheader: `Payment confirmed for ${s}.`,
                    badge: "Booking Paid",
                    heading: `Payment confirmed for ${s}`,
                    intro: "The customer has completed payment and the booking is now fully confirmed.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.interval, value: a.interval || "" },
                        { label: l.total, value: a.total || "" },
                    ],
                    ctaLabel: "View confirmed booking",
                };
            case "PAYMENT_RENTER":
                return {
                    subject: `Payment confirmed: ${s}`,
                    preheader: `Your payment for ${s} is confirmed!`,
                    badge: "Payment Confirmed",
                    heading: `Your booking for ${s} is complete!`,
                    intro: "Payment is confirmed. Chat with the owner is active, and access details are available in your profile.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.interval, value: a.interval || "" },
                        ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                    ],
                    ctaLabel: "Open booking in profile",
                };
            case "CHAT_MESSAGE":
                return {
                    subject: `New message from ${a.senderName} (${s})`,
                    preheader: `New message from ${a.senderName} about ${s}.`,
                    badge: "New Chat Message",
                    heading: `You received a new message for ${s}`,
                    intro: `${a.senderName} sent you a message on MyGenie:`,
                    details: [
                        { label: l.sender, value: a.senderName || "" },
                        { label: l.booking, value: s },
                        { label: l.message, value: a.preview || "" },
                    ],
                    ctaLabel: "Open conversation & reply",
                };
        }
    }

    if (lang === "hu") {
        switch (key) {
            case "PENDING_OWNER":
                return {
                    subject: `Teendő szükséges: Foglalási kérés (${s})`,
                    preheader: `Új foglalási kérés érkezett (${clientName} – ${s}).`,
                    badge: "Tulajdonosi teendő",
                    heading: `Új kérés: ${s}`,
                    intro: `${clientName} foglalási kérelmet küldött erre a ${itemWord}-re, és válaszodra vár (Jóváhagyás, Másik idősáv javaslata vagy Elutasítás).`,
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.requestedInterval, value: a.interval || "" },
                        { label: l.estimatedTotal, value: a.total || "" },
                    ],
                    ctaLabel: "Kérés megnyitása és válasz",
                    footerNote: "Kattints a fenti gombra, hogy bejelentkezés nélkül közvetlenül a kéréshez juss.",
                };
            case "PENDING_RENTER":
                return {
                    subject: `Függőben lévő foglalás: ${s}`,
                    preheader: `A(z) ${s} foglalási kérésed jóváhagyásra vár.`,
                    badge: "Függőben lévő foglalás",
                    heading: `Foglalási kérésed elküldve: ${s}`,
                    intro: "Kérésed a tulajdonos jóváhagyására vár. Amint jóváhagyja vagy új idősávot javasol, újabb emailt küldünk.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.requestedInterval, value: a.interval || "" },
                        { label: l.estimatedTotal, value: a.total || "" },
                        { label: l.status, value: l.pendingStatus },
                    ],
                    ctaLabel: "Kérés megtekintése a profilban",
                };
            case "APPROVED_RENTER":
                return {
                    subject: `Kérés jóváhagyva: ${s}`,
                    preheader: `A(z) ${s} foglalásodat jóváhagyták!`,
                    badge: "Foglalás jóváhagyva",
                    heading: `A(z) ${s} foglalásod jóváhagyva!`,
                    intro: a.isService
                        ? "A tulajdonos jóváhagyta a szolgáltatás kérését. Megnyithatod a foglalást és a chatet."
                        : "A tulajdonos megerősítette az elérhetőséget. Lépj a profilodba a fizetéshez és a chat megnyitásához.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.approvedInterval, value: a.interval || "" },
                        { label: l.total, value: a.total || "" },
                    ],
                    ctaLabel: a.isService ? "Megerősített foglalás megtekintése" : "Fizetés befejezése a profilban",
                };
            case "APPROVED_OWNER":
                return {
                    subject: `Foglalás jóváhagyva: ${s}`,
                    preheader: `Jóváhagytad a(z) ${s} foglalást.`,
                    badge: "Tulajdonosi visszaigazolás",
                    heading: `Jóváhagytad a kérést: ${s}`,
                    intro: a.isService
                        ? "A szolgáltatás foglalása megerősítve és aktív."
                        : "Az ügyfél értesítést kapott a fizetés teljesítéséhez.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.interval, value: a.interval || "" },
                    ],
                    ctaLabel: "Foglalás megnyitása a profilban",
                };
            case "PROPOSED_RENTER":
                return {
                    subject: `Új idősáv javaslat: ${s}`,
                    preheader: `A tulajdonos új idősávot javasolt (${s}).`,
                    badge: "Alternatív idősáv",
                    heading: `Új idősáv javaslat: ${s}`,
                    intro: "A tulajdonos egy másik idősávot javasolt. Lépj be a profilodba az elfogadáshoz vagy elutasításhoz.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.initialInterval, value: a.originalInterval || "" },
                        { label: l.newProposedInterval, value: a.proposedInterval || "" },
                    ],
                    ctaLabel: "Javaslat megtekintése",
                };
            case "PROPOSED_OWNER":
                return {
                    subject: `Idősáv javaslat elküldve: ${s}`,
                    preheader: `Új idősávot javasoltál (${s}).`,
                    badge: "Javaslat elküldve",
                    heading: `Idősáv javaslat elküldve: ${s}`,
                    intro: "Az ügyfél megkapta az új idősávot, és a profiljából válaszolhat.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.proposedInterval, value: a.proposedInterval || "" },
                    ],
                    ctaLabel: "Kérés megtekintése a profilban",
                };
            case "REJECTED_RENTER":
                return {
                    subject: `Foglalási frissítés: ${s}`,
                    preheader: `Frissítés a(z) ${s} kérésedről.`,
                    badge: "Elutasított kérés",
                    heading: `A(z) ${s} foglalás nem erősíthető meg`,
                    intro: "A tulajdonos nem tudta megerősíteni a kért idősávot. Nézd meg a részleteket a profilodban, vagy válassz másik időpontot.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.requestedInterval, value: a.interval || "" },
                    ],
                    ctaLabel: "Előzmények megtekintése",
                };
            case "PROPOSAL_ACCEPTED_OWNER":
                return {
                    subject: `Javaslat elfogadva: ${s}`,
                    preheader: `Az ügyfél elfogadta a javasolt idősávot (${s}).`,
                    badge: "Javaslat elfogadva",
                    heading: `Az ügyfél elfogadta az új idősávot: ${s}`,
                    intro: a.isService
                        ? "Az ügyfél elfogadta a javasolt idősávot, a foglalás megerősítve."
                        : "Az ügyfél elfogadta a javasolt idősávot, és most már fizethet.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.confirmedInterval, value: a.interval || "" },
                    ],
                    ctaLabel: "Foglalás megnyitása",
                };
            case "PROPOSAL_ACCEPTED_RENTER":
                return {
                    subject: `Idősáv megerősítve: ${s}`,
                    preheader: `Idősáv megerősítve: ${s}.`,
                    badge: "Megerősített foglalás",
                    heading: `Idősáv elfogadva: ${s}`,
                    intro: a.isService
                        ? "Az új idősáv sikeresen megerősítve."
                        : "Az új idősáv megerősítve! A fizetést a profilodból teljesítheted.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.interval, value: a.interval || "" },
                    ],
                    ctaLabel: "Ugrás a foglaláshoz",
                };
            case "PROPOSAL_REJECTED_OWNER":
                return {
                    subject: `Javaslat elutasítva: ${s}`,
                    preheader: `Az ügyfél elutasította a javasolt idősávot (${s}).`,
                    badge: "Javaslat elutasítva",
                    heading: `A javasolt idősáv elutasítva: ${s}`,
                    intro: "Az ügyfél elutasította az alternatív idősávra vonatkozó javaslatot.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                    ],
                    ctaLabel: "Részletek a profilban",
                };
            case "PAYMENT_OWNER":
                return {
                    subject: `Foglalás kifizetve és megerősítve: ${s}`,
                    preheader: `Fizetés megerősítve: ${s}.`,
                    badge: "Kifizetett foglalás",
                    heading: `Fizetés megerősítve: ${s}`,
                    intro: "Az ügyfél teljesítette a fizetést, a foglalás teljesen megerősítve.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.interval, value: a.interval || "" },
                        { label: l.total, value: a.total || "" },
                    ],
                    ctaLabel: "Megerősített foglalás megtekintése",
                };
            case "PAYMENT_RENTER":
                return {
                    subject: `Fizetés megerősítve: ${s}`,
                    preheader: `A(z) ${s} fizetése megerősítve!`,
                    badge: "Fizetés megerősítve",
                    heading: `A(z) ${s} foglalásod elkészült!`,
                    intro: "A fizetés megerősítve. A chat aktív, a belépési adatok pedig elérhetők a profilodban.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.interval, value: a.interval || "" },
                        ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                    ],
                    ctaLabel: "Foglalás megnyitása",
                };
            case "CHAT_MESSAGE":
                return {
                    subject: `Új üzenet tőle: ${a.senderName} (${s})`,
                    preheader: `Új üzenet tőle: ${a.senderName} (${s}).`,
                    badge: "Új chat üzenet",
                    heading: `Új üzeneted érkezett: ${s}`,
                    intro: `${a.senderName} üzenetet küldött a MyGenie felületén:`,
                    details: [
                        { label: l.sender, value: a.senderName || "" },
                        { label: l.booking, value: s },
                        { label: l.message, value: a.preview || "" },
                    ],
                    ctaLabel: "Beszélgetés megnyitása és válasz",
                };
        }
    }

    if (lang === "de") {
        switch (key) {
            case "PENDING_OWNER":
                return {
                    subject: `Aktion erforderlich: Buchungsanfrage für ${s}`,
                    preheader: `Neue Anfrage von ${clientName} für ${s}.`,
                    badge: "Eigentümer-Aktion erforderlich",
                    heading: `Neue Anfrage für ${s}`,
                    intro: `${clientName} hat eine Buchungsanfrage für diesen ${itemWord} gesendet und wartet auf deine Antwort (Bestätigen, anderen Zeitraum vorschlagen oder Ablehnen).`,
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.requestedInterval, value: a.interval || "" },
                        { label: l.estimatedTotal, value: a.total || "" },
                    ],
                    ctaLabel: "Anfrage öffnen & direkt antworten",
                    footerNote: "Klicke auf die Schaltfläche oben, um ohne Login direkt zur Anfrage zu gelangen.",
                };
            case "PENDING_RENTER":
                return {
                    subject: `Buchung ausstehend: ${s}`,
                    preheader: `Deine Anfrage für ${s} wartet auf Bestätigung.`,
                    badge: "Buchung ausstehend",
                    heading: `Deine Anfrage für ${s} wurde gesendet`,
                    intro: "Deine Anfrage wartet auf die Bestätigung des Eigentümers. Du erhältst eine E-Mail, sobald sie bestätigt oder ein anderer Zeitraum vorgeschlagen wird.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.requestedInterval, value: a.interval || "" },
                        { label: l.estimatedTotal, value: a.total || "" },
                        { label: l.status, value: l.pendingStatus },
                    ],
                    ctaLabel: "Anfrage im Profil ansehen",
                };
            case "APPROVED_RENTER":
                return {
                    subject: `Anfrage bestätigt: ${s}`,
                    preheader: `Deine Anfrage für ${s} wurde bestätigt!`,
                    badge: "Buchung bestätigt",
                    heading: `Deine Buchung für ${s} wurde bestätigt!`,
                    intro: a.isService
                        ? "Der Eigentümer hat deine Service-Anfrage bestätigt. Du kannst jetzt die Buchung und den Chat öffnen."
                        : "Der Eigentümer hat die Verfügbarkeit bestätigt. Öffne dein Profil, um die Zahlung abzuschließen und Zugang + Chat freizuschalten.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.approvedInterval, value: a.interval || "" },
                        { label: l.total, value: a.total || "" },
                    ],
                    ctaLabel: a.isService ? "Bestätigte Buchung ansehen" : "Zahlung im Profil abschließen",
                };
            case "APPROVED_OWNER":
                return {
                    subject: `Buchung bestätigt: ${s}`,
                    preheader: `Du hast die Buchung für ${s} bestätigt.`,
                    badge: "Eigentümer-Bestätigung",
                    heading: `Du hast die Anfrage für ${s} bestätigt`,
                    intro: a.isService
                        ? "Die Service-Buchung ist jetzt bestätigt und aktiv."
                        : "Der Kunde wurde benachrichtigt, die Zahlung abzuschließen.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.interval, value: a.interval || "" },
                    ],
                    ctaLabel: "Buchung im Profil öffnen",
                };
            case "PROPOSED_RENTER":
                return {
                    subject: `Neuer Zeitraum vorgeschlagen für ${s}`,
                    preheader: `Der Eigentümer hat einen anderen Zeitraum für ${s} vorgeschlagen.`,
                    badge: "Alternativer Zeitraum",
                    heading: `Neuer Zeitvorschlag für ${s}`,
                    intro: "Der Eigentümer hat einen neuen Zeitraum vorgeschlagen. Öffne dein Profil, um den Vorschlag anzunehmen oder abzulehnen.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.initialInterval, value: a.originalInterval || "" },
                        { label: l.newProposedInterval, value: a.proposedInterval || "" },
                    ],
                    ctaLabel: "Vorschlag ansehen & antworten",
                };
            case "PROPOSED_OWNER":
                return {
                    subject: `Zeitvorschlag gesendet: ${s}`,
                    preheader: `Du hast einen neuen Zeitraum für ${s} vorgeschlagen.`,
                    badge: "Vorschlag gesendet",
                    heading: `Zeitvorschlag für ${s} gesendet`,
                    intro: "Der Kunde hat deinen neuen Zeitvorschlag erhalten und kann direkt in seinem Profil antworten.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.proposedInterval, value: a.proposedInterval || "" },
                    ],
                    ctaLabel: "Anfrage im Profil ansehen",
                };
            case "REJECTED_RENTER":
                return {
                    subject: `Buchungsaktualisierung: ${s}`,
                    preheader: `Update zu deiner Anfrage für ${s}.`,
                    badge: "Anfrage abgelehnt",
                    heading: `Deine Anfrage für ${s} konnte nicht bestätigt werden`,
                    intro: "Der Eigentümer konnte den gewünschten Zeitraum nicht bestätigen. Details findest du in deinem Profil.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.requestedInterval, value: a.interval || "" },
                    ],
                    ctaLabel: "Buchungsverlauf ansehen",
                };
            case "PROPOSAL_ACCEPTED_OWNER":
                return {
                    subject: `Vorschlag angenommen: ${s}`,
                    preheader: `Der Kunde hat deinen Zeitvorschlag für ${s} angenommen.`,
                    badge: "Vorschlag angenommen",
                    heading: `Kunde hat den neuen Zeitraum für ${s} angenommen`,
                    intro: a.isService
                        ? "Der Kunde hat deinen Zeitvorschlag angenommen und die Buchung ist bestätigt."
                        : "Der Kunde hat deinen Zeitvorschlag angenommen und kann jetzt bezahlen.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.confirmedInterval, value: a.interval || "" },
                    ],
                    ctaLabel: "Buchung im Profil öffnen",
                };
            case "PROPOSAL_ACCEPTED_RENTER":
                return {
                    subject: `Zeitraum bestätigt: ${s}`,
                    preheader: `Zeitraum für ${s} bestätigt.`,
                    badge: "Buchung bestätigt",
                    heading: `Zeitraum für ${s} angenommen`,
                    intro: a.isService
                        ? "Der neue Zeitraum wurde bestätigt."
                        : "Der neue Zeitraum ist bestätigt! Du kannst jetzt direkt in deinem Profil bezahlen.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.interval, value: a.interval || "" },
                    ],
                    ctaLabel: "Zur Buchung",
                };
            case "PROPOSAL_REJECTED_OWNER":
                return {
                    subject: `Vorschlag abgelehnt: ${s}`,
                    preheader: `Der Kunde hat deinen Zeitvorschlag für ${s} abgelehnt.`,
                    badge: "Vorschlag abgelehnt",
                    heading: `Der vorgeschlagene Zeitraum für ${s} wurde abgelehnt`,
                    intro: "Der Kunde hat den alternativen Zeitvorschlag abgelehnt.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                    ],
                    ctaLabel: "Details im Profil ansehen",
                };
            case "PAYMENT_OWNER":
                return {
                    subject: `Buchung bezahlt & bestätigt: ${s}`,
                    preheader: `Zahlung für ${s} bestätigt.`,
                    badge: "Buchung bezahlt",
                    heading: `Zahlung für ${s} bestätigt`,
                    intro: "Der Kunde hat die Zahlung abgeschlossen und die Buchung ist vollständig bestätigt.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.client, value: clientName },
                        { label: l.interval, value: a.interval || "" },
                        { label: l.total, value: a.total || "" },
                    ],
                    ctaLabel: "Bestätigte Buchung ansehen",
                };
            case "PAYMENT_RENTER":
                return {
                    subject: `Zahlung bestätigt: ${s}`,
                    preheader: `Deine Zahlung für ${s} ist bestätigt!`,
                    badge: "Zahlung bestätigt",
                    heading: `Deine Buchung für ${s} ist abgeschlossen!`,
                    intro: "Die Zahlung ist bestätigt. Der Chat mit dem Eigentümer ist aktiv und die Zugangsdaten stehen in deinem Profil.",
                    details: [
                        { label: itemLabel, value: s },
                        { label: l.interval, value: a.interval || "" },
                        ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                    ],
                    ctaLabel: "Buchung im Profil öffnen",
                };
            case "CHAT_MESSAGE":
                return {
                    subject: `Neue Nachricht von ${a.senderName} (${s})`,
                    preheader: `Neue Nachricht von ${a.senderName} zu ${s}.`,
                    badge: "Neue Chat-Nachricht",
                    heading: `Neue Nachricht zu ${s}`,
                    intro: `${a.senderName} hat dir auf MyGenie geschrieben:`,
                    details: [
                        { label: l.sender, value: a.senderName || "" },
                        { label: l.booking, value: s },
                        { label: l.message, value: a.preview || "" },
                    ],
                    ctaLabel: "Chat öffnen & antworten",
                };
        }
    }

    // Default: Romanian ("ro")
    switch (key) {
        case "PENDING_OWNER":
            return {
                subject: `Acțiune necesară: Cerere de rezervare pentru ${s}`,
                preheader: `Cerere nouă de la ${clientName} pentru ${s}.`,
                badge: "Acțiune Proprietar",
                heading: `Cerere nouă pentru ${s}`,
                intro: `${clientName} a trimis o cerere de rezervare pentru acest ${itemWord} și așteaptă răspunsul tău (Aprobă, Propune alt interval sau Respinge).`,
                details: [
                    { label: itemLabel, value: s },
                    { label: l.client, value: clientName },
                    { label: l.requestedInterval, value: a.interval || "" },
                    { label: l.estimatedTotal, value: a.total || "" },
                ],
                ctaLabel: "Deschide cererea și răspunde direct",
                footerNote: "Apasă butonul de mai sus pentru a merge direct la cererea din panoul tău, fără a introduce email și parolă.",
            };
        case "PENDING_RENTER":
            return {
                subject: `Rezervare în așteptare: ${s}`,
                preheader: `Cererea ta pentru ${s} este în așteptarea confirmării gazdei.`,
                badge: "Rezervare în Așteptare",
                heading: `Cererea ta pentru ${s} a fost trimisă`,
                intro: "Solicitarea ta este în așteptarea confirmării gazdei. Vei primi un nou email imediat ce gazda aprobă rezervarea sau propune un alt interval.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.requestedInterval, value: a.interval || "" },
                    { label: l.estimatedTotal, value: a.total || "" },
                    { label: l.status, value: l.pendingStatus },
                ],
                ctaLabel: "Vezi cererea în profilul tău",
            };
        case "APPROVED_RENTER":
            return {
                subject: `Cerere aprobată: ${s}`,
                preheader: `Cererea ta pentru ${s} a fost aprobată!`,
                badge: "Rezervare Aprobată",
                heading: `Rezervarea ta pentru ${s} a fost aprobată!`,
                intro: a.isService
                    ? "Gazda a aprobat cererea pentru serviciu. Poți deschide acum rezervarea și chat-ul direct cu prestatorul."
                    : "Gazda a confirmat disponibilitatea. Accesează profilul tău pentru a finaliza plata și a debloca accesul + chat-ul securizat.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.approvedInterval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                ],
                ctaLabel: a.isService ? "Vezi rezervarea confirmată" : "Finalizează plata în profil",
            };
        case "APPROVED_OWNER":
            return {
                subject: `Rezervare aprobată: ${s}`,
                preheader: `Ai aprobat rezervarea pentru ${s}.`,
                badge: "Confirmare Gazdă",
                heading: `Ai aprobat cererea pentru ${s}`,
                intro: a.isService
                    ? "Rezervarea serviciului este acum confirmată și activă."
                    : "Clientul a fost notificat să finalizeze plata pentru a confirma definitiv rezervarea.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.client, value: clientName },
                    { label: l.interval, value: a.interval || "" },
                ],
                ctaLabel: "Deschide rezervarea în profil",
            };
        case "PROPOSED_RENTER":
            return {
                subject: `Propunere nouă de interval pentru ${s}`,
                preheader: `Gazda a propus un alt interval pentru ${s}.`,
                badge: "Interval Alternativ Propus",
                heading: `Propunere nouă de interval pentru ${s}`,
                intro: "Gazda a propus un nou interval orar pentru rezervarea ta. Intră direct în profil pentru a accepta sau respinge propunerea.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.initialInterval, value: a.originalInterval || "" },
                    { label: l.newProposedInterval, value: a.proposedInterval || "" },
                ],
                ctaLabel: "Vezi propunerea și răspunde",
            };
        case "PROPOSED_OWNER":
            return {
                subject: `Propunere interval trimisă: ${s}`,
                preheader: `Ai propus un nou interval pentru ${s}.`,
                badge: "Propunere Trimisă",
                heading: `Propunere de interval trimisă pentru ${s}`,
                intro: "Clientul a primit notificarea cu noul interval propus și poate accepta sau refuza direct din profilul său.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.client, value: clientName },
                    { label: l.proposedInterval, value: a.proposedInterval || "" },
                ],
                ctaLabel: "Vezi cererea în profil",
            };
        case "REJECTED_RENTER":
            return {
                subject: `Actualizare rezervare: ${s}`,
                preheader: `Actualizare cerere pentru ${s}.`,
                badge: "Cerere Neconfirmată",
                heading: `Cererea pentru ${s} nu a putut fi confirmată`,
                intro: "Gazda nu a putut confirma rezervarea pentru intervalul solicitat. Poți vedea detaliile în profilul tău sau poți alege un alt interval.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.requestedInterval, value: a.interval || "" },
                ],
                ctaLabel: "Vezi istoricul rezervărilor",
            };
        case "PROPOSAL_ACCEPTED_OWNER":
            return {
                subject: `Propunere acceptată: ${s}`,
                preheader: `Clientul a acceptat intervalul propus pentru ${s}.`,
                badge: "Propunere Acceptată",
                heading: `Clientul a acceptat noul interval pentru ${s}`,
                intro: a.isService
                    ? "Clientul a acceptat intervalul propus de tine, iar rezervarea este confirmată."
                    : "Clientul a acceptat intervalul propus de tine și poate finaliza acum plata rezervării.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.client, value: clientName },
                    { label: l.confirmedInterval, value: a.interval || "" },
                ],
                ctaLabel: "Deschide rezervarea în profil",
            };
        case "PROPOSAL_ACCEPTED_RENTER":
            return {
                subject: `Interval confirmat: ${s}`,
                preheader: `Interval confirmat pentru ${s}.`,
                badge: "Rezervare Confirmată",
                heading: `Interval acceptat pentru ${s}`,
                intro: a.isService
                    ? "Noul interval a fost confirmat cu succes."
                    : "Noul interval este confirmat! Poți finaliza plata direct din profilul tău.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.interval, value: a.interval || "" },
                ],
                ctaLabel: "Mergi la rezervare",
            };
        case "PROPOSAL_REJECTED_OWNER":
            return {
                subject: `Propunere refuzată: ${s}`,
                preheader: `Clientul a refuzat intervalul propus pentru ${s}.`,
                badge: "Propunere Refuzată",
                heading: `Intervalul propus pentru ${s} a fost refuzat`,
                intro: "Clientul a refuzat propunerea de interval alternativ pentru această cerere.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.client, value: clientName },
                ],
                ctaLabel: "Vezi detalii în profil",
            };
        case "PAYMENT_OWNER":
            return {
                subject: `Rezervare confirmată cu plată: ${s}`,
                preheader: `Plată confirmată pentru ${s}. Rezervarea este finalizată.`,
                badge: "Rezervare Plătită",
                heading: `Plată confirmată pentru ${s}`,
                intro: "Clientul a finalizat plata, iar rezervarea este acum confirmată complet.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.client, value: clientName },
                    { label: l.interval, value: a.interval || "" },
                    { label: l.total, value: a.total || "" },
                ],
                ctaLabel: "Vezi rezervarea confirmată",
            };
        case "PAYMENT_RENTER":
            return {
                subject: `Plată confirmată: ${s}`,
                preheader: `Plata pentru ${s} a fost confirmată!`,
                badge: "Plată Confirmată",
                heading: `Rezervarea ta pentru ${s} este completă!`,
                intro: "Plata a fost confirmată. Chat-ul cu gazda este activ, iar detaliile de acces sunt disponibile în profilul tău.",
                details: [
                    { label: itemLabel, value: s },
                    { label: l.interval, value: a.interval || "" },
                    ...(a.accessCode ? [{ label: l.accessCode, value: a.accessCode }] : []),
                ],
                ctaLabel: "Deschide rezervarea în profil",
            };
        case "CHAT_MESSAGE":
            return {
                subject: `Mesaj nou de la ${a.senderName} (${s})`,
                preheader: `Mesaj nou de la ${a.senderName} despre ${s}.`,
                badge: "Mesaj Nou în Chat",
                heading: `Ai primit un mesaj nou pentru ${s}`,
                intro: `${a.senderName} ți-a trimis un mesaj în conversația de pe MyGenie:`,
                details: [
                    { label: l.sender, value: a.senderName || "" },
                    { label: l.booking, value: s },
                    { label: l.message, value: a.preview || "" },
                ],
                ctaLabel: "Deschide conversația și răspunde",
            };
    }
}
