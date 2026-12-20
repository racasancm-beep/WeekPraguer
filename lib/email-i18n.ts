import type { NextRequest } from "next/server";
import { escapeHtml } from "@/lib/email-sanitize";

export type SupportedEmailLang = "ro" | "en" | "hu" | "de";

export function normalizeEmailLang(value?: string | null): SupportedEmailLang {
    const clean = String(value || "").trim().toLowerCase().slice(0, 2);
    if (clean === "en" || clean === "hu" || clean === "de" || clean === "ro") {
        return clean;
    }
    return "ro";
}

export function resolveRequestEmailLang(req: NextRequest, bodyLang?: unknown): SupportedEmailLang {
    if (typeof bodyLang === "string" && bodyLang.trim()) {
        return normalizeEmailLang(bodyLang);
    }
    const cookieLang = req.cookies.get("mygenie_lang")?.value;
    if (cookieLang) {
        return normalizeEmailLang(cookieLang);
    }
    return "ro";
}

export function buildAuthOtpEmail(lang: SupportedEmailLang, code: string): {
    subject: string;
    html: string;
    text: string;
} {
    const copy: Record<
        SupportedEmailLang,
        { subject: string; heading: string; intro: string; ignore: string; textPrefix: string; textSuffix: string }
    > = {
        ro: {
            subject: "MyGenie — Cod de verificare email",
            heading: "Verifică adresa de email MyGenie",
            intro: "Introdu codul de verificare din 6 cifre de mai jos pentru a finaliza înregistrarea pe MyGenie. Acest cod expiră în 15 minute.",
            ignore: "Dacă nu ai solicitat acest cod, poți ignora în siguranță acest email.",
            textPrefix: "Codul tău de verificare MyGenie este:",
            textSuffix: "(valabil 15 minute).",
        },
        en: {
            subject: "MyGenie — Email Verification Code",
            heading: "Verify your MyGenie email",
            intro: "Enter the following 6-digit verification code to complete your registration on MyGenie. This code expires in 15 minutes.",
            ignore: "If you did not request this code, you can safely ignore this email.",
            textPrefix: "Your MyGenie verification code is:",
            textSuffix: "(valid for 15 minutes).",
        },
        hu: {
            subject: "MyGenie — Email-ellenőrző kód",
            heading: "Erősítsd meg a MyGenie email-címedet",
            intro: "Add meg az alábbi 6 jegyű ellenőrző kódot a MyGenie regisztráció befejezéséhez. A kód 15 percig érvényes.",
            ignore: "Ha nem te kérted ezt a kódot, nyugodtan hagyd figyelmen kívül ezt az emailt.",
            textPrefix: "A MyGenie ellenőrző kódod:",
            textSuffix: "(15 percig érvényes).",
        },
        de: {
            subject: "MyGenie — E-Mail-Bestätigungscode",
            heading: "Bestätige deine MyGenie-E-Mail-Adresse",
            intro: "Gib den folgenden 6-stelligen Bestätigungscode ein, um deine Registrierung bei MyGenie abzuschließen. Dieser Code ist 15 Minuten gültig.",
            ignore: "Falls du diesen Code nicht angefordert hast, kannst du diese E-Mail ignorieren.",
            textPrefix: "Dein MyGenie-Bestätigungscode lautet:",
            textSuffix: "(15 Minuten gültig).",
        },
    };

    const c = copy[lang];
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
            <h2 style="margin: 0 0 12px; color: #0F4C5C;">${escapeHtml(c.heading)}</h2>
            <p style="margin: 0 0 16px; line-height: 1.5;">${escapeHtml(c.intro)}</p>
            <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0F4C5C; margin-bottom: 16px;">
                ${escapeHtml(code)}
            </div>
            <p style="margin: 0; font-size: 13px; color: #64748b;">${escapeHtml(c.ignore)}</p>
        </div>
    `;
    const text = `${c.textPrefix} ${code} ${c.textSuffix}`;
    return { subject: c.subject, html, text };
}

export function buildPasswordResetEmail(lang: SupportedEmailLang, resetUrl: string): {
    subject: string;
    html: string;
    text: string;
} {
    const copy: Record<
        SupportedEmailLang,
        { subject: string; heading: string; intro: string; cta: string; ignore: string; textPrefix: string }
    > = {
        ro: {
            subject: "MyGenie — Resetează parola",
            heading: "Resetează parola contului MyGenie",
            intro: "Am primit o solicitare de resetare a parolei pentru contul tău MyGenie. Apasă butonul de mai jos pentru a alege o parolă nouă. Linkul expiră în 1 oră.",
            cta: "Resetează parola",
            ignore: "Dacă nu ai solicitat resetarea parolei, poți ignora în siguranță acest email.",
            textPrefix: "Resetează parola contului MyGenie folosind acest link (valabil 1 oră):",
        },
        en: {
            subject: "MyGenie — Reset your password",
            heading: "Reset your MyGenie password",
            intro: "We received a request to reset the password for your MyGenie account. Click the button below to choose a new password. This link expires in 1 hour.",
            cta: "Reset Password",
            ignore: "If you did not request a password reset, you can safely ignore this email.",
            textPrefix: "Reset your MyGenie password using this link (valid for 1 hour):",
        },
        hu: {
            subject: "MyGenie — Jelszó visszaállítása",
            heading: "Állítsd vissza a MyGenie jelszavadat",
            intro: "Kérést kaptunk a MyGenie-fiókod jelszavának visszaállítására. Kattints az alábbi gombra új jelszó megadásához. A link 1 óráig érvényes.",
            cta: "Jelszó visszaállítása",
            ignore: "Ha nem te kérted a jelszó visszaállítását, nyugodtan hagyd figyelmen kívül ezt az emailt.",
            textPrefix: "Állítsd vissza a MyGenie jelszavadat ezen a linken (1 óráig érvényes):",
        },
        de: {
            subject: "MyGenie — Passwort zurücksetzen",
            heading: "Setze dein MyGenie-Passwort zurück",
            intro: "Wir haben eine Anfrage zum Zurücksetzen deines MyGenie-Passworts erhalten. Klicke auf die Schaltfläche unten, um ein neues Passwort zu wählen. Der Link ist 1 Stunde gültig.",
            cta: "Passwort zurücksetzen",
            ignore: "Falls du kein Zurücksetzen angefordert hast, kannst du diese E-Mail ignorieren.",
            textPrefix: "Setze dein MyGenie-Passwort über diesen Link zurück (1 Stunde gültig):",
        },
    };

    const c = copy[lang];
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
            <h2 style="margin: 0 0 12px; color: #0F4C5C;">${escapeHtml(c.heading)}</h2>
            <p style="margin: 0 0 16px; line-height: 1.5;">${escapeHtml(c.intro)}</p>
            <p style="margin: 20px 0;">
                <a href="${escapeHtml(resetUrl)}" style="display: inline-block; background: #0F4C5C; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 10px;">
                    ${escapeHtml(c.cta)}
                </a>
            </p>
            <p style="margin: 0; font-size: 13px; color: #64748b;">${escapeHtml(c.ignore)}</p>
        </div>
    `;
    const text = `${c.textPrefix} ${resetUrl}`;
    return { subject: c.subject, html, text };
}

