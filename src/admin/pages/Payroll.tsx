import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, downloadFile } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { day, money } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import { useCompany } from "./CompanyGate";
import { MonthPicker } from "./MonthPicker";
import { thisMonth } from "./Deductions";

type Format = { id: string; name: string; is_active: boolean };
type Export = { id: string; period: string; row_count: number; total_amount: string; format: string; filename: string; created_at: string };

export function Payroll({ defaultPeriod = thisMonth(), onDownload = downloadFile }: { defaultPeriod?: string; onDownload?: (path: string, name: string) => Promise<void> | void }) {
  const company = useCompany();
  const { can } = useSession();
  const base = `/api/companies/${company.id}`;
  const canExport = can("payroll.export", company.id);
  const canSeeFormats = canExport && can("payroll.format_read", company.id);
  const exps = useLoad<{ total: number; items: Export[] }>(canExport ? `${base}/payroll-exports?limit=50&offset=0` : null);
  const fmts = useLoad<Format[]>(canSeeFormats ? `${base}/payroll-formats` : null);
  const [period, setPeriod] = useState(defaultPeriod);
  const [format, setFormat] = useState("");
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const key = useRef(crypto.randomUUID());

  async function generate(e: FormEvent) {
    e.preventDefault();
    setProblem(""); setNote("");
    try {
      await api(`${base}/payroll-exports`, { method: "POST", body: { period, format_id: format }, idempotent: key.current });
      key.current = crypto.randomUUID();
      setNote("The deduction file is ready.");
      exps.reload();
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : "Something went wrong.");
    }
  }
  const get = async (x: Export) => {
    try { await onDownload(`${base}/payroll-exports/${x.id}/download`, x.filename); }
    catch (err) { setProblem(err instanceof ApiError ? err.message : "The download failed."); }
  };

  if (!canExport) {
    return (
      <>
        <h1>Payroll files</h1>
        <p>This account cannot generate payroll files for {company.name}. Choose another company, or ask an administrator for access.</p>
      </>
    );
  }
  return (
    <>
      <h1>Payroll files</h1>
      <ErrorBox>{problem || exps.error}</ErrorBox>
      <Notice>{note}</Notice>
      <form className="card" onSubmit={generate}>
        <h2>Generate a deduction file</h2>
        <MonthPicker value={period} onChange={setPeriod} />
        <div className="field">
          <label htmlFor="pf">File format</label>
          <select id="pf" value={format} onChange={(e) => setFormat(e.target.value)} required>
            <option value="">Choose a format</option>
            {fmts.data?.filter((f) => f.is_active).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>
        <p className="hint">Only approved deductions go into the file. Approve the month first.</p>
        <button className="btn">Generate file</button>
      </form>
      <h2 style={{ marginTop: 24 }}>Earlier files</h2>
      {exps.data?.items.length === 0 && <p>No files yet.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {exps.data?.items.map((x) => (
          <li key={x.id} className="card row" style={{ marginBottom: 8 }}>
            <span><strong>{x.filename}</strong><br /><span className="hint">{x.period} · {x.row_count} rows · {money(x.total_amount)} · {day(x.created_at.slice(0, 10))}</span></span>
            <button className="btn ghost" onClick={() => void get(x)} aria-label={`Download ${x.filename}`}>Download</button>
          </li>
        ))}
      </ul>
    </>
  );
}
