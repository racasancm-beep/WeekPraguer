/**
 * Pricing Engine Rules:
 * - Owner sets the space price (hourlyRate, dailyRate, weekendRate).
 * - Default platform fee is 15% from the amount the owner put for the space, configurable individually (0–15%) by Admin.
 * - Services always have 0% platform fee.
 * - Total amount displayed to customers everywhere = Owner Price + Platform Fee.
 * - In Dashboards for Owners and Admin, this amount is split into Owner Price and Platform Fee.
 */

export const DEFAULT_PLATFORM_FEE_PERCENT = 15;
export const MIN_PLATFORM_FEE_PERCENT = 0;
export const MAX_PLATFORM_FEE_PERCENT = 15;
export const PLATFORM_FEE_RATE = 0.15; // Legacy default constant

export const PLATFORM_COMMISSION_RATE = PLATFORM_FEE_RATE;
export const CLEANING_FEE_RATE = 0;
export const INSURANCE_RATE = 0;

export interface PricingBreakdown {
    basePrice: number;    // Owner price
    cleaningFee: number;
    insurance: number;
    totalPrice: number;   // Customer total (ownerPrice + platformFee)
    commission: number;   // Platform fee (configured % of ownerPrice)
    ownerPayout: number;  // Owner net price
    cleanerPayout: number;
}

export interface BookingAmountBreakdown {
    ownerPrice: number;    // The amount the owner put for the space
    platformFee: number;   // Configured % from that amount
    total: number;         // ownerPrice + platformFee
    ownerNet: number;      // alias to ownerPrice for backwards compatibility
}

const round2 = (n: number) => Math.round(Number(n || 0) * 100) / 100;

export function resolvePlatformFeePercent(
    platformFeePercent?: number | null,
    isService: boolean = false
): number {
    if (isService) return 0;
    if (typeof platformFeePercent === "number" && Number.isFinite(platformFeePercent)) {
        return Math.min(
            MAX_PLATFORM_FEE_PERCENT,
            Math.max(MIN_PLATFORM_FEE_PERCENT, round2(platformFeePercent))
        );
    }
    return DEFAULT_PLATFORM_FEE_PERCENT;
}

export function resolvePlatformFeeRate(
    platformFeePercent?: number | null,
    isService: boolean = false
): number {
    return resolvePlatformFeePercent(platformFeePercent, isService) / 100;
}

/**
 * Calculates the customer-facing price displayed everywhere on the platform:
 * For spaces: Owner Price * (1 + spacePlatformFeeRate).
 * For services: Owner Price (0% platform commission).
 */
export function calculateSpaceCustomerPrice(
    ownerRate: number,
    isService: boolean = false,
    platformFeePercent?: number | null
): number {
    const cleanRate = Math.max(0, Number(ownerRate) || 0);
    if (isService) return round2(cleanRate);
    const rate = resolvePlatformFeeRate(platformFeePercent, false);
    return round2(cleanRate * (1 + rate));
}

/**
 * Splits an owner price into:
 * - Owner Price (the amount the owner put for the space/service)
 * - Platform Fee (configured % for spaces, 0 for services)
 * - Total Amount (Owner Price + Platform Fee)
 */
export function splitOwnerPrice(
    ownerPrice: number,
    isService: boolean = false,
    platformFeePercent?: number | null
): BookingAmountBreakdown {
    const cleanOwnerPrice = round2(Math.max(0, Number(ownerPrice) || 0));
    if (isService) {
        return {
            ownerPrice: cleanOwnerPrice,
            platformFee: 0,
            total: cleanOwnerPrice,
            ownerNet: cleanOwnerPrice,
        };
    }
    const rate = resolvePlatformFeeRate(platformFeePercent, false);
    const platformFee = round2(cleanOwnerPrice * rate);
    const total = round2(cleanOwnerPrice + platformFee);
    return {
        ownerPrice: cleanOwnerPrice,
        platformFee,
        total,
        ownerNet: cleanOwnerPrice,
    };
}

/**
 * Backwards compatibility helper if only total is available.
 */
export function splitTotal(
    total: number,
    isService: boolean = false,
    platformFeePercent?: number | null
): BookingAmountBreakdown {
    const cleanTotal = round2(Math.max(0, Number(total) || 0));
    if (isService) {
        return {
            ownerPrice: cleanTotal,
            platformFee: 0,
            total: cleanTotal,
            ownerNet: cleanTotal,
        };
    }
    const rate = resolvePlatformFeeRate(platformFeePercent, false);
    const ownerPrice = round2(cleanTotal / (1 + rate));
    const platformFee = round2(cleanTotal - ownerPrice);
    return {
        ownerPrice,
        platformFee,
        total: cleanTotal,
        ownerNet: ownerPrice,
    };
}

