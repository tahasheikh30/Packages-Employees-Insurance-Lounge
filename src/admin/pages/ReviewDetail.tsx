import { Fragment, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError, downloadFile } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";

type Detail = {
  id: string; status: string; product: string; plan: string; premium_gross: string; discount_percent: string; premium_net: string; premium_charges?: string; takaful?: boolean;
  premium_period: string; frequency: string; details: Record<string, unknown>; review_note: string | null; reply_note: string | null;
  submitted_at: string; consent_given: boolean;
  employee: { full_name: string; employee_no: string; department: string | null; company: string; cnic_last4: string | null; date_of_birth: string | null };
  members: { relation: string; full_name: string; insured?: boolean }[];
  documents?: { kind: string; label?: string; filename: string; mime_type: string; size_bytes: number }[];
  policy: { policy_number: string | null; status: string } | null;
};

/** What the employee told us, as plain text. Nested values are never shown as "[object Object]". */
const text = (v: unknown): string => (v === null || v === undefined || v === "" ? "None" : typeof v === "boolean" ? (v ? "Yes" : "No") : Array.isArray(v) ? v.map(text).join(", ") : typeof v === "object" ? Object.entries(v as object).map(([k, x]) => `${words(k)}: ${text(x)}`).join(", ") : String(v));
const shown = (inputs: unknown): Record<string, string> => Object.fromEntries(Object.entries(inputs && typeof inputs === "object" ? (inputs as object) : {}).map(([k, v]) => [k, text(v)]));
const answersOf = (l: unknown): { label: string; value: string }[] => (Array.isArray(l) ? l.filter((x) => x && typeof x === "object" && "label" in x) : []).map((x) => ({ label: String(x.label), value: String(x.value ?? "") }));
const lines = (l: unknown): { label: string; amount: string }[] => (Array.isArray(l) ? l.filter((x) => x && typeof x === "object" && "label" in x) : []).map((x) => ({ label: String(x.label), amount: String(x.amount ?? "") }));

const DOCUMENT_NAMES: Record<string, string> = {
  delivery_order: "Delivery order", registration_certificate: "Registration certificate", cnic_front: "CNIC copy, front", cnic_back: "CNIC copy, back",
};
const documentName = (kind: string) => DOCUMENT_NAMES[kind] ?? words(kind);
type Download = (path: string, name: string) => Promise<void> | void;

const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

