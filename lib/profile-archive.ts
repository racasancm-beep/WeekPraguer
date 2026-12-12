import { prisma } from "@/lib/prisma";
import { getBookingBreakdown } from "@/lib/pricing";
import { deleteR2ObjectsByUrls } from "@/lib/media-storage";
import { emailVerifyIdentifier, passwordResetIdentifier } from "@/lib/auth-server-utils";

export { SELF_DELETE_REASONS, type SelfDeleteReason } from "@/lib/profile-delete-reasons";

export async function archiveAndDeleteUserProfile(params: {
    userId: string;
    deletedBy: "ADMIN" | "SELF";
    deletionReason?: string | null;
}) {
    const { userId, deletedBy, deletionReason } = params;

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            phone: true,
            companyName: true,
            vatId: true,
            billingAddress: true,
        },
    });

    if (!user) {
        throw new Error("Profile not found");
    }

    const ownedSpaces = await prisma.space.findMany({
        where: { ownerId: userId },
        include: {
            photos: {
                select: { url: true },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    const ownedSpaceIds = ownedSpaces.map((s) => s.id);
    const ownedSpaceMap = new Map(ownedSpaces.map((s) => [s.id, s]));

    const [renterBookings, ownerBookings] = await Promise.all([
        prisma.booking.findMany({
            where: { renterId: userId },
            include: {
                space: {
                    select: {
                        id: true,
                        platformFeePercent: true,
                        isService: true,
                    },
                },
            },
        }),
        ownedSpaceIds.length > 0
            ? prisma.booking.findMany({
                  where: { spaceId: { in: ownedSpaceIds } },
              })
            : Promise.resolve([]),
    ]);

    const nonBlockOwnerBookings = ownerBookings.filter((b) => b.accessCode !== "OWNER_BLOCK");
    const nonBlockRenterBookings = renterBookings.filter((b) => b.accessCode !== "OWNER_BLOCK");

    const lifetimeOwnerEarnings = Math.round(
        nonBlockOwnerBookings
            .filter((b) => b.status === "CONFIRMED" || b.status === "COMPLETED")
            .reduce((sum, b) => sum + getBookingBreakdown(b, ownedSpaceMap.get(b.spaceId)).ownerPrice, 0)
    );

    const lifetimeRenterSpend = Math.round(
        nonBlockRenterBookings
            .filter((b) => b.status === "CONFIRMED" || b.status === "COMPLETED")
            .reduce((sum, b) => sum + getBookingBreakdown(b, b.space).total, 0)
    );

    const seenConfirmedBookingIds = new Set<string>();
    let commissionSum = 0;
    for (const b of nonBlockOwnerBookings) {
        if ((b.status === "CONFIRMED" || b.status === "COMPLETED") && !seenConfirmedBookingIds.has(b.id)) {
            seenConfirmedBookingIds.add(b.id);
            commissionSum += getBookingBreakdown(b, ownedSpaceMap.get(b.spaceId)).platformFee;
        }
    }
    for (const b of nonBlockRenterBookings) {
        if ((b.status === "CONFIRMED" || b.status === "COMPLETED") && !seenConfirmedBookingIds.has(b.id)) {
            seenConfirmedBookingIds.add(b.id);
            commissionSum += getBookingBreakdown(b, b.space).platformFee;
        }
    }

    const totalBookingIds = new Set([
        ...nonBlockOwnerBookings.map((b) => b.id),
        ...nonBlockRenterBookings.map((b) => b.id),
    ]);

    const photoUrls: string[] = [];
    const spacesSnapshotList = ownedSpaces.map((s) => {
        for (const p of s.photos) {
            if (p.url) photoUrls.push(p.url);
        }
        return {
            id: s.id,
            name: s.name,
            city: s.city,
            address: s.address,
            category: s.category,
            isService: Boolean(s.isService),
            serviceCategory: s.serviceCategory,
            hourlyRate: s.hourlyRate,
            dailyRate: s.dailyRate,
            capacity: s.capacity,
            size: s.size,
            platformFeePercent: s.platformFeePercent,
            active: s.active,
        };
    });

    const displayName = user.name?.trim() || user.email?.split("@")[0] || "Utilizator";

    const archivedProfile = await prisma.$transaction(async (tx) => {
        const createdArchive = await (tx as any).archivedProfile.create({
            data: {
                originalUserId: user.id,
                userName: displayName,
                role: user.role,
                email: user.email,
                phone: user.phone,
                companyName: user.companyName,
                vatId: user.vatId,
                billingAddress: user.billingAddress,
                spacesSnapshot: JSON.stringify(spacesSnapshotList),
                totalSpacesCount: ownedSpaces.length,
                totalBookingsCount: totalBookingIds.size,
                lifetimeOwnerEarnings,
                lifetimeRenterSpend,
                lifetimeAdminCommission: Math.round(commissionSum),
                deletedBy,
                deletionReason: deletionReason?.trim() || null,
                detailsPurged: false,
            },
        });

        await tx.referralCode.updateMany({
            where: { usedById: userId },
            data: { usedById: null },
        });

        await tx.referral.deleteMany({
            where: {
                OR: [{ referrerId: userId }, { refereeId: userId }],
            },
        });

        await tx.referralCode.deleteMany({
            where: { referrerId: userId },
        });

        await tx.review.deleteMany({
            where: {
                OR: [{ authorId: userId }, { subjectId: userId }],
            },
        });

        await tx.chatMessage.deleteMany({
            where: { senderId: userId },
        });

        await tx.conversation.deleteMany({
            where: {
                OR: [{ ownerId: userId }, { customerId: userId }],
            },
        });

        await tx.booking.deleteMany({
            where: { renterId: userId },
        });

        await tx.space.deleteMany({
            where: { ownerId: userId },
        });

        await tx.verificationToken.deleteMany({
            where: {
                OR: [
                    { identifier: emailVerifyIdentifier(user.email) },
                    { identifier: passwordResetIdentifier(user.email) },
                    { identifier: { startsWith: `magic-login:${user.id}|` } },
                ],
            },
        });

        await tx.cookieConsentLog.deleteMany({
            where: { userId },
        });

        await tx.pageView.updateMany({
            where: { userId },
            data: { userId: null },
        });

        await tx.user.delete({
            where: { id: userId },
        });

        return createdArchive;
    });

    if (photoUrls.length > 0) {
        await deleteR2ObjectsByUrls(photoUrls);
    }

    return archivedProfile;
}
