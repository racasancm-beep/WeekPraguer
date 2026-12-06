"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { useLanguage } from "@/lib/i18n/language-context";
import { REVIEW_PARAMETERS, ReviewParameterKey } from "@/lib/review-utils";

export default function ReviewPage() {
    const { id } = useParams(); // Booking ID
    const router = useRouter();
    const { t } = useLanguage();
    const [scores, setScores] = useState<Record<ReviewParameterKey, number>>({
        accuracy: 5,
        cleanliness: 5,
        communication: 5,
        location: 5,
        value: 5,
    });
    const [comment, setComment] = useState("");
    const [loading, setLoading] = useState(false);

    const avg = (
        (scores.accuracy + scores.cleanliness + scores.communication + scores.location + scores.value) /
        5
    ).toFixed(1);

    const handleSubmit = async () => {
        setLoading(true);
        try {
            const avgRounded = Math.round(Number(avg));
            const res = await fetch("/api/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    bookingId: id,
                    rating: avgRounded,
                    accuracyRating: scores.accuracy,
                    cleanlinessRating: scores.cleanliness,
                    communicationRating: scores.communication,
                    locationRating: scores.location,
                    valueRating: scores.value,
                    subjectId: "booking",
                    type: "renter_to_space",
                    comment,
                }),
            });

            if (!res.ok) {
                const json = await res.json().catch(() => ({}));
                throw new Error(json.message || "Failed to submit review");
            }

            toast.success(t("reviews.submitSuccess") || "Review submitted!");
            router.push("/dashboard");
        } catch (error: any) {
            toast.error(error?.message || "Failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-xl mx-auto mt-10 mb-16 p-6 border rounded-2xl shadow-sm bg-white space-y-5">
            <div className="flex items-center justify-between gap-2">
                <h1 className="text-2xl font-bold text-[#111827]">
                    {t("reviews.leaveReviewTitle") || "Leave a Review"}
                </h1>
                <span className="text-sm font-black px-3 py-1 rounded-full bg-amber-100 text-amber-900">
                    {avg} ★
                </span>
            </div>

            <div className="space-y-3">
                {REVIEW_PARAMETERS.map((param) => {
                    const current = scores[param.key];
                    return (
                        <div key={param.key} className="p-3 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <div className="text-sm font-bold text-[#111827]">
                                    {t(param.titleKey) || param.defaultTitle}
                                </div>
                                <div className="text-xs text-gray-500">
                                    {t(param.descKey) || param.defaultDesc}
                                </div>
                            </div>
                            <div className="flex gap-1 shrink-0">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                        key={star}
                                        className={`w-6 h-6 cursor-pointer ${
                                            star <= current ? "fill-amber-400 text-amber-500" : "text-gray-300"
                                        }`}
                                        onClick={() => setScores((prev) => ({ ...prev, [param.key]: star }))}
                                    />
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            <div>
                <Label className="mb-2 block">{t("reviews.commentLabel") || "Comment"}</Label>
                <Textarea
                    placeholder={t("reviews.commentPlaceholder") || "How was your experience?"}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={4}
                />
            </div>

            <Button className="w-full font-bold" onClick={handleSubmit} disabled={loading}>
                {loading ? t("reviews.submitting") || "Submitting..." : t("reviews.submitBtn") || "Submit Review"}
            </Button>
        </div>
    );
}
