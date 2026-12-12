import { requirePageSession } from "@/lib/server-auth";

export default async function MessagesLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePageSession({
        loginRedirect: "/login?callbackUrl=/messages",
    });

    return <>{children}</>;
}
