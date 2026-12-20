import { NextRequest, NextResponse } from "next/server";
import {
    getEmailDomainErrorMessage,
    normalizeEmail,
    validateEmailSyntaxAndDomain,
} from "@/lib/auth-validation";
import { verifyEmailDomainHasMx } from "@/lib/auth-server-utils";
import { resolveRequestEmailLang } from "@/lib/email-i18n";

export async function GET(req: NextRequest) {
    const rawEmail = req.nextUrl.searchParams.get("email") || "";
    const langParam = req.nextUrl.searchParams.get("lang");
    const lang = resolveRequestEmailLang(req, langParam);

    const normalized = normalizeEmail(rawEmail);
    const syntax = validateEmailSyntaxAndDomain(normalized);

    if (!syntax.valid) {
        const reason = syntax.reason || "invalid_format";
        return NextResponse.json({
            valid: false,
            reason,
            domain: syntax.domain || "",
            suggestedDomain: syntax.suggestedDomain,
            message: getEmailDomainErrorMessage(lang, reason, {
                domain: syntax.domain,
                suggestedDomain: syntax.suggestedDomain,
            }),
        });
    }

    const hasMx = await verifyEmailDomainHasMx(normalized);
    if (!hasMx) {
        return NextResponse.json({
            valid: false,
            reason: "no_mx",
            domain: syntax.domain || "",
            message: getEmailDomainErrorMessage(lang, "no_mx", {
                domain: syntax.domain,
            }),
        });
    }

    return NextResponse.json({
        valid: true,
        domain: syntax.domain || "",
    });
}
