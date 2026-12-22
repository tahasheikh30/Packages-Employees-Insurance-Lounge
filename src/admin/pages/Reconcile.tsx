import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { useCompany } from "./CompanyGate";
import { MonthPicker } from "./MonthPicker";
import { thisMonth } from "./Deductions";
import { TableFrame } from "../ui/TableFrame";
import { PageHead } from "../ui/PageHead";

type Row = { employee_no: string; employee_name: string; policy_number: string; product: string; amount: string; status: string };
type Outcome = "deducted" | "failed" | "";
type Report = {
  period: string; deducted: number; failed: number; amount_deducted: string; amount_failed: string; remaining_approved: number;
  skipped: { row: number; reason: string }[];
};
const key = (employeeNo: string, policyNumber: string) => `${employeeNo}\u0000${policyNumber}`;
const REASON: Record<string, string> = { duplicate: "listed twice", not_approved: "was not approved, or is already settled", not_found: "no such deduction in this month" };

/** Reads "employee number, policy number, deducted or failed" lines, with or without a heading row. */
export function parseOutcomes(text: string): { found: Map<string, Outcome>; ignored: number } {
  const found = new Map<string, Outcome>();
  let ignored = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [emp, pol, out] = line.split(/[,;\t]/).map((x) => x.trim().replace(/^"|"$/g, ""));
    const outcome = out?.toLowerCase();
    if (emp && pol && (outcome === "deducted" || outcome === "failed")) found.set(key(emp, pol), outcome);
    else if (!/employee/i.test(line)) ignored += 1;
  }
  return { found, ignored };
}

export function Reconcile({ defaultPeriod = thisMonth() }: { defaultPeriod?: string }) {
  const company = useCompany();
  const [params] = useSearchParams();
  const [period, setPeriod] = useState(params.get("month") ?? defaultPeriod);
  const [picked, setPicked] = useState<Record<string, Outcome>>({});
  const [problem, setProblem] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [fileNote, setFileNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, error, reload } = useLoad<{ items: Row[] }>(`/api/companies/${company.id}/deductions?period=${period}&limit=500&offset=0`);
  const approved = (data?.items ?? []).filter((r) => r.status === "approved");
  const chosen = approved.filter((r) => picked[key(r.employee_no, r.policy_number)]);

  function all(outcome: Outcome) {
    setPicked(Object.fromEntries(approved.map((r) => [key(r.employee_no, r.policy_number), outcome])));
  }
  async function readFile(file: File | undefined) {
    if (!file) return;
    const { found, ignored } = parseOutcomes(await file.text());
    const next: Record<string, Outcome> = { ...picked };
    let matched = 0;
    for (const r of approved) {
      const o = found.get(key(r.employee_no, r.policy_number));
      if (o) { next[key(r.employee_no, r.policy_number)] = o; matched += 1; }
    }
    setPicked(next);
    setFileNote(`${matched} of ${found.size} lines in the file matched an approved deduction${ignored ? `, ${ignored} lines were not understood` : ""}.`);
  }
  async function send() {
    setProblem(""); setBusy(true);
    try {
      const results = chosen.map((r) => ({ employee_no: r.employee_no, policy_number: r.policy_number, outcome: picked[key(r.employee_no, r.policy_number)] }));
      setReport(await api<Report>(`/api/companies/${company.id}/deductions/reconcile`, { method: "POST", body: { period, results }, idempotent: true }));
      setPicked({}); setFileNote(""); reload();
    } catch (e) { setProblem(e instanceof ApiError ? e.message : "Something went wrong."); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHead title="Reconcile deductions" intro="After payroll runs, record what it did with each approved deduction: taken from salary, or could not be taken. Pick them below, or upload the payroll result as a CSV with the columns employee number, policy number and deducted or failed." />
      <MonthPicker value={period} onChange={(p) => { setPeriod(p); setPicked({}); setReport(null); setFileNote(""); }} />
      <ErrorBox>{error || problem}</ErrorBox>
      {report && (
        <div role="status" className="notice">
          <p>Recorded {report.deducted} deducted ({money(report.amount_deducted)}) and {report.failed} failed ({money(report.amount_failed)}). {report.remaining_approved} approved deductions are still waiting for a result.</p>
          {report.skipped.length > 0 && (
            <ul>{report.skipped.map((s) => <li key={s.row}>Row {s.row}: {REASON[s.reason] ?? s.reason}</li>)}</ul>
          )}
        </div>
      )}
      {data && approved.length === 0 && <p className="hint">Nothing is waiting for a payroll result in this month. Deductions appear here once they are approved.</p>}
      {approved.length > 0 && (
        <>
          <div className="row" style={{ justifyContent: "flex-start", alignItems: "flex-end", flexWrap: "wrap" }}>
            <button type="button" className="btn ghost" onClick={() => all("deducted")}>Mark all deducted</button>
            <button type="button" className="btn ghost" onClick={() => all("")}>Clear</button>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="rec-file">Payroll result file (CSV)</label>
              <input id="rec-file" type="file" accept=".csv,text/csv,text/plain" onChange={(e) => void readFile(e.target.files?.[0])} />
            </div>
          </div>
          {fileNote && <p role="status" className="hint">{fileNote}</p>}
          <TableFrame>
            <thead><tr><th>No.</th><th>Name</th><th>Policy</th><th>Product</th><th className="r">Amount</th><th>Result</th></tr></thead>
            <tbody>
              {approved.map((r) => {
                const k = key(r.employee_no, r.policy_number);
                return (
                  <tr key={k}>
                    <td>{r.employee_no}</td><td>{r.employee_name}</td><td>{r.policy_number}</td><td>{r.product}</td><td className="r num">{money(r.amount)}</td>
                    <td>
                      <select aria-label={`Result for ${r.employee_name}, ${r.policy_number}`} value={picked[k] ?? ""} onChange={(e) => setPicked({ ...picked, [k]: e.target.value as Outcome })}>
                        <option value="">No result yet</option><option value="deducted">{words("deducted")}</option><option value="failed">{words("failed")}</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableFrame>
          <div style={{ marginTop: 12 }}><button className="btn pri" disabled={chosen.length === 0 || busy} onClick={() => void send()}>Record {chosen.length} results</button></div>
        </>
      )}
    </>
  );
}
