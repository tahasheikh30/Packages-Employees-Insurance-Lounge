import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { useCompany } from "./CompanyGate";

type Emp = { id: string; employee_no: string; full_name: string; department: string | null; grade: string | null; is_active: boolean; work_email: string };

export function Employees() {
  const company = useCompany();
  const { can } = useSession();
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const path = `/api/companies/${company.id}/employments?limit=50&offset=0${applied ? `&q=${encodeURIComponent(applied)}` : ""}`;
  const { data, error, reload } = useLoad<{ total: number; items: Emp[] }>(path);
  const manage = can("employment.manage", company.id);

  async function remove(id: string) {
    setRemoving(null);
    setProblem("");
    try {
      await api(`/api/companies/${company.id}/employments/${id}/deactivate`, { method: "POST" });
      reload();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }

  return (
    <>
      <h1>Employees</h1>
      <form className="row" onSubmit={(e: FormEvent) => { e.preventDefault(); setApplied(q.trim()); }} role="search">
        <div className="field" style={{ flex: 1, margin: 0 }}>
          <label htmlFor="emp-q">Search by name or employee number</label>
          <input id="emp-q" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="btn">Search</button>
      </form>
      <ErrorBox>{error || problem}</ErrorBox>
      {data && (
        <>
          <p className="hint">Showing {data.items.length} of {data.total}</p>
          <div className="tw" tabIndex={0} role="region" aria-label="Table, scrolls sideways when narrow">
            <table>
              <thead><tr><th>No.</th><th>Name</th><th>Department</th><th>Grade</th><th>Status</th>{manage && <th><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody>
                {data.items.map((e) => (
                  <tr key={e.id}>
                    <td>{e.employee_no}</td><td>{e.full_name}</td><td>{e.department}</td><td>{e.grade}</td>
                    <td>{e.is_active ? "Active" : "Left"}</td>
                    {manage && (
                      <td>
                        {e.is_active && (removing === e.id ? (
                          <span className="row">
                            <button className="btn" onClick={() => void remove(e.id)}>Yes, remove</button>
                            <button className="linkish" onClick={() => setRemoving(null)}>Keep</button>
                          </span>
                        ) : (
                          <button className="linkish" aria-label={`Remove ${e.full_name}`} onClick={() => setRemoving(e.id)}>Remove</button>
                        ))}
                      </td>
                    )}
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
