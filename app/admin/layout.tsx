import { AdminLayoutClient } from "@/components/admin/admin-layout-client";
import { requirePageSession } from "@/lib/server-auth";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePageSession({
        allowedRoles: ["ADMIN"],
        loginRedirect: "/login?callbackUrl=/admin/dashboard",
        forbiddenRedirect: "/",
    });

    return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
