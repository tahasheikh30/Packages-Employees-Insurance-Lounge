import { RankedBars } from "../charts/RankedBars";
import { isoDay, shortNumber } from "../../shared/format";
import type { Figure, Sections } from "./types";

type Book = Sections["policies"];

/** Figures about a set of policies. The insurer and the employer both read these, each about their own. */
export const bookFigures = (book: Book): Figure[] => [
  { label: "Active policies", value: book.active.toLocaleString("en-PK"), to: "/policies?status=active" },
  { label: "Yearly premium", value: `PKR ${shortNumber(Number(book.annual_premium))}`, note: "Active policies, before taxes and fees" },
  { label: "Ending in 30 days", value: String(book.ending_soon), note: "Employees have been reminded", to: `/policies?status=active&dates=ends&from=${isoDay()}&to=${isoDay(30)}` },
];

export function ProductBars({ products }: { products: Book["products"] }) {
  return <RankedBars title="Active policies by product" empty="No active policies yet." head={["Product", "Policies"]}
    bars={products.map((p) => ({ name: p.name, value: p.policies }))} />;
}
