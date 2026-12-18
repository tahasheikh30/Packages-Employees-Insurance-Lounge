export const money = (amount: string | number) =>
  `PKR ${Number(amount).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

export const day = (iso: string | null | undefined) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export const words = (s: string) => s === "imei" ? "IMEI" : s === "make_model" ? "Car model" : s === "car_company" ? "Car company" : s.replace(/_no$/, " number").replace(/[_-]/g, " ").replace(/^./, (c) => c.toUpperCase());

/** "igi-life" becomes "IGI Life": the catalogue sends provider codes, people read names. */
export const providerName = (code: string) =>
  code.split("-").map((w) => (w.toLowerCase() === "igi" ? "IGI" : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
