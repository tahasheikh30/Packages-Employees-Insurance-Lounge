import { useState } from "react";
import { api, ApiError, downloadFile } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { day, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";

type Claim = {
  id: string; reference: string; status: string; claim_type: string; incident_date: string; description: string | null; review_note: string | null;
  policy_number: string; product: string; plan: string; employee_name: string; employee_no: string; employee_mobile: string | null;
  company: string; documents_count: number;
  documents?: { id: string; filename: string }[];
};
type Download = (path: string, name: string) => Promise<void> | void;

/** Same moves the server allows; the server still decides. */
const NEXT: Record<string, string[]> = {
  intimated: ["documents_requested", "under_review", "rejected"],
  documents_requested: ["under_review", "rejected", "closed"],
  under_review: ["documents_requested", "approved", "rejected"],
  approved: ["settled", "closed"],
  rejected: ["closed"],
  settled: ["closed"],
  closed: [],
};
const NEEDS_NOTE = ["documents_requested", "rejected"];

function Card({ c, reload, canProcess, onDownload }: { c: Claim; reload: () => void; canProcess: boolean; onDownload: Download }) {
  const [target, setTarget] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");

  async function move(status: string, text: string) {
    setProblem("");
    if (NEEDS_NOTE.includes(status) && text.trim().length < 3) return setProblem("Please write a note for the employee.");
    try {
      await api(`/api/underwriting/claims/${c.id}/status`, { method: "POST", body: text.trim() ? { status, note: text.trim() } : { status } });
      setTarget(null); setNote(""); reload();
    } catch (e) { setProblem(e instanceof ApiError ? e.message : "Something went wrong."); }
  }
  const pick = (status: string) => (NEEDS_NOTE.includes(status) ? setTarget(status) : void move(status, ""));

  return (
    <article className="card stack" aria-label={c.reference}>
      <div className="row"><h2>{c.reference}</h2><span className="pill">{words(c.status)}</span></div>
      <p>{c.claim_type} · {c.product}, {c.plan} · policy {c.policy_number}</p>
      <p>{c.employee_name} ({c.employee_no}), {c.company}{c.employee_mobile && ` · ${c.employee_mobile}`}</p>
      <p className="hint">Incident {day(c.incident_date)} · {c.documents_count} {c.documents_count === 1 ? "document" : "documents"}</p>
      {c.description && <p>{c.description}</p>}
      {(c.documents?.length ?? 0) > 0 && (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {c.documents!.map((d) => (
            <li key={d.id}>
              <button className="linkish" aria-label={`Download ${d.filename}`}
                onClick={() => { setProblem(""); Promise.resolve(onDownload(`/api/underwriting/claims/${c.id}/documents/${d.id}`, d.filename)).catch((e) => setProblem(e instanceof ApiError ? e.message : "The download failed.")); }}>
                {d.filename}
              </button>
            </li>
          ))}
        </ul>
      )}
      {c.review_note && <p className="hint">Last note: {c.review_note}</p>}
      <ErrorBox>{problem}</ErrorBox>
      {canProcess && target ? (
        <form onSubmit={(e) => { e.preventDefault(); void move(target, note); }}>
          <div className="field">
            <label htmlFor={`n-${c.id}`}>Note to the employee</label>
            <textarea id={`n-${c.id}`} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="row"><button className="btn">Confirm {words(target).toLowerCase()}</button>
            <button type="button" className="linkish" onClick={() => setTarget(null)}>Cancel</button></div>
        </form>
      ) : canProcess ? (
        <div className="row" style={{ justifyContent: "flex-start" }}>
          {NEXT[c.status]?.map((s) => <button key={s} className="btn ghost" onClick={() => pick(s)}>Move to {words(s).toLowerCase()}</button>)}
        </div>
      ) : null}
    </article>
  );
}

export function ClaimsDesk({ onDownload = downloadFile }: { onDownload?: Download } = {}) {
  const { can } = useSession();
  const { data, error, reload } = useLoad<{ total: number; items: Claim[] }>("/api/underwriting/claims?limit=50&offset=0");
  return (
    <>
      <h1>Claims</h1>
      <ErrorBox>{error}</ErrorBox>
      {data?.items.length === 0 && <p>No claims are waiting.</p>}
      <div className="grid">{data?.items.map((c) => <Card key={c.id} c={c} reload={reload} canProcess={can("claim.process")} onDownload={onDownload} />)}</div>
    </>
  );
}
