import { useState } from "react";
import { api, ApiError, downloadFile } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { day, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Pager } from "../ui/Pager";
import { Segments } from "../ui/Segments";
import { Status } from "../ui/Status";

type Doc = { kind: string; filename: string; mime_type: string; size_bytes: number };
type Request = {
  id: string; status: string; review_note: string | null; created_at: string;
  employee: { full_name: string; employee_no: string; company_name: string; work_email: string; mobile: string | null; cnic_last4: string };
  documents: Doc[];
};
type Download = (path: string, name: string) => Promise<void> | void;

const LABEL: Record<string, string> = { cnic_front: "CNIC front", cnic_back: "CNIC back", cheque_leaf: "Cheque leaf" };
/** The same moves the server allows; the server still decides. */
const NEXT: Record<string, string[]> = { submitted: ["in_progress", "rejected"], in_progress: ["opened", "rejected"], opened: [], rejected: [] };
const MOVE: Record<string, string> = { in_progress: "Start working on it", opened: "Mark account opened", rejected: "Do not accept" };
const STATUS: Record<string, string> = { submitted: "Received", in_progress: "In progress", opened: "Account opened", rejected: "Not accepted" };
const SHOW = [{ value: "", label: "Open requests" }, { value: "opened", label: "Accounts opened" }, { value: "rejected", label: "Not accepted" }];
const PAGE = 50;

function Card({ r, reload, canProcess, onDownload }: { r: Request; reload: () => void; canProcess: boolean; onDownload: Download }) {
  const [target, setTarget] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const e = r.employee;

  async function move(status: string, text: string) {
    setProblem("");
    if (status === "rejected" && text.trim().length < 3) return setProblem("Please write the reason for the employee.");
    try {
      await api(`/api/securities-desk/requests/${r.id}/status`, { method: "POST", body: text.trim() ? { status, note: text.trim() } : { status } });
      setTarget(null); setNote(""); reload();
    } catch (err) { setProblem(err instanceof ApiError ? err.message : "Something went wrong."); }
  }
  const pick = (status: string) => (status === "rejected" ? setTarget(status) : void move(status, ""));
  const open = (d: Doc) => {
    setProblem("");
    Promise.resolve(onDownload(`/api/securities-desk/requests/${r.id}/pictures/${d.kind}`, d.filename))
      .catch((err) => setProblem(err instanceof ApiError ? err.message : "The download failed."));
  };

  return (
    <article className="card desk-card" aria-label={`${e.full_name} (${e.employee_no})`}>
      <div className="desk-head"><h2>{e.full_name}</h2><Status value={r.status} label={STATUS[r.status]} /></div>
      <p>{e.employee_no}, {e.company_name}, CNIC ending {e.cnic_last4}</p>
      <p>{e.work_email}{e.mobile && `, ${e.mobile}`}</p>
      <p className="hint">Sent {day(r.created_at.slice(0, 10))}</p>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {r.documents.map((d) => (
          <li key={d.kind}>
            <button className="linkish" aria-label={`Open ${LABEL[d.kind] ?? words(d.kind)}`} onClick={() => open(d)}>
              {LABEL[d.kind] ?? words(d.kind)}
            </button>
            <span className="hint"> {d.filename}</span>
          </li>
        ))}
      </ul>
      {r.review_note && <p className="hint">Note to the employee: {r.review_note}</p>}
      <ErrorBox>{problem}</ErrorBox>
      {canProcess && target ? (
        <form onSubmit={(ev) => { ev.preventDefault(); void move(target, note); }}>
          <div className="field">
            <label htmlFor={`n-${r.id}`}>Reason for the employee</label>
            <textarea id={`n-${r.id}`} rows={3} maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} />
          </div>
          <div className="row"><button className="btn pri">Confirm, do not accept</button>
            <button type="button" className="linkish" onClick={() => setTarget(null)}>Cancel</button></div>
        </form>
      ) : canProcess ? (
        <div className="row" style={{ justifyContent: "flex-start" }}>
          {NEXT[r.status]?.map((s) => <button key={s} className="btn ghost" onClick={() => pick(s)}>{MOVE[s]}</button>)}
        </div>
      ) : null}
    </article>
  );
}

export function SecuritiesDesk({ onDownload = downloadFile }: { onDownload?: Download } = {}) {
  const { can } = useSession();
  const [show, setShow] = useState("");
  const [offset, setOffset] = useState(0);
  const { data, error, reload } = useLoad<{ total: number; items: Request[] }>(
    `/api/securities-desk/requests?limit=${PAGE}&offset=${offset}${show ? `&status=${show}` : ""}`,
  );
  return (
    <>
      <PageHead title="IGI Securities" intro="Employees who have asked to open a securities account." />
      <Segments label="Show" value={show} options={SHOW} onChange={(v) => { setShow(v); setOffset(0); }} />
      <ErrorBox>{error}</ErrorBox>
      {data?.items.length === 0 && <p className="panel-empty">{show ? "Nothing here." : "No requests are waiting."}</p>}
      <div className="desk-grid">
        {data?.items.map((r) => <Card key={r.id} r={r} reload={reload} canProcess={can("securities.process")} onDownload={onDownload} />)}
      </div>
      {data && data.total > PAGE && <Pager total={data.total} offset={offset} size={PAGE} onMove={setOffset} />}
    </>
  );
}
