export type IndustryHeroKey =
  | "restaurant"
  | "retail"
  | "grocery"
  | "pharmacy"
  | "wholesale"
  | "salon"
  | "repair"
  | "bakery"
  | "franchise";

export type HeroMotionMode =
  | "embers"
  | "shimmer"
  | "dew"
  | "pulse"
  | "routes"
  | "bokeh"
  | "circuit"
  | "flour"
  | "beams";

export interface IndustryHeroTheme {
  id: IndustryHeroKey;
  label: string;
  vibe: string;
  image: string;
  motion: HeroMotionMode;
  scrim: string;
  tintHex: string;
  objectPosition: string;
}

export const INDUSTRY_HERO_THEMES: Record<IndustryHeroKey, IndustryHeroTheme> = {
  restaurant: {
    id: "restaurant",
    label: "Restaurant & Cafe — Fine Dining",
    vibe: "Warm bistro ambiance & golden embers",
    image: "/hero-themes/restaurant.jpg",
    motion: "embers",
    scrim:
      "linear-gradient(100deg, rgba(12,7,5,0.92) 0%, rgba(18,10,6,0.72) 46%, rgba(18,10,6,0.22) 100%)",
    tintHex: "#f97316",
    objectPosition: "center center",
  },
  retail: {
    id: "retail",
    label: "Retail & Fashion — Flagship Boutique",
    vibe: "Curated apparel showroom & soft spotlight",
    image: "/hero-themes/retail.jpg",
    motion: "shimmer",
    scrim:
      "linear-gradient(100deg, rgba(8,10,22,0.92) 0%, rgba(15,18,38,0.74) 46%, rgba(15,18,38,0.24) 100%)",
    tintHex: "#818cf8",
    objectPosition: "center center",
  },
  grocery: {
    id: "grocery",
    label: "Grocery & Supermarket — Farm-Fresh",
    vibe: "Organic fresh produce & crisp morning dew",
    image: "/hero-themes/grocery.jpg",
    motion: "dew",
    scrim:
      "linear-gradient(100deg, rgba(5,18,12,0.92) 0%, rgba(6,28,18,0.74) 46%, rgba(6,28,18,0.24) 100%)",
    tintHex: "#34d399",
    objectPosition: "center center",
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacy & Healthcare — Clinical Care",
    vibe: "Sterile clinical precision & subtle care pulse",
    image: "/hero-themes/pharmacy.jpg",
    motion: "pulse",
    scrim:
      "linear-gradient(100deg, rgba(4,18,22,0.92) 0%, rgba(7,30,36,0.72) 46%, rgba(7,30,36,0.22) 100%)",
    tintHex: "#2dd4bf",
    objectPosition: "center center",
  },
  wholesale: {
    id: "wholesale",
    label: "Wholesale & B2B — Logistics Hub",
    vibe: "High-bay distribution racks & supply lanes",
    image: "/hero-themes/wholesale.jpg",
    motion: "routes",
    scrim:
      "linear-gradient(100deg, rgba(6,13,28,0.93) 0%, rgba(10,22,48,0.74) 46%, rgba(10,22,48,0.26) 100%)",
    tintHex: "#60a5fa",
    objectPosition: "center center",
  },
  salon: {
    id: "salon",
    label: "Salon & Spa — Luxury Studio",
    vibe: "Editorial beauty lounge & rose-gold bokeh",
    image: "/hero-themes/salon.jpg",
    motion: "bokeh",
    scrim:
      "linear-gradient(100deg, rgba(20,8,16,0.92) 0%, rgba(28,11,22,0.72) 46%, rgba(28,11,22,0.22) 100%)",
    tintHex: "#f472b6",
    objectPosition: "center center",
  },
  repair: {
    id: "repair",
    label: "Tech Repair & Service — Precision Lab",
    vibe: "Hardware diagnostics & micro-circuit flow",
    image: "/hero-themes/repair.jpg",
    motion: "circuit",
    scrim:
      "linear-gradient(100deg, rgba(10,12,18,0.93) 0%, rgba(18,16,12,0.74) 46%, rgba(18,16,12,0.22) 100%)",
    tintHex: "#fbbf24",
    objectPosition: "center center",
  },
  bakery: {
    id: "bakery",
    label: "Bakery & Foods — Artisan Oven",
    vibe: "Freshly baked sourdough & golden warmth",
    image: "/hero-themes/bakery.jpg",
    motion: "flour",
    scrim:
      "linear-gradient(100deg, rgba(16,10,6,0.92) 0%, rgba(24,15,8,0.70) 46%, rgba(24,15,8,0.20) 100%)",
    tintHex: "#f59e0b",
    objectPosition: "center center",
  },
  franchise: {
    id: "franchise",
    label: "Enterprise Franchise — Flagship Chain",
    vibe: "Corporate glass architecture & skyline beams",
    image: "/hero-themes/franchise.jpg",
    motion: "beams",
    scrim:
      "linear-gradient(100deg, rgba(7,10,24,0.92) 0%, rgba(12,18,42,0.72) 46%, rgba(12,18,42,0.22) 100%)",
    tintHex: "#818cf8",
    objectPosition: "center 35%",
  },
};

export const INDUSTRY_HERO_LIST: IndustryHeroTheme[] = [
  INDUSTRY_HERO_THEMES.restaurant,
  INDUSTRY_HERO_THEMES.retail,
  INDUSTRY_HERO_THEMES.grocery,
  INDUSTRY_HERO_THEMES.pharmacy,
  INDUSTRY_HERO_THEMES.wholesale,
  INDUSTRY_HERO_THEMES.salon,
  INDUSTRY_HERO_THEMES.repair,
  INDUSTRY_HERO_THEMES.bakery,
  INDUSTRY_HERO_THEMES.franchise,
];

export function resolveIndustryHeroTheme(
  variant?: string,
  industryKey?: string
): IndustryHeroTheme {
  const v = (variant || "").toLowerCase();
  if (v && v in INDUSTRY_HERO_THEMES) {
    return INDUSTRY_HERO_THEMES[v as IndustryHeroKey];
  }
  const ind = (industryKey || "RESTAURANT").toLowerCase();
  if (ind in INDUSTRY_HERO_THEMES) {
    return INDUSTRY_HERO_THEMES[ind as IndustryHeroKey];
  }
  return INDUSTRY_HERO_THEMES.restaurant;
}
