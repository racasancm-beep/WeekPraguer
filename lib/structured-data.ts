import { PRIMARY_DOMAIN, getSpaceCanonicalUrl } from "@/lib/seo";
import { calculateSpaceCustomerPrice } from "@/lib/pricing";

export function serializeJsonLd(data: unknown): string {
    return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildHomeJsonLd() {
    return {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Organization",
                "@id": `${PRIMARY_DOMAIN}/#organization`,
                name: "MyGenie Europe",
                url: PRIMARY_DOMAIN,
                logo: `${PRIMARY_DOMAIN}/brand/mygenie-app-icon-1024.png`,
                description:
                    "Hourly space rental and professional services marketplace across Romania and Europe.",
                areaServed: ["RO", "EU"],
            },
            {
                "@type": "WebSite",
                "@id": `${PRIMARY_DOMAIN}/#website`,
                url: PRIMARY_DOMAIN,
                name: "MyGenie Europe",
                publisher: { "@id": `${PRIMARY_DOMAIN}/#organization` },
                inLanguage: ["ro", "en", "hu", "de"],
                potentialAction: {
                    "@type": "SearchAction",
                    target: `${PRIMARY_DOMAIN}/explore?city={search_term_string}`,
                    "query-input": "required name=search_term_string",
                },
            },
        ],
    };
}

export function buildExploreJsonLd(spaces: any[], isServiceMode: boolean) {
    const items = (spaces || []).slice(0, 50).map((s, idx) => {
        const price =
            typeof s.customerHourlyRate === "number"
                ? s.customerHourlyRate
                : calculateSpaceCustomerPrice(s.hourlyRate, Boolean(s.isService), s.platformFeePercent);
        const url = getSpaceCanonicalUrl(s);
        return {
            "@type": "ListItem",
            position: idx + 1,
            url,
            item: {
                "@type": s.isService ? "Service" : "Place",
                name: s.name,
                url,
                description: s.description || undefined,
                address: s.city
                    ? {
                          "@type": "PostalAddress",
                          addressLocality: s.city,
                          streetAddress: s.address || undefined,
                      }
                    : undefined,
                offers: {
                    "@type": "Offer",
                    price: String(price),
                    priceCurrency: "RON",
                    availability: "https://schema.org/InStock",
                    url,
                },
            },
        };
    });

    return {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: isServiceMode
            ? "Explore Hourly Services | MyGenie Europe"
            : "Explore Hourly Spaces | MyGenie Europe",
        url: `${PRIMARY_DOMAIN}/explore?type=${isServiceMode ? "servicii" : "spaces"}`,
        mainEntity: {
            "@type": "ItemList",
            numberOfItems: items.length,
            itemListElement: items,
        },
    };
}

export function buildSpaceDetailJsonLd(space: any) {
    if (!space) return null;
    const url = getSpaceCanonicalUrl(space);
    const price = calculateSpaceCustomerPrice(
        space.hourlyRate,
        Boolean(space.isService),
        space.platformFeePercent
    );
    const images = Array.isArray(space.photos)
        ? space.photos
              .map((p: any) => p?.url)
              .filter((u: unknown): u is string => typeof u === "string" && u.startsWith("http"))
              .slice(0, 6)
        : [];

    const ratingSummary = space.ratingSummary;
    const hasRealReviews =
        ratingSummary &&
        typeof ratingSummary.reviewCount === "number" &&
        ratingSummary.reviewCount > 0 &&
        typeof ratingSummary.averageRating === "number" &&
        ratingSummary.averageRating > 0;

    const baseOffer = {
        "@type": "Offer",
        price: String(price),
        priceCurrency: "RON",
        availability: space.active !== false ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url,
        priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: String(price),
            priceCurrency: "RON",
            unitCode: "HUR",
        },
    };

    if (space.isService) {
        return {
            "@context": "https://schema.org",
            "@type": "Service",
            name: space.name,
            description: space.description || undefined,
            serviceType: space.serviceCategory || space.category || "Professional Service",
            url,
            image: images.length > 0 ? images : undefined,
            areaServed: space.city || "Romania",
            provider: {
                "@type": "Organization",
                name: space.owner?.name || "MyGenie Verified Provider",
                url: PRIMARY_DOMAIN,
            },
            offers: baseOffer,
            ...(hasRealReviews
                ? {
                      aggregateRating: {
                          "@type": "AggregateRating",
                          ratingValue: ratingSummary.averageRating.toFixed(1),
                          reviewCount: ratingSummary.reviewCount,
                          bestRating: "5",
                          worstRating: "1",
                      },
                  }
                : {}),
        };
    }

    const amenities: string[] = [];
    if (space.hasWifi) amenities.push("Wi-Fi");
    if (space.hasProjector) amenities.push("Projector");
    if (space.hasKitchen) amenities.push("Kitchen");
    if (space.hasAC) amenities.push("Air Conditioning");
    if (space.hasParking) amenities.push("Parking");
    if (typeof space.amenitiesList === "string" && space.amenitiesList.trim()) {
        space.amenitiesList
            .split(/[\n,]/)
            .map((x: string) => x.trim())
            .filter(Boolean)
            .slice(0, 15)
            .forEach((a: string) => amenities.push(a));
    }

    return {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name: space.name,
        description: space.description || undefined,
        url,
        image: images.length > 0 ? images : undefined,
        priceRange: `${price} RON/hour`,
        address: {
            "@type": "PostalAddress",
            streetAddress: space.address || undefined,
            addressLocality: space.city || undefined,
            addressRegion: space.district || undefined,
        },
        ...(typeof space.latitude === "number" && typeof space.longitude === "number"
            ? {
                  geo: {
                      "@type": "GeoCoordinates",
                      latitude: space.latitude,
                      longitude: space.longitude,
                  },
              }
            : {}),
        maximumAttendeeCapacity: typeof space.capacity === "number" ? space.capacity : undefined,
        amenityFeature: Array.from(new Set(amenities)).map((name) => ({
            "@type": "LocationFeatureSpecification",
            name,
            value: true,
        })),
        offers: baseOffer,
        ...(hasRealReviews
            ? {
                  aggregateRating: {
                      "@type": "AggregateRating",
                      ratingValue: ratingSummary.averageRating.toFixed(1),
                      reviewCount: ratingSummary.reviewCount,
                      bestRating: "5",
                      worstRating: "1",
                  },
              }
            : {}),
    };
}
