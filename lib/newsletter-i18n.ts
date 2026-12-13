export type NewsletterLang = "ro" | "en" | "hu" | "de";

export function normalizeNewsletterLang(raw?: string | null): NewsletterLang {
    const lower = String(raw || "").trim().toLowerCase();
    if (lower === "en" || lower === "hu" || lower === "de" || lower === "ro") {
        return lower;
    }
    return "ro";
}

export interface NewsletterEmailStrings {
    confirmSubject: string;
    confirmGreeting: string;
    confirmBody: string;
    confirmCta: string;
    confirmIgnore: string;
    welcomeSubject: string;
    welcomeHeading: string;
    welcomeIntro: string;
    welcomeBenefitsTitle: string;
    welcomeBenefit1: string;
    welcomeBenefit2: string;
    welcomeBenefit3: string;
    welcomePopularTitle: string;
    welcomePrefsCta: string;
    footerReason: string;
    footerUnsubscribe: string;
    footerPrivacy: string;
    footerContact: string;
}

export const NEWSLETTER_EMAIL_COPY: Record<NewsletterLang, NewsletterEmailStrings> = {
    en: {
        confirmSubject: "Please confirm your subscription",
        confirmGreeting: "Hello,",
        confirmBody:
            "You recently requested to receive updates from MyGenie Europe. Please confirm your email subscription by clicking the button below.",
        confirmCta: "Confirm Subscription",
        confirmIgnore: "If you did not request this subscription, please ignore this email.",
        welcomeSubject: "🎉 Welcome to MyGenie",
        welcomeHeading: "Welcome to MyGenie!",
        welcomeIntro:
            "Thank you for confirming your subscription. You'll receive new spaces, promotions and exclusive offers before anyone else.",
        welcomeBenefitsTitle: "What you get as a subscriber:",
        welcomeBenefit1: "Early access to newly listed offices, studios, meeting rooms & services",
        welcomeBenefit2: "Exclusive subscriber-only discounts and Genie referral rewards (up to 7 levels)",
        welcomeBenefit3: "Personalized space picks matched to your city, space type & budget",
        welcomePopularTitle: "Popular spaces right now",
        welcomePrefsCta: "Personalize Your Preferences",
        footerReason: "You are receiving this email because you subscribed through MyGenie Europe.",
        footerUnsubscribe: "Unsubscribe",
        footerPrivacy: "Privacy Policy",
        footerContact: "Contact Us",
    },
    ro: {
        confirmSubject: "Te rugăm să confirmi abonarea",
        confirmGreeting: "Bună,",
        confirmBody:
            "Ai solicitat recent să primești noutăți și oferte de la MyGenie Europe. Te rugăm să confirmi abonarea prin email apăsând butonul de mai jos.",
        confirmCta: "Confirmă Abonarea",
        confirmIgnore: "Dacă nu ai solicitat această abonare, poți ignora acest email.",
        welcomeSubject: "🎉 Bun venit la MyGenie",
        welcomeHeading: "Bun venit la MyGenie!",
        welcomeIntro:
            "Îți mulțumim că ai confirmat abonarea. Vei primi spații noi, promoții și oferte exclusive înaintea tuturor.",
        welcomeBenefitsTitle: "Ce beneficii primești ca abonat:",
        welcomeBenefit1: "Acces prioritar la birouri, studiouri, săli de ședințe și servicii nou listate",
        welcomeBenefit2: "Reduceri exclusive pentru abonați și recompense prin programul Genie (până la 7 niveluri)",
        welcomeBenefit3: "Recomandări personalizate în funcție de oraș, tip de spațiu și buget",
        welcomePopularTitle: "Spații populare acum",
        welcomePrefsCta: "Personalizează Preferințele",
        footerReason: "Primești acest email deoarece te-ai abonat prin MyGenie Europe.",
        footerUnsubscribe: "Dezabonare",
        footerPrivacy: "Politica de Confidențialitate",
        footerContact: "Contactează-ne",
    },
    hu: {
        confirmSubject: "Kérjük, erősítsd meg a feliratkozást",
        confirmGreeting: "Üdvözlünk,",
        confirmBody:
            "Nemrég kérted a MyGenie Europe híreinek és ajánlatainak fogadását. Kérjük, erősítsd meg az email-feliratkozásodat az alábbi gombra kattintva.",
        confirmCta: "Feliratkozás megerősítése",
        confirmIgnore: "Ha nem te kérted a feliratkozást, kérjük, hagyd figyelmen kívül ezt az emailt.",
        welcomeSubject: "🎉 Üdvözlünk a MyGenie-nél",
        welcomeHeading: "Üdvözlünk a MyGenie-nél!",
        welcomeIntro:
            "Köszönjük, hogy megerősítetted a feliratkozásodat. Elsőként értesülhetsz az új terekről, promóciókról és exkluzív ajánlatokról.",
        welcomeBenefitsTitle: "Előfizetői előnyök:",
        welcomeBenefit1: "Korai hozzáférés az újonnan meghirdetett irodákhoz, stúdiókhoz és szolgáltatásokhoz",
        welcomeBenefit2: "Exkluzív kedvezmények és Genie ajánlói jutalmak",
        welcomeBenefit3: "Városra, tértípusra és költségkeretre szabott ajánlások",
        welcomePopularTitle: "Népszerű helyszínek most",
        welcomePrefsCta: "Preferenciák testreszabása",
        footerReason: "Ezt az emailt azért kaptad, mert feliratkoztál a MyGenie Europe felületén.",
        footerUnsubscribe: "Leiratkozás",
        footerPrivacy: "Adatvédelmi irányelvek",
        footerContact: "Kapcsolat",
    },
    de: {
        confirmSubject: "Bitte bestätige dein Abonnement",
        confirmGreeting: "Hallo,",
        confirmBody:
            "Du hast kürzlich Neuigkeiten und Angebote von MyGenie Europe angefordert. Bitte bestätige dein E-Mail-Abonnement über den Button unten.",
        confirmCta: "Abonnement bestätigen",
        confirmIgnore: "Falls du diese Anfrage nicht gestellt hast, ignoriere diese E-Mail einfach.",
        welcomeSubject: "🎉 Willkommen bei MyGenie",
        welcomeHeading: "Willkommen bei MyGenie!",
        welcomeIntro:
            "Vielen Dank für die Bestätigung deines Abonnements. Du erhältst neue Räume, Aktionen und exklusive Angebote vor allen anderen.",
        welcomeBenefitsTitle: "Deine Vorteile als Abonnent:",
        welcomeBenefit1: "Frühzeitiger Zugang zu neuen Büros, Studios, Meetingräumen & Services",
        welcomeBenefit2: "Exklusive Rabatte und Genie-Empfehlungsprämien",
        welcomeBenefit3: "Personalisierte Empfehlungen nach Stadt, Raumtyp und Budget",
        welcomePopularTitle: "Beliebte Räume aktuell",
        welcomePrefsCta: "Präferenzen anpassen",
        footerReason: "Du erhältst diese E-Mail, weil du dich über MyGenie Europe angemeldet hast.",
        footerUnsubscribe: "Abmelden",
        footerPrivacy: "Datenschutzerklärung",
        footerContact: "Kontakt",
    },
};
