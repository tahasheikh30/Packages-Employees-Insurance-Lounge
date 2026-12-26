/** Whole rupees as they are, anything else to the paisa: "PKR 7,862.50", never "PKR 7,862.5". */
export const money = (amount: string | number) =>
  `PKR ${Number(amount).toLocaleString("en-PK", { minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2, maximumFractionDigits: 2 })}`;

export const day = (iso: string | null | undefined) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export const words = (s: string) => s === "imei" ? "IMEI" : s === "make_model" ? "Car model" : s === "car_company" ? "Car company" : s.replace(/_no$/, " number").replace(/[_-]/g, " ").replace(/^./, (c) => c.toUpperCase());

/** "igi-life" becomes "IGI Life": the catalogue sends provider codes, people read names. */
export const providerName = (code: string) =>
  code.split("-").map((w) => (w.toLowerCase() === "igi" ? "IGI" : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");

/** 4,210,000 becomes "4.2M", for figures read at a glance. */
export const shortNumber = (n: number) => n.toLocaleString("en", { notation: "compact", maximumFractionDigits: 1 });

/** A month sent as "2026-12", in words. */
export const monthName = (month: string) => new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

/** The local calendar day as the API writes it, `days` from now. */
export const isoDay = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Whole days from now until a date; negative once it has passed. */
export const daysUntil = (iso: string | null) => (iso ? Math.round((new Date(iso).getTime() - Date.now()) / 86400000) : null);

/** A moment: "26 Dec 2026, 23:58". */
export const dateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "");

/** A name as a code: "Home and travel" becomes "home-and-travel". */
export const slug = (name: string, longest: number) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, longest);
