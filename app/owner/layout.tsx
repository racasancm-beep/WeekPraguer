import { OwnerLayoutClient } from "@/components/owner/owner-layout-client";
import { requirePageSession } from "@/lib/server-auth";

export default async function OwnerLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePageSession({
        allowedRoles: ["OWNER", "SERVICE_OWNER", "ADMIN"],
        loginRedirect: "/login",
        forbiddenRedirect: "/dashboard",
    });

    return <OwnerLayoutClient>{children}</OwnerLayoutClient>;
}
