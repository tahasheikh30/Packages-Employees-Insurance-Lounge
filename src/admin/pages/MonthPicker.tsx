import { useId } from "react";

export const shiftMonth = (p: string, by: number) => {
  const d = new Date(`${p}-01T00:00:00`);
  d.setMonth(d.getMonth() + by);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/** A month field with previous and next buttons, shared by the deductions and payroll pages. */
export function MonthPicker({ value, onChange }: { value: string; onChange: (period: string) => void }) {
  const id = useId();
  return (
    <div className="row" style={{ justifyContent: "flex-start", alignItems: "flex-end", marginBottom: 12 }}>
      <div className="field" style={{ maxWidth: 220, margin: 0 }}>
        <label htmlFor={id}>Month</label>
        <input id={id} type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
      </div>
      <button type="button" className="btn ghost" onClick={() => onChange(shiftMonth(value, -1))}>Previous month</button>
      <button type="button" className="btn ghost" onClick={() => onChange(shiftMonth(value, 1))}>Next month</button>
    </div>
  );
}
