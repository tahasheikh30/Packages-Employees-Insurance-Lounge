export const money = (amount: string | number) =>
  `PKR ${Number(amount).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

export const day = (iso: string | null | undefined) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export const words = (s: string) => s.replace(/[_-]/g, " ").replace(/^./, (c) => c.toUpperCase());
