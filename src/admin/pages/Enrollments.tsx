import { useState } from "react";
import type { FormEvent } from "react";
import { money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { useCompany } from "./CompanyGate";

type Item = {
  application_id: string; employee_name: string; employee_no: string; department: string | null; product: string; plan: string;
  application_status: string; policy_number: string | null; policy_status: string | null; premium_net: string; frequency: string;
  instalment_amount: string; members_count: number;
};
const PAGE = 50;

export function Enrollments() {
  const company = useCompany();
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [offset, setOffset] = useState(0);
  const path = `/api/companies/${company.id}/enrollments?limit=${PAGE}&offset=${offset}${applied ? `&q=${encodeURIComponent(applied)}` : ""}`;
  const { data, error } = useLoad<{ total: number; items: Item[] }>(path);

  return (
    <>
      <h1>Enrollments</h1>
      <p className="hint" style={{ maxWidth: "62ch" }}>Who has enrolled in which cover, and what it costs through payroll. Medical details are never shown here.</p>
      <form className="row search-row" onSubmit={(e: FormEvent) => { e.preventDefault(); setOffset(0); setApplied(q.trim()); }} role="search">
        <div className="field" style={{ flex: 1, margin: 0 }}>
          <label htmlFor="enr-q">Search by name, employee number or policy number</label>
          <input id="enr-q" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn">Search</button>
      </form>
      <ErrorBox>{error}</ErrorBox>
      {data && (
        <>
          <p className="hint">{data.total === 0 ? "No enrollments match." : `Showing ${offset + 1} to ${offset + data.items.length} of ${data.total}`}</p>
          {data.items.length > 0 && (
            <div className="tw" tabIndex={0} role="region" aria-label="Table, scrolls sideways when narrow">
              <table>
                <thead><tr><th>No.</th><th>Name</th><th>Department</th><th>Cover</th><th>Policy</th><th>Status</th><th>Premium</th><th>Per deduction</th><th>People covered</th></tr></thead>
                <tbody>
                  {data.items.map((r) => (
                    <tr key={r.application_id}>
                      <td>{r.employee_no}</td><td>{r.employee_name}</td><td>{r.department}</td>
                      <td>{r.product}, {r.plan}</td><td>{r.policy_number ?? "Not issued yet"}</td>
                      <td>{words(r.policy_status ?? r.application_status)}</td>
                      <td>{money(r.premium_net)} {words(r.frequency).toLowerCase()}</td><td>{money(r.instalment_amount)}</td><td>{r.members_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="row" style={{ justifyContent: "flex-start" }}>
            <button className="btn ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous page</button>
            <button className="btn ghost" disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>Next page</button>
          </div>
        </>
      )}
    </>
  );
}
