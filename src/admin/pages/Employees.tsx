import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, upload } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import { useCompany } from "./CompanyGate";

type Emp = { id: string; employee_no: string; full_name: string; department: string | null; grade: string | null; status: "active" | "inactive"; work_email: string };
type Rejected = { row: number; field: string; message: string };
type Summary = { total: number; created: number; updated: number; rejected_count: number; rejected: Rejected[] };
const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.");

function AddEmployee({ companyId, onAdded }: { companyId: string; onAdded: (message: string) => void }) {
  const blank = { employee_no: "", full_name: "", cnic: "", work_email: "", mobile: "", department: "", grade: "", joining_date: "", date_of_birth: "", gender: "" };
  const [f, setF] = useState(blank);
  const [problem, setProblem] = useState("");
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ""));
    try {
      await api(`/api/companies/${companyId}/employments`, { method: "POST", body });
      onAdded(`${f.full_name.trim()} added.`);
      setF(blank);
    } catch (err) { setProblem(say(err)); }
  }
  return (
    <details className="card" style={{ marginBottom: 16 }}>
      <summary>Add an employee</summary>
      <form onSubmit={save} aria-label="Add an employee" style={{ marginTop: 12 }}>
        <ErrorBox>{problem}</ErrorBox>
        <Field label="Employee number" value={f.employee_no} onChange={set("employee_no")} required />
        <Field label="Full name" value={f.full_name} onChange={set("full_name")} required />
        <Field label="CNIC" value={f.cnic} onChange={set("cnic")} required hint="13 digits, with or without dashes" />
        <Field label="Work email" type="email" value={f.work_email} onChange={set("work_email")} required />
        <Field label="Mobile" value={f.mobile} onChange={set("mobile")} />
        <Field label="Department" value={f.department} onChange={set("department")} />
        <Field label="Grade" value={f.grade} onChange={set("grade")} />
        <Field label="Joining date" type="date" value={f.joining_date} onChange={set("joining_date")} />
        <Field label="Date of birth" type="date" value={f.date_of_birth} onChange={set("date_of_birth")} />
        <div className="field">
          <label htmlFor="emp-gender">Gender</label>
          <select id="emp-gender" value={f.gender} onChange={set("gender")}><option value="">Not stated</option><option value="male">Male</option><option value="female">Female</option></select>
        </div>
        <button className="btn">Add employee</button>
      </form>
    </details>
  );
}

function UploadEmployees({ companyId, onDone }: { companyId: string; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [result, setResult] = useState<Summary | null>(null);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true); setProblem(""); setResult(null);
    try {
      setResult(await upload<Summary>(`/api/companies/${companyId}/employments/upload`, file));
      setFile(null);
      onDone();
    } catch (err) { setProblem(say(err)); } finally { setBusy(false); }
  }
  return (
    <details className="card" style={{ marginBottom: 16 }}>
      <summary>Upload the employee list</summary>
      <form onSubmit={send} aria-label="Upload the employee list" style={{ marginTop: 12 }}>
        <p className="hint" style={{ maxWidth: "62ch" }}>
          An Excel file (.xlsx, up to 10 MB) with the headings in the first row. Required columns: employee number, full name, CNIC and work email.
          Optional: mobile, department, grade, joining date, date of birth and gender. Someone already in the list is updated, anyone new is added.
          Rows with a problem are skipped and listed below so you can fix and upload them again.
        </p>
        <ErrorBox>{problem}</ErrorBox>
        <div className="field">
          <label htmlFor="emp-file">Excel file</label>
          <input id="emp-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <button className="btn" disabled={!file || busy}>{busy ? "Uploading…" : "Upload"}</button>
      </form>
      {result && (
        <div role="status" style={{ marginTop: 12 }}>
          <p><b>{result.created}</b> added, <b>{result.updated}</b> updated, <b>{result.rejected_count}</b> skipped, out of {result.total} rows.</p>
          {result.rejected.length > 0 && (
            <div className="tw" tabIndex={0} role="region" aria-label="Skipped rows, scrolls sideways when narrow">
              <table>
                <thead><tr><th>Row</th><th>Column</th><th>Problem</th></tr></thead>
                <tbody>{result.rejected.map((r, i) => <tr key={i}><td>{r.row}</td><td>{r.field}</td><td>{r.message}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </details>
  );
}

function EditEmployee({ companyId, e, onSaved, onCancel }: { companyId: string; e: Emp; onSaved: (message: string) => void; onCancel: () => void }) {
  const [email, setEmail] = useState(e.work_email);
  const [dept, setDept] = useState(e.department ?? "");
  const [grade, setGrade] = useState(e.grade ?? "");
  const [joined, setJoined] = useState("");
  const [problem, setProblem] = useState("");
  async function save(ev: FormEvent) {
    ev.preventDefault();
    setProblem("");
    const body: Record<string, string> = {};
    if (email.trim() !== e.work_email) body.work_email = email.trim();
    if (dept.trim() !== (e.department ?? "")) body.department = dept.trim();
    if (grade.trim() !== (e.grade ?? "")) body.grade = grade.trim();
    if (joined) body.joining_date = joined;
    if (Object.keys(body).length === 0) { onCancel(); return; }
    try {
      await api(`/api/companies/${companyId}/employments/${e.id}`, { method: "PATCH", body });
      onSaved(`${e.full_name} saved.`);
    } catch (err) { setProblem(say(err)); }
  }
  return (
    <tr>
      <td colSpan={6}>
        <form onSubmit={save} aria-label={`Edit ${e.full_name}`}>
          <ErrorBox>{problem}</ErrorBox>
          <div className="row edit-row" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
            <Field label="Work email" type="email" value={email} onChange={(x) => setEmail(x.target.value)} required />
            <Field label="Department" value={dept} onChange={(x) => setDept(x.target.value)} />
            <Field label="Grade" value={grade} onChange={(x) => setGrade(x.target.value)} />
            <Field label="Joining date" type="date" value={joined} onChange={(x) => setJoined(x.target.value)} hint="Leave empty to keep it" />
            <button className="btn">Save</button>
            <button type="button" className="linkish" onClick={onCancel}>Cancel</button>
          </div>
        </form>
      </td>
    </tr>
  );
}

export function Employees() {
  const company = useCompany();
  const { can } = useSession();
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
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
      {manage && <AddEmployee companyId={company.id} onAdded={(m) => { setNote(m); reload(); }} />}
      {manage && <UploadEmployees companyId={company.id} onDone={reload} />}
      <Notice>{note}</Notice>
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
                {data.items.map((e) => editing === e.id ? (
                  <EditEmployee key={e.id} companyId={company.id} e={e} onCancel={() => setEditing(null)} onSaved={(m) => { setEditing(null); setNote(m); reload(); }} />
                ) : (
                  <tr key={e.id}>
                    <td>{e.employee_no}</td><td>{e.full_name}</td><td>{e.department}</td><td>{e.grade}</td>
                    <td>{e.status === "active" ? "Active" : "Left"}</td>
                    {manage && (
                      <td>
                        {e.status === "active" && removing !== e.id && <button className="linkish" aria-label={`Edit ${e.full_name}`} onClick={() => setEditing(e.id)}>Edit</button>}{" "}
                        {e.status === "active" && (removing === e.id ? (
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
