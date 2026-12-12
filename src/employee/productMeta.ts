// Presentation details for a product, chosen from its name. The catalogue API holds the business data.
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

export const metaFor = (name: string): Meta => TABLE.find(([re]) => re.test(name))?.[1] ?? FALLBACK;

export const CATS: [string, string][] = [
  ["all", "All products"], ["vehicle", "Vehicle"], ["home", "Home and travel"], ["device", "Phone & devices"], ["health", "Health"], ["life", "Life"],
];
export const AREAS = ["Vehicle", "Home", "Travel", "Health", "Life", "Phone"];
export const NUDGE_ORDER = ["Home", "Travel", "Phone", "Health", "Life", "Vehicle"];

export type Plan = { id: string; name: string; description: string | null; sum_insured: string | null; benefits: string[]; exclusions: string[] };
export type Product = { id: string; name: string; provider: string; discount_percent: string; plans: Plan[] };
