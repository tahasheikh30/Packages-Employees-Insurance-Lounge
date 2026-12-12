import { useState } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import { useCompany } from "./CompanyGate";
import { MonthPicker } from "./MonthPicker";

type Row = { employee_no: string; employee_name: string; policy_number: string; product: string; amount: string; status: string };
type Result = { period: string; total: number; amount_total: string; by_status: Record<string, number>; items: Row[] };

export const thisMonth = () => new Date().toISOString().slice(0, 7);
export const monthName = (p: string) => new Date(`${p}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export function Deductions({ defaultPeriod = thisMonth() }: { defaultPeriod?: string }) {
  const company = useCompany();
  const { can } = useSession();
  const [period, setPeriod] = useState(defaultPeriod);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const { data, error, reload } = useLoad<Result>(`/api/companies/${company.id}/deductions?period=${period}&limit=200&offset=0`);
  const waiting = data?.by_status.scheduled ?? 0;

  async function approve() {
    setConfirm(false);
    setProblem("");
    try {
      const r = await api<{ approved: number; amount_total: string }>(`/api/companies/${company.id}/deductions/approve`, {
        method: "POST", body: { period }, idempotent: true,
      });
      setNote(`Approved ${r.approved} deductions, ${money(r.amount_total)} in total.`);
      reload();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }

  return (
    <>
      <h1>Deductions</h1>
      <MonthPicker value={period} onChange={(p) => { setPeriod(p); setNote(""); }} />
      <ErrorBox>{error || problem}</ErrorBox>
      <Notice>{note}</Notice>
      {data && (
        <>
          {data.total === 0 && <p className="hint">Nothing is scheduled for {monthName(period)}. A new policy starts deducting the month after it is issued.</p>}
          <p>{data.total} deductions, {money(data.amount_total)}. {Object.entries(data.by_status).map(([s, n]) => `${n} ${words(s).toLowerCase()}`).join(", ")}</p>
          {can("deduction.approve", company.id) && waiting > 0 && (
            confirm ? (
              <div className="row">
                <span>Approve {waiting} scheduled deductions for {monthName(period)}?</span>
                <button className="btn" onClick={() => void approve()}>Yes, approve</button>
                <button className="linkish" onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            ) : (
              <button className="btn" onClick={() => setConfirm(true)}>Approve {monthName(period)}</button>
            )
          )}
          <div className="tw" tabIndex={0} role="region" aria-label="Table, scrolls sideways when narrow">
            <table>
              <thead><tr><th>No.</th><th>Name</th><th>Policy</th><th>Product</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={`${r.employee_no}-${r.policy_number}`}>
                    <td>{r.employee_no}</td><td>{r.employee_name}</td><td>{r.policy_number}</td><td>{r.product}</td>
                    <td>{money(r.amount)}</td><td>{words(r.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
