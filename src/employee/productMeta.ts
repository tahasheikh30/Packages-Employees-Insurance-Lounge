// How a product looks to employees. The catalogue holds the category, icon and description (staff set them in the
// Catalogue screen); a product name is matched only as a fallback for products that have none of them.
export type Meta = { cat: string; icon: string; h: string; blurb: string; nudge: string; area: string };

const TABLE: [RegExp, Meta][] = [
  [/motor|car\b|vehicle/i, { cat: "vehicle", icon: "car", h: "h-motor", area: "Vehicle", blurb: "Comprehensive cover for your car against accidents, theft and natural events.", nudge: "Cover your car against accidents, theft and floods" }],
  [/home|solar/i, { cat: "home", icon: "home", h: "h-home", area: "Home", blurb: "Your home and everything in it.", nudge: "Your home and everything in it, as an owner or a tenant" }],
  [/travel/i, { cat: "home", icon: "plane", h: "h-travel", area: "Travel", blurb: "Medical cover and trip protection abroad.", nudge: "Medical cover abroad, accepted for Schengen visas" }],
  [/handset|phone|mobile/i, { cat: "device", icon: "handset", h: "h-handset", area: "Phone", blurb: "Theft and screen cover for your phone, in tiers to match its value.", nudge: "Theft and screen cover for your phone" }],
  [/health|medical/i, { cat: "health", icon: "heart", h: "h-health", area: "Health", blurb: "Hospital cover for you and your family.", nudge: "Hospital cover for you and your family" }],
  [/term|life/i, { cat: "life", icon: "umbrella", h: "h-term", area: "Life", blurb: "Looking after the people who depend on you.", nudge: "Looking after the people who depend on you" }],
];
const FALLBACK: Meta = { cat: "all", icon: "shield", h: "h-motor", area: "", blurb: "Cover at employee rates.", nudge: "Cover at employee rates" };

/** What the API says about a product's look. Everything but the name may be missing. */
export type Look = { name: string; category?: string | null; icon?: string | null; description?: string | null };

const TILE: Record<string, string> = { car: "h-motor", home: "h-home", plane: "h-travel", handset: "h-handset", heart: "h-health", umbrella: "h-term", shield: "h-motor" };
const AREA: Record<string, string> = { vehicle: "Vehicle", home: "Home", travel: "Travel", device: "Phone", health: "Health", life: "Life" };
// Travel shares the "Home and travel" chip.
const CHIP: Record<string, string> = { travel: "home" };

export function metaFor(look: Look): Meta {
  const guess = TABLE.find(([re]) => re.test(look.name))?.[1] ?? FALLBACK;
  const { category, icon, description } = look;
  return {
    cat: category ? (CHIP[category] ?? category) : guess.cat,
    icon: icon || guess.icon,
    h: icon ? (TILE[icon] ?? "h-motor") : guess.h,
    area: category ? (AREA[category] ?? "") : guess.area,
    blurb: description || guess.blurb,
    nudge: description || guess.nudge,
  };
}

export const CATS: [string, string][] = [
  ["all", "All products"], ["vehicle", "Vehicle"], ["home", "Home and travel"], ["device", "Phone & devices"], ["health", "Health"], ["life", "Life"], ["investment", "Investments"],
];
export const AREAS = ["Vehicle", "Home", "Travel", "Health", "Life", "Phone"];
export const NUDGE_ORDER = ["Home", "Travel", "Phone", "Health", "Life", "Vehicle"];

type Plan = { id: string; name: string; description: string | null; sum_insured: string | null; benefits: string[]; exclusions: string[] };
export type Product = {
  id: string; name: string; provider: string; discount_percent: string; plans: Plan[];
  category?: string | null; icon?: string | null; description?: string | null;
};

/** A policy names its product and carries the product's category and icon. */
export const onPolicy = (p: { product: string; product_category?: string | null; product_icon?: string | null }): Look =>
  ({ name: p.product, category: p.product_category, icon: p.product_icon });
