"use client";

import { useState } from "react";
import { signOutWithConsentReset } from "@/lib/client-auth";
import { Trash2, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n/language-context";
import { SELF_DELETE_REASONS, type SelfDeleteReason } from "@/lib/profile-delete-reasons";

export function DeleteProfileSidebarItem({
    onCloseMobileMenu,
}: {
    onCloseMobileMenu?: () => void;
}) {
    const { t, language } = useLanguage();
    const [open, setOpen] = useState(false);
    const [step, setStep] = useState<1 | 2>(1);
    const [selectedReason, setSelectedReason] = useState<SelfDeleteReason["code"] | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleOpen = () => {
        setStep(1);
        setSelectedReason(null);
        setOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!selectedReason || submitting) return;
        setSubmitting(true);
        try {
            const res = await fetch("/api/user/delete-profile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    confirmed: true,
                    reasonCode: selectedReason,
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                toast.error(data?.error || t("profile.deleteError") || "Nu s-a putut șterge profilul.");
                return;
            }

            setOpen(false);
            if (onCloseMobileMenu) onCloseMobileMenu();
            toast.success(
                t("profile.deleteSuccess") || "Profilul și datele asociate au fost șterse definitiv."
            );
            await signOutWithConsentReset("/");
        } catch {
            toast.error(t("profile.deleteError") || "Eroare de conexiune.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <div className="pt-2 mt-2 border-t border-white/15">
                <button
                    type="button"
                    data-delete-profile-nav="true"
                    onClick={handleOpen}
                    className="w-full flex items-center px-3 py-2.5 text-sm rounded-xl text-rose-200 bg-rose-500/10 hover:bg-rose-500/25 hover:text-white border border-rose-300/25 font-semibold transition-all cursor-pointer text-left"
                >
                    <Trash2 className="mr-3 h-5 w-5 text-rose-300 shrink-0" />
                    <span>{t("profile.deleteBtn") || "Șterge Profilul"}</span>
                </button>
            </div>

            <Dialog
                open={open}
                onOpenChange={(nextOpen) => {
                    if (!submitting) {
                        setOpen(nextOpen);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl p-6">
                    {step === 1 ? (
                        <>
                            <DialogHeader className="space-y-2 text-left">
                                <DialogTitle className="flex items-center gap-2.5 text-rose-600 text-lg font-extrabold">
                                    <span className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                                    </span>
                                    <span>
                                        {t("profile.deleteConfirmTitle") ||
                                            "Ești sigur(ă) că vrei să ștergi profilul?"}
                                    </span>
                                </DialogTitle>
                                <DialogDescription className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                                    {t("profile.deleteConfirmDesc") ||
                                        "Toate spațiile, serviciile, rezervările, mesajele chat și datele asociate acestui profil vor fi șterse definitiv. Vechile credențiale nu vor mai putea fi folosite pentru acces, iar adresa de email va putea fi utilizată pe viitor exclusiv pentru crearea unui cont nou."}
                                </DialogDescription>
                            </DialogHeader>

                            <DialogFooter className="gap-2 pt-3 sm:justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setOpen(false)}
                                    className="rounded-xl text-xs font-bold"
                                >
                                    {t("profile.deleteKeepAccount") || "Nu, păstrează contul"}
                                </Button>
                                <Button
                                    type="button"
                                    data-delete-step1-yes="true"
                                    onClick={() => setStep(2)}
                                    className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                                >
                                    {t("profile.deleteProceedYes") || "Da, vreau să șterg"}
                                </Button>
                            </DialogFooter>
                        </>
                    ) : (
                        <>
                            <DialogHeader className="space-y-1.5 text-left">
                                <DialogTitle className="text-base sm:text-lg font-extrabold text-slate-900">
                                    {t("profile.deleteReasonTitle") || "De ce dorești să ștergi profilul?"}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-500">
                                    {t("profile.deleteReasonSubtitle") ||
                                        "Selectează una dintre cele 5 opțiuni pentru a finaliza ștergerea:"}
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-2 py-2">
                                {SELF_DELETE_REASONS.map((reason) => {
                                    const active = selectedReason === reason.code;
                                    const translated = t(reason.labelKey);
                                    const label =
                                        translated && translated !== reason.labelKey
                                            ? translated
                                            : language === "ro"
                                            ? reason.labelRo
                                            : reason.labelEn;
                                    return (
                                        <button
                                            key={reason.code}
                                            type="button"
                                            data-delete-reason={reason.code}
                                            onClick={() => setSelectedReason(reason.code)}
                                            className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-center gap-2.5 transition-colors cursor-pointer ${
                                                active
                                                    ? "border-2 border-rose-500 bg-rose-50 font-bold text-rose-900"
                                                    : "border-slate-200 hover:border-rose-300 bg-slate-50 hover:bg-rose-50/40 font-semibold text-slate-800"
                                            }`}
                                        >
                                            <span
                                                className={`w-4 h-4 rounded-full shrink-0 ${
                                                    active
                                                        ? "border-4 border-rose-600 bg-white"
                                                        : "border-2 border-slate-300 bg-white"
                                                }`}
                                            />
                                            <span>{label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <DialogFooter className="gap-2 pt-2 sm:justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={submitting}
                                    onClick={() => setOpen(false)}
                                    className="rounded-xl text-xs font-bold"
                                >
                                    {t("common.cancel") || "Anulează"}
                                </Button>
                                <Button
                                    type="button"
                                    data-delete-final-submit="true"
                                    disabled={!selectedReason || submitting}
                                    onClick={handleConfirmDelete}
                                    className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                                >
                                    {submitting ? (
                                        <span className="inline-flex items-center gap-1.5">
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            {t("profile.deletingProgress") || "Se șterge..."}
                                        </span>
                                    ) : (
                                        t("profile.deleteFinalConfirm") || "Șterge definitiv"
                                    )}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
