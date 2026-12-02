import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export interface TopCategoryItem {
    id: string;
    rawCategory: string;
    count: number;
}

export interface TopCityItem {
    name: string;
    count: number;
}

const CITY_DISPLAY_MAP: Record<string, string> = {
    bucuresti: "București",
    cluj: "Cluj-Napoca",
    "cluj-napoca": "Cluj-Napoca",
    timisoara: "Timișoara",
    iasi: "Iași",
    brasov: "Brașov",
    constanta: "Constanța",
    craiova: "Craiova",
    sibiu: "Sibiu",
    oradea: "Oradea",
    galati: "Galați",
    buzau: "Buzău",
    prague: "Prague",
    praha: "Prague",
    berlin: "Berlin",
    corbeanca: "Corbeanca",
};

function stripDiacritics(input: string): string {
    return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeCityDisplay(raw: string): { key: string; name: string } {
    const trimmed = raw.trim();
    const key = stripDiacritics(trimmed.toLowerCase());
    const name =
        CITY_DISPLAY_MAP[key] ||
        trimmed
            .split(/[\s-]+/)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(" ");
    return { key, name };
}

function normalizeSpaceCategory(raw: string): { id: string; rawCategory: string } {
    const trimmed = raw.trim();
    const norm = stripDiacritics(trimmed.toLowerCase());

    if (norm === "cocina" || norm.includes("kitchen") || norm.includes("bucatari")) {
        return { id: "cocina", rawCategory: trimmed };
    }
    if (norm === "coworking" || norm.includes("birou") || norm.includes("office")) {
        return { id: "coworking", rawCategory: trimmed };
    }
    if (norm === "estudio" || norm.includes("studio")) {
        return { id: "estudio", rawCategory: trimmed };
    }
    if (norm === "sala" || norm.includes("sali & evenimente") || norm.includes("rooms")) {
        return { id: "sala", rawCategory: trimmed };
    }
    if (norm === "gimnasio" || norm.includes("gym") || norm.includes("sport") || norm.includes("fitness")) {
        return { id: "gimnasio", rawCategory: trimmed };
    }
    if (norm === "terraza" || norm.includes("terrace") || norm.includes("terase")) {
        return { id: "terraza", rawCategory: trimmed };
    }
    if (norm === "eventos" || norm.includes("evenimente private") || norm.includes("private events")) {
        return { id: "eventos", rawCategory: trimmed };
    }
    if (norm === "yoga" || norm.includes("meditat")) {
        return { id: "yoga", rawCategory: trimmed };
    }
    if (norm === "fotografia" || norm.includes("photography") || norm.includes("productie")) {
        return { id: "fotografia", rawCategory: trimmed };
    }
    if (norm === "taller" || norm.includes("workshop") || norm.includes("ateliere")) {
        return { id: "taller", rawCategory: trimmed };
    }
    return { id: trimmed.toLowerCase(), rawCategory: trimmed };
}

function normalizeServiceCategory(raw: string): { id: string; rawCategory: string } {
    const trimmed = raw.trim();
    const norm = stripDiacritics(trimmed.toLowerCase());

    if (norm.includes("curat") || norm.includes("clean") || norm.includes("igieniz")) {
        return { id: "curatenie", rawCategory: trimmed };
    }
    if (norm.includes("catering") || norm.includes("coffee")) {
        return { id: "catering", rawCategory: trimmed };
    }
    if (norm.includes("echipament") || norm.includes("suport tehnic") || norm.includes("asistent") || norm.includes("it")) {
        return { id: "echipamente", rawCategory: trimmed };
    }
    if (norm.includes("foto") || norm.includes("video")) {
        return { id: "fotografie", rawCategory: trimmed };
    }
    if (norm.includes("sonor") || norm.includes("sound") || norm.includes("dj") || norm.includes("audio")) {
        return { id: "sonorizare", rawCategory: trimmed };
    }
    if (norm.includes("proiect") || norm.includes("led")) {
        return { id: "proiectoare", rawCategory: trimmed };
    }
    if (norm.includes("securit") || norm.includes("security") || norm.includes("acces")) {
        return { id: "securitate", rawCategory: trimmed };
    }
    if (norm.includes("bar") || norm.includes("barista")) {
        return { id: "bar", rawCategory: trimmed };
    }
    if (norm.includes("decor") || norm.includes("flori") || norm.includes("aranj")) {
        return { id: "decor", rawCategory: trimmed };
    }
    if (norm.includes("hostess") || norm.includes("oaspet")) {
        return { id: "hostess", rawCategory: trimmed };
    }
    return { id: trimmed.toLowerCase(), rawCategory: trimmed };
}

export async function GET() {
    try {
        const listings = await prisma.space.findMany({
            where: { active: true },
            select: {
                isService: true,
                category: true,
                serviceCategory: true,
                city: true,
            },
        });

        const spaceMap = new Map<string, TopCategoryItem>();
        const serviceMap = new Map<string, TopCategoryItem>();
        const cityMap = new Map<string, TopCityItem>();

        for (const item of listings) {
            if (item.city && item.city.trim()) {
                const { key, name } = normalizeCityDisplay(item.city);
                const existingCity = cityMap.get(key);
                if (existingCity) {
                    existingCity.count += 1;
                } else {
                    cityMap.set(key, { name, count: 1 });
                }
            }

            if (item.isService) {
                const raw = item.serviceCategory || item.category;
                if (!raw || !raw.trim()) continue;
                const { id, rawCategory } = normalizeServiceCategory(raw);
                const existing = serviceMap.get(id);
                if (existing) {
                    existing.count += 1;
                } else {
                    serviceMap.set(id, { id, rawCategory, count: 1 });
                }
            } else {
                const raw = item.category;
                if (!raw || !raw.trim()) continue;
                const { id, rawCategory } = normalizeSpaceCategory(raw);
                const existing = spaceMap.get(id);
                if (existing) {
                    existing.count += 1;
                } else {
                    spaceMap.set(id, { id, rawCategory, count: 1 });
                }
            }
        }

        const sortTop3 = (map: Map<string, TopCategoryItem>) =>
            Array.from(map.values())
                .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.id.localeCompare(b.id)))
                .slice(0, 3);

        const topCities = Array.from(cityMap.values())
            .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.name.localeCompare(b.name)))
            .slice(0, 5);

        return NextResponse.json(
            {
                spaceCategories: sortTop3(spaceMap),
                serviceCategories: sortTop3(serviceMap),
                topCities,
            },
            {
                headers: {
                    "Cache-Control": "no-store, max-age=0",
                },
            }
        );
    } catch (error) {
        console.error("Error computing top categories:", error);
        return NextResponse.json(
            { spaceCategories: [], serviceCategories: [], topCities: [] },
            { status: 500 }
        );
    }
}
