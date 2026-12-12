import { useState } from "react";
import { Link } from "react-router-dom";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";

type Item = { id: string; status: string; product: string; plan: string; company: string; employee_name: string; employee_no: string; premium_net: string; frequency: string; submitted_at: string };
const STATUSES = ["submitted", "in_review", "info_requested", "approved", "issued", "rejected", "withdrawn"];

export function ReviewQueue() {
  const [status, setStatus] = useState("");
  const { data, error } = useLoad<{ total: number; items: Item[] }>(
    `/api/underwriting/applications?limit=50&offset=0${status ? `&status=${status}` : ""}`,
  );
  return (
    <>
      <h1>Requests</h1>
      <div className="field" style={{ maxWidth: 260 }}>
        <label htmlFor="st">Status</label>
        <select id="st" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Waiting for action</option>
          {STATUSES.map((s) => <option key={s} value={s}>{words(s)}</option>)}
        </select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {data && (
        <>
          <p className="hint">Showing {data.items.length} of {data.total}</p>
          <div className="tw" tabIndex={0} role="region" aria-label="Table, scrolls sideways when narrow">
            <table>
              <thead><tr><th>No.</th><th>Employee</th><th>Company</th><th>Product</th><th>Premium</th><th>Status</th><th>Sent</th></tr></thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td>{a.employee_no}</td>
                    <td><Link to={`/applications/${a.id}`}>{a.employee_name}</Link></td>
                    <td>{a.company}</td><td>{a.product}, {a.plan}</td>
                    <td>{money(a.premium_net)} {words(a.frequency).toLowerCase()}</td>
                    <td>{words(a.status)}</td><td>{day(a.submitted_at.slice(0, 10))}</td>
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