export interface NotificationEmailStrings {
    footerAuto: string;
    openProfileLink: string;
    itemSpace: string;
    itemService: string;
    kindSpace: string;
    kindService: string;
    customerFallback: string;
    ownerFallback: string;
    statusPending: string;
    statusConfirmed: string;
    statusProposed: string;
    statusDeclined: string;
    statusPaidConfirmed: string;
    labelCustomer: string;
    labelInterval: string;
    labelTotal: string;
    labelStatus: string;
    labelProposedInterval: string;
    labelConfirmedInterval: string;
    labelPaidTotal: string;
    labelSender: string;
    labelListing: string;
    labelMessage: string;
}

const NOTIFICATION_STRINGS: Record<SupportedEmailLang, NotificationEmailStrings> = {
    ro: {
        footerAuto: "Notificare automată trimisă de platforma MyGenie. Apasă butonul de mai sus pentru a accesa direct secțiunea relevantă din profilul tău.",
        openProfileLink: "Deschide în profilul tău:",
        itemSpace: "Spațiu",
        itemService: "Serviciu",
        kindSpace: "spațiu",
        kindService: "serviciu",
        customerFallback: "Client MyGenie",
        ownerFallback: "Proprietar MyGenie",
        statusPending: "În așteptare (Pending)",
        statusConfirmed: "Confirmat",
        statusProposed: "Interval propus",
        statusDeclined: "Respinsă",
        statusPaidConfirmed: "Plătit & Confirmat",
        labelCustomer: "Client",
        labelInterval: "Interval solicitat",
        labelTotal: "Total estimat",
        labelStatus: "Status",
        labelProposedInterval: "Interval propus",
        labelConfirmedInterval: "Interval confirmat",
        labelPaidTotal: "Total achitat",
        labelSender: "Expeditor",
        labelListing: "Anunț",
        labelMessage: "Mesaj",
    },
    en: {
        footerAuto: "Automated notification sent by MyGenie. Click the button above to go directly to the relevant section in your profile.",
        openProfileLink: "Open in your profile:",
        itemSpace: "Space",
        itemService: "Service",
        kindSpace: "space",
        kindService: "service",
        customerFallback: "MyGenie Customer",
        ownerFallback: "MyGenie Owner",
        statusPending: "Pending",
        statusConfirmed: "Confirmed",
        statusProposed: "New time proposed",
        statusDeclined: "Declined",
        statusPaidConfirmed: "Paid & Confirmed",
        labelCustomer: "Customer",
        labelInterval: "Requested interval",
        labelTotal: "Estimated total",
        labelStatus: "Status",
        labelProposedInterval: "Proposed interval",
        labelConfirmedInterval: "Confirmed interval",
        labelPaidTotal: "Total paid",
        labelSender: "Sender",
        labelListing: "Listing",
        labelMessage: "Message",
    },
    hu: {
        footerAuto: "A MyGenie automatikus értesítése. Kattints a fenti gombra, hogy közvetlenül a profilod megfelelő részéhez juss.",
        openProfileLink: "Megnyitás a profilodban:",
        itemSpace: "Helyszín",
        itemService: "Szolgáltatás",
        kindSpace: "helyszín",
        kindService: "szolgáltatás",
        customerFallback: "MyGenie Ügyfél",
        ownerFallback: "MyGenie Tulajdonos",
        statusPending: "Függőben (Pending)",
        statusConfirmed: "Megerősítve",
        statusProposed: "Új idősáv javasolva",
        statusDeclined: "Elutasítva",
        statusPaidConfirmed: "Fizetve és megerősítve",
        labelCustomer: "Ügyfél",
        labelInterval: "Kért idősáv",
        labelTotal: "Becsült végösszeg",
        labelStatus: "Állapot",
        labelProposedInterval: "Javasolt idősáv",
        labelConfirmedInterval: "Megerősített idősáv",
        labelPaidTotal: "Fizetett összeg",
        labelSender: "Feladó",
        labelListing: "Hirdetés",
        labelMessage: "Üzenet",
    },
    de: {
        footerAuto: "Automatische Benachrichtigung von MyGenie. Klicke auf die Schaltfläche oben, um direkt zum entsprechenden Bereich in deinem Profil zu gelangen.",
        openProfileLink: "Im Profil öffnen:",
        itemSpace: "Raum",
        itemService: "Service",
        kindSpace: "Raum",
        kindService: "Service",
        customerFallback: "MyGenie-Kunde",
        ownerFallback: "MyGenie-Eigentümer",
        statusPending: "Ausstehend (Pending)",
        statusConfirmed: "Bestätigt",
        statusProposed: "Neuer Zeitraum vorgeschlagen",
        statusDeclined: "Abgelehnt",
        statusPaidConfirmed: "Bezahlt & Bestätigt",
        labelCustomer: "Kunde",
        labelInterval: "Angefragter Zeitraum",
        labelTotal: "Geschätzter Gesamtbetrag",
        labelStatus: "Status",
        labelProposedInterval: "Vorgeschlagener Zeitraum",
        labelConfirmedInterval: "Bestätigter Zeitraum",
        labelPaidTotal: "Bezahlter Betrag",
        labelSender: "Absender",
        labelListing: "Inserat",
        labelMessage: "Nachricht",
    },
};

export function getNotificationStrings(lang: SupportedEmailLang): NotificationEmailStrings {
    return NOTIFICATION_STRINGS[lang];
}
