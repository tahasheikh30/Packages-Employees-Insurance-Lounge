import { useState } from "react";
import type { FormEvent } from "react";
import { api, errorText } from "../../shared/api";
import { words } from "../../shared/format";
import { ErrorBox } from "../../shared/ui";
import { TableFrame } from "../ui/TableFrame";
import { rateColumns, ratesFromRows, rowsFromRates } from "./model";
import type { PlanRecord, RateRow, Strategy } from "./model";

export function RateTable({ plan, strategy, manage, onSaved }: { plan: PlanRecord; strategy: Strategy; manage: boolean; onSaved: (p: PlanRecord, message: string) => void }) {
  const columns = rateColumns(strategy.rate_shape, plan.terms);
  const [rows, setRows] = useState<RateRow[]>(() => rowsFromRates(columns, plan.rates));
  const [problem, setProblem] = useState("");
  const percent = strategy.rate_method === "percent_of_value";
  const cell = (i: number, c: number, value: string) => setRows(rows.map((r, j) => (j === i ? { ...r, cells: r.cells.map((x, k) => (k === c ? value : x)) } : r)));

  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try {
      const saved = await api<PlanRecord>(`/api/underwriting/plans/${plan.id}/rates`, {
        method: "PUT", body: { rates: ratesFromRows(strategy.rate_method, columns, plan.terms, rows) },
      });
      onSaved(saved, "Rates saved.");
    } catch (err) { setProblem(errorText(err)); }
  }
  return (
    <form className="cat-section stack" onSubmit={save} aria-labelledby="rates-h">
      <h2 id="rates-h">Rates</h2>
      <p className="hint">
        {percent ? "Each row is a percentage of the insured value. " : "Each row is a fixed amount in PKR. "}
        Saving replaces the whole table. The columns follow the saved plan, so save the plan first after changing its questions.
        {strategy.rate_shape === "pricing_keys" && " Leave an answer on Any to match whatever the employee chooses; the most specific row wins."}
      </p>
      <ErrorBox>{problem}</ErrorBox>
      {plan.rates.length === 0 && rows.length === 0 && <p>No rates yet. Employees cannot buy this plan until it has rates.</p>}
      <TableFrame label="Rates">
        <thead><tr>{columns.map((c) => <th key={c.key}>{words(c.label)}</th>)}<th>{percent ? "Rate (%)" : "Amount (PKR)"}</th><th><span className="sr-only">Remove</span></th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c, k) => (
                <td key={c.key}>
                  {c.choices ? (
                    <select aria-label={`${words(c.label)}, row ${i + 1}`} value={r.cells[k]} onChange={(e) => cell(i, k, e.target.value)} disabled={!manage}>
                      {c.choices.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : (
                    <input aria-label={`${words(c.label)}, row ${i + 1}`} type={c.number ? "number" : "text"} min={c.number ? 0 : undefined} value={r.cells[k]} onChange={(e) => cell(i, k, e.target.value)} disabled={!manage} />
                  )}
                </td>
              ))}
              <td><input aria-label={`${percent ? "Rate" : "Amount"}, row ${i + 1}`} inputMode="decimal" value={r.amount} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} disabled={!manage} required /></td>
              <td>{manage && <button type="button" className="btn ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove row {i + 1}</button>}</td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
      {manage && (
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => setRows([...rows, { cells: columns.map(() => ""), amount: "" }])}>Add a row</button>
          <button className="btn pri" disabled={rows.length === 0}>Save rates</button>
        </div>
      )}
    </form>
  );
}
