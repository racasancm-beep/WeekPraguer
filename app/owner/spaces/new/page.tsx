import { redirect } from "next/navigation";

export default function LegacyNewSpaceRedirectPage() {
    redirect("/owner/dashboard/listings/create");
}
