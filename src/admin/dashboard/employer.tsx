import { MonthColumns } from "../charts/MonthColumns";
import type { Series } from "../charts/ChartPanel";
import { RankedBars } from "../charts/RankedBars";
import { money, monthName } from "../../shared/format";
import { bookFigures, ProductBars } from "./book";
import type { Sections, SectionView, Task } from "./types";

export const cover: SectionView<Sections["cover"]> = {
  figures: (c) => [
    { label: "Employees with cover", value: `${c.covered} of ${c.employees}`, note: c.employees ? `${Math.round((c.covered / c.employees) * 100)}% have at least one policy` : undefined },
    ...bookFigures(c),
  ],
  Charts: ({ section: c }) => (
    <>
      <RankedBars title={`Employees with cover, by ${c.grouped_by}`} empty="No employees yet." head={[c.grouped_by === "company" ? "Company" : "Department", "With cover", "Employees"]}
        bars={c.groups.map((g) => ({ name: g.name, value: g.covered, of: g.employees }))} />
      <ProductBars products={c.products} />
    </>
  ),
};

/** The road of a deduction, darkest when the money has been taken. */
const STEPS: (Series & { status: string })[] = [
  { status: "deducted", name: "Deducted", tone: "high" },
  { status: "approved", name: "Approved", tone: "mid" },
  { status: "scheduled", name: "Not yet approved", tone: "low" },
  { status: "failed", name: "Failed", tone: "bad" },
];

type Months = Sections["deductions"]["months"];
const amount = (m: Months[number], status: string) => Number(m.by_status[status]?.amount ?? 0);
const inMonth = (m: Months[number], status: string, what: [string, string], to: string): Task => {
  const { count = 0, amount: total = "0" } = m.by_status[status] ?? {};
  return { count, what: `${count === 1 ? what[0] : what[1]} ${monthName(m.month)}`, detail: money(total), to: `${to}?month=${m.month}` };
};

export const deductions: SectionView<Sections["deductions"]> = {
  tasks: ({ months }, can) => months.flatMap((m, i) => [
    ...(can("deduction.approve") ? [inMonth(m, "scheduled", ["deduction to approve for", "deductions to approve for"], "/deductions")] : []),
    // Payroll answers after the month has run, so the current month is not late yet.
    ...(can("deduction.reconcile") && i < months.length - 1 ? [inMonth(m, "approved", ["payroll result to record for", "payroll results to record for"], "/reconcile")] : []),
  ]),
  figures: ({ months }) => {
    const now = months[months.length - 1];
    return [{ label: "Deductions this month", value: money(Math.round(STEPS.reduce((sum, s) => sum + amount(now, s.status), 0))) }];
  },
  Charts: ({ section }) => (
    <MonthColumns wide title="Payroll deductions by month" note="In rupees, by how far each deduction has got." empty="No deductions in the last six months." stacked
      series={STEPS} format={(n) => money(n)} months={section.months.map((m) => ({ month: m.month, values: STEPS.map((s) => amount(m, s.status)) }))} />
  ),
};
