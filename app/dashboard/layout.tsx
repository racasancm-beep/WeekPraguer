import { redirect } from "next/navigation";
import { RenterLayoutClient } from "@/components/renter/renter-layout-client";
import { requirePageSession } from "@/lib/server-auth";

export default async function RenterLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const user = await requirePageSession({
        loginRedirect: "/login",
    });

    if (user.role === "OWNER" || user.role === "SERVICE_OWNER") {
        redirect("/owner/dashboard/bookings");
    }

    return <RenterLayoutClient>{children}</RenterLayoutClient>;
}