export function ReviewDetail({ onDownload = downloadFile }: { onDownload?: Download } = {}) {
  const { id } = useParams();
  const base = `/api/underwriting/applications/${id}`;
  const { data: a, error, reload } = useLoad<Detail>(base);
  const { can } = useSession();
  const [mode, setMode] = useState<"" | "approve" | "reject" | "info">("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");
  const [number, setNumber] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const key = useRef(crypto.randomUUID());

  async function act(job: () => Promise<unknown>, message = "") {
    setProblem(""); setDone("");
    try { await job(); setMode(""); setNote(""); setDone(message); reload(); } catch (e) { setProblem(say(e)); }
  }
  const withNote = (path: "reject" | "request-info") => (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length === 0) return setProblem("Please write a note for the employee.");
    void act(() => api(`${base}/${path}`, { method: "POST", body: { note: note.trim() } }));
  };

  if (!a) return <ErrorBox>{error}</ErrorBox>;
  const review = can("application.review");
  const issue = (e: FormEvent) => {
    e.preventDefault();
    void act(() => api(`${base}/issue`, { method: "POST", idempotent: key.current, body: { policy_number: number.trim(), start_date: start, end_date: end } }), "Policy issued.");
  };

  return (
    <>
      <p><Link to="/applications">Back to requests</Link></p>
      <h1 className="review-title">{a.product}: {a.plan}</h1>
      <p className="review-status"><span className="pill">{words(a.status)}</span></p>
      <ErrorBox>{problem || error}</ErrorBox>
      <Notice>{done}</Notice>
      <div className="grid">
        <section className="card" aria-label="Employee">
          <h2>Employee</h2>
          <dl className="facts">
            <dt>Name</dt><dd>{a.employee.full_name}</dd>
            <dt>Number</dt><dd>{a.employee.employee_no}</dd>
            <dt>Company</dt><dd>{a.employee.company}</dd>
            <dt>Department</dt><dd>{a.employee.department}</dd>
            <dt>ID ends</dt><dd>{a.employee.cnic_last4}</dd>
            <dt>Born</dt><dd>{day(a.employee.date_of_birth)}</dd>
          </dl>
        </section>
        <section className="card" aria-label="Cover">
          <h2>Cover</h2>
          <dl className="facts">
            <dt>{a.takaful ? "Contribution" : "Premium"}</dt><dd>{money(a.premium_net)} ({words(a.frequency).toLowerCase()}), after {Number(a.discount_percent)}% discount</dd>
            {Number(a.premium_charges ?? 0) > 0 && <><dt>Taxes and fees</dt><dd>{money(a.premium_charges ?? "0")}</dd></>}
            {a.members.some((m) => m.insured) && <><dt>Bought for</dt><dd>A family member, paid by the employee</dd></>}
            <dt>Covered</dt><dd>{a.members.map((m) => `${m.full_name} (${m.relation})`).join(", ")}</dd>
            {Object.entries(shown(a.details.inputs)).map(([k, v]) => (<Fragment key={k}><dt>{words(k)}</dt><dd>{v}</dd></Fragment>))}
            <dt>Payroll consent</dt><dd>{a.consent_given ? "Given" : "Not yet given"}</dd>
          </dl>
          {answersOf(a.details.answers).length > 0 && (
            <>
              <h3>Answers to this plan's questions</h3>
              <dl className="facts">{answersOf(a.details.answers).map((x, i) => (<Fragment key={i}><dt>{x.label}</dt><dd>{x.value}</dd></Fragment>))}</dl>
            </>
          )}
          {lines(a.details.lines).length > 0 && (
            <>
              <h3>Price breakdown</h3>
              <dl className="facts">{lines(a.details.lines).map((l, i) => (<Fragment key={i}><dt>{l.label}</dt><dd>{l.amount}</dd></Fragment>))}</dl>
            </>
          )}
          {(a.documents?.length ?? 0) > 0 && (
            <>
              <h3>Documents sent with the request</h3>
              <ul style={{ listStyle: "none", padding: 0 }}>
                {a.documents!.map((d) => (
                  <li key={d.kind}>
                    <button type="button" className="linkish" aria-label={`Download ${d.label ?? documentName(d.kind)}`}
                      onClick={() => { setProblem(""); Promise.resolve(onDownload(`${base}/documents/${d.kind}`, d.filename)).catch((e) => setProblem(say(e))); }}>
                      {d.label ?? documentName(d.kind)}
                    </button>
                    <span className="hint"> {d.filename}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {a.reply_note && <p><strong>Employee reply:</strong> {a.reply_note}</p>}
          {a.review_note && <p><strong>Last note:</strong> {a.review_note}</p>}
        </section>
      </div>

      {review && a.status === "submitted" && <p className="review-actions"><button className="btn" onClick={() => void act(() => api(`${base}/start-review`, { method: "POST" }))}>Start review</button></p>}

      {review && a.status === "in_review" && (
        mode === "approve" ? (
          <div className="row review-actions"><span>Approve this request?</span>
            <button className="btn" onClick={() => void act(() => api(`${base}/approve`, { method: "POST" }))}>Yes, approve</button>
            <button className="linkish" onClick={() => setMode("")}>Cancel</button></div>
        ) : mode === "reject" || mode === "info" ? (
          <form className="card review-actions" onSubmit={withNote(mode === "reject" ? "reject" : "request-info")}>
            <div className="field">
              <label htmlFor="note">Note to the employee</label>
              <textarea id="note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="row"><button className="btn">{mode === "reject" ? "Send rejection" : "Send question"}</button>
              <button type="button" className="linkish" onClick={() => setMode("")}>Cancel</button></div>
          </form>
        ) : (
          <div className="row review-actions">
            <button className="btn" onClick={() => setMode("approve")}>Approve</button>
            <button className="btn ghost" onClick={() => setMode("info")}>Ask for information</button>
            <button className="btn ghost" onClick={() => setMode("reject")}>Reject</button>
          </div>
        )
      )}

      {can("policy.issue") && a.status === "approved" && a.consent_given && (
        <form className="card review-actions" onSubmit={issue}>
          <h2>Issue the policy</h2>
          <Field label="Policy number" value={number} onChange={(e) => setNumber(e.target.value)} required />
          <Field label="Start date" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          <Field label="End date" type="date" value={end} onChange={(e) => setEnd(e.target.value)} required />
          <button className="btn">Issue policy</button>
        </form>
      )}
      {a.policy && <p className="review-policy">Policy <strong>{a.policy.policy_number}</strong> is {a.policy.status}.</p>}
    </>
  );
}
