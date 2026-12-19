// How a product looks to employees. The catalogue holds the category, icon and description (staff set them in the
// Catalogue screen); a product name is matched only as a fallback for products that have none of them.
type Meta = { cat: string; icon: string; h: string; blurb: string; nudge: string; area: string };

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
type Look = {
  name: string; category?: string | null; icon?: string | null; description?: string | null;
  category_label?: string | null; category_chip?: string | null;
};

const TILE: Record<string, string> = { car: "h-motor", home: "h-home", plane: "h-travel", handset: "h-handset", heart: "h-health", umbrella: "h-term", shield: "h-motor" };
// Only for products the API sends without a category name or chip (an older backend), and for guesses from the name.
const LEGACY_CHIP: Record<string, string> = { vehicle: "Vehicle", home: "Home and travel", travel: "Home and travel", device: "Phone & devices", health: "Health", life: "Life", investment: "Investments" };
const LEGACY_AREA: Record<string, string> = { vehicle: "Vehicle", home: "Home", travel: "Travel", device: "Phone", health: "Health", life: "Life", investment: "Investment" };
const words = (code: string) => code.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());

export function metaFor(look: Look): Meta {
  const guess = TABLE.find(([re]) => re.test(look.name))?.[1] ?? FALLBACK;
  const { category, icon, description } = look;
  return {
    // `cat` is the filter chip text and `area` the category name; staff set both in the Catalogue settings.
    cat: look.category_chip || (category ? (LEGACY_CHIP[category] ?? words(category)) : LEGACY_CHIP[guess.cat] ?? ""),
    icon: icon || guess.icon,
    h: icon ? (TILE[icon] ?? "h-motor") : guess.h,
    area: look.category_label || (category ? (LEGACY_AREA[category] ?? words(category)) : guess.area),
    blurb: description || guess.blurb,
    nudge: description || guess.nudge,
  };
}

/** Filter chips for the products on offer, in the order staff set. Products without a category sort last. */
export function chipsOf(products: Product[]): string[] {
  return orderedUnique(products, (p) => metaFor(p).cat);
}
/** Cover areas for the products on offer, in the order staff set. */
export function areasOf(products: Product[]): string[] {
  return orderedUnique(products, (p) => metaFor(p).area);
}
function orderedUnique(products: Product[], key: (p: Product) => string): string[] {
  const first = new Map<string, number>();
  for (const p of products) {
    const k = key(p);
    if (k) first.set(k, Math.min(first.get(k) ?? Infinity, p.category_order ?? 1000));
  }
  return [...first.entries()].sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0])).map(([k]) => k);
}

/** Category names and chips by category code, so a policy (which carries only the code) can be grouped like products. */
export const labelsOf = (products: Product[]) =>
  new Map(products.filter((p) => p.category).map((p) => [p.category as string, { category_label: p.category_label, category_chip: p.category_chip }]));

/** A policy names its product and carries the product's category and icon; `labels` maps category codes to their names. */
export const onPolicy = (
  p: { product: string; product_category?: string | null; product_icon?: string | null }, labels?: Map<string, Pick<Product, "category_label" | "category_chip">>,
): Look => ({
  name: p.product, category: p.product_category, icon: p.product_icon,
  category_label: p.product_category ? labels?.get(p.product_category)?.category_label : undefined,
  category_chip: p.product_category ? labels?.get(p.product_category)?.category_chip : undefined,
});

type Plan = { id: string; name: string; description: string | null; sum_insured: string | null; benefits: string[]; exclusions: string[]; buy_for_family?: boolean };
export type Product = {
  id: string; name: string; provider: string; discount_percent: string; plans: Plan[];
  category?: string | null; icon?: string | null; description?: string | null;
  category_label?: string | null; category_chip?: string | null; category_order?: number | null;
};
