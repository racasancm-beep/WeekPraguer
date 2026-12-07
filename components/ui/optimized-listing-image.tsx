"use client";

import Image from "next/image";

interface OptimizedListingImageProps {
    src: string;
    alt: string;
    sizes?: string;
    priority?: boolean;
    className?: string;
}

/**
 * Renders listing and hero images with Next.js automatic WebP/AVIF optimization
 * for remote HTTPS/R2 URLs while safely allowing legacy data/blob URLs.
 */
export function OptimizedListingImage({
    src,
    alt,
    sizes = "(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw",
    priority = false,
    className = "object-cover",
}: OptimizedListingImageProps) {
    const isInlineOrLocal =
        !src ||
        src.startsWith("data:") ||
        src.startsWith("blob:") ||
        src.startsWith("/api/photos/");

    return (
        <Image
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            priority={priority}
            unoptimized={isInlineOrLocal}
            className={className}
        />
    );
}