/**
 * Returns the Owner Price / Platform Fee / Total breakdown for any booking.
 * Owner calendar blocks always return 0.
 */
export function getBookingBreakdown(booking: any, space?: any): BookingAmountBreakdown {
    if (!booking || booking.accessCode === "OWNER_BLOCK") {
        return { ownerPrice: 0, platformFee: 0, total: 0, ownerNet: 0 };
    }

    const sp = space || booking.space;
    const isService = Boolean(sp?.isService);

    if (isService) {
        const amt =
            typeof booking.basePrice === "number" && booking.basePrice > 0
                ? round2(booking.basePrice)
                : typeof booking.totalPrice === "number" && booking.totalPrice > 0
                ? round2(booking.totalPrice)
                : 0;
        return {
            ownerPrice: amt,
            platformFee: 0,
            total: amt,
            ownerNet: amt,
        };
    }

    // Preserve explicit recorded historical breakdown when present on the booking record
    if (
        typeof booking.basePrice === "number" &&
        booking.basePrice > 0 &&
        typeof booking.totalPrice === "number" &&
        booking.totalPrice >= booking.basePrice
    ) {
        const recordedOwner = round2(booking.basePrice);
        const recordedTotal = round2(booking.totalPrice);
        const recordedFee =
            typeof booking.commission === "number" && booking.commission >= 0
                ? round2(booking.commission)
                : round2(recordedTotal - recordedOwner);
        return {
            ownerPrice: recordedOwner,
            platformFee: recordedFee,
            total: recordedTotal,
            ownerNet: recordedOwner,
        };
    }

    const feePercent = resolvePlatformFeePercent(sp?.platformFeePercent, false);

    // If basePrice is explicitly recorded (the amount the owner put for the space)
    if (typeof booking.basePrice === "number" && booking.basePrice > 0) {
        return splitOwnerPrice(booking.basePrice, false, feePercent);
    }

    // If we have space rate & duration, compute from the amount the owner put for the space
    if (sp && booking.startTime && booking.endTime) {
        const hours = Math.max(
            1,
            Math.round(
                (new Date(booking.endTime).getTime() - new Date(booking.startTime).getTime()) /
                    (1000 * 60 * 60)
            )
        );
        const ownerRateTotal =
            booking.isHourly === false && sp.dailyRate
                ? sp.dailyRate
                : hours * (sp.hourlyRate || 0);
        if (ownerRateTotal > 0) {
            return splitOwnerPrice(ownerRateTotal, false, feePercent);
        }
    }

    // If only totalPrice was recorded
    if (typeof booking.totalPrice === "number" && booking.totalPrice > 0) {
        return splitTotal(booking.totalPrice, false, feePercent);
    }

    return { ownerPrice: 0, platformFee: 0, total: 0, ownerNet: 0 };
}

/**
 * Calculates pricing for a booking from the owner's price:
 * Total = ownerPrice + configured Platform fee (0% for services).
 */
export function calculatePricing(
    ownerPrice: number,
    _isSelfCleaning: boolean = false,
    isService: boolean = false,
    platformFeePercent?: number | null
): PricingBreakdown {
    if (isService) {
        const cleanPrice = round2(Math.max(0, Number(ownerPrice) || 0));
        return {
            basePrice: cleanPrice,
            cleaningFee: 0,
            insurance: 0,
            totalPrice: cleanPrice,
            commission: 0,
            ownerPayout: cleanPrice,
            cleanerPayout: 0,
        };
    }
    const { ownerPrice: basePrice, platformFee, total } = splitOwnerPrice(
        ownerPrice,
        false,
        platformFeePercent
    );
    return {
        basePrice,
        cleaningFee: 0,
        insurance: 0,
        totalPrice: total,
        commission: platformFee,
        ownerPayout: basePrice,
        cleanerPayout: 0,
    };
}

export function calculateHourlyPrice(
    hourlyRate: number,
    hours: number,
    isSelfCleaning: boolean = false,
    platformFeePercent?: number | null
): PricingBreakdown {
    return calculatePricing(hourlyRate * hours, isSelfCleaning, false, platformFeePercent);
}

export function calculateDailyPrice(
    dailyRate: number,
    days: number,
    isSelfCleaning: boolean = false,
    platformFeePercent?: number | null
): PricingBreakdown {
    return calculatePricing(dailyRate * days, isSelfCleaning, false, platformFeePercent);
}

export function calculateWeekendPrice(
    weekendRate: number,
    isSelfCleaning: boolean = false,
    platformFeePercent?: number | null
): PricingBreakdown {
    return calculatePricing(weekendRate, isSelfCleaning, false, platformFeePercent);
}
