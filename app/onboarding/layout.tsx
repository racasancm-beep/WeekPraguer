import { requirePageSession } from "@/lib/server-auth";

export default async function OnboardingLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePageSession({
        loginRedirect: "/login?callbackUrl=/onboarding",
    });

    return <>{children}</>;
}
