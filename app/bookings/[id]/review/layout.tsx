import { requirePageSession } from "@/lib/server-auth";

export default async function BookingReviewLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePageSession({
        loginRedirect: "/login",
    });

    return <>{children}</>;
}
