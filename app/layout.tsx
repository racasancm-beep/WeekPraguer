import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { MainNav } from "@/components/layout/main-nav";
import { FloatingHomeButton } from "@/components/ui/floating-home-button";
import { AuthenticatedProfileShell } from "@/components/referral/authenticated-profile-shell";
import { FloatingCookieButton } from "@/components/cookies/floating-cookie-button";
import { HOME_ENTRY_GUARD_SCRIPT } from "@/lib/home-entry-guard";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
});

export const metadata: Metadata = {
    metadataBase: new URL(process.env.NEXTAUTH_URL || "https://www.mygenieurope.com"),
    title: "MyGenie — Rent Unique Spaces by the Hour in Romania",
    description: "Hourly space rental marketplace across Romania. Find and book kitchens, coworking spaces, photography studios, event rooms, gyms and more in Bucharest, Cluj-Napoca, Timișoara and more.",
    keywords: ["hourly space rental", "spaces bucharest", "spaces bucuresti", "spaces cluj", "coworking romania", "photography studios", "kitchen rental", "event rooms", "MyGenie"],
    openGraph: {
        title: "MyGenie — Rent Unique Spaces & Services by the Hour",
        description: "Rent unique spaces and professional services by the hour with zero deposit across Romania.",
        url: "/",
        siteName: "MyGenie",
        type: "website",
        images: [
            {
                url: "/hero-image.jpg",
                width: 1200,
                height: 630,
                alt: "MyGenie — Rent Unique Spaces & Services by the Hour",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "MyGenie — Rent Unique Spaces & Services by the Hour",
        description: "Rent unique spaces and professional services by the hour with zero deposit across Romania.",
        images: ["/hero-image.jpg"],
    },
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <script dangerouslySetInnerHTML={{ __html: HOME_ENTRY_GUARD_SCRIPT }} />
            </head>
            <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
                <Providers>
                    <MainNav />
                    <AuthenticatedProfileShell>{children}</AuthenticatedProfileShell>
                    <FloatingCookieButton />
                    <FloatingHomeButton />
                </Providers>
            </body>
        </html>
    );
}
