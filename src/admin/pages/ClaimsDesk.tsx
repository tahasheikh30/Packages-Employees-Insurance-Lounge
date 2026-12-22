import { Fragment, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError, downloadFile } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Pager } from "../ui/Pager";
import { Segments } from "../ui/Segments";
import { Status, statusLabel } from "../ui/Status";

type Claim = {
  id: string; reference: string; status: string; claim_type: string; incident_date: string; description: string | null; review_note: string | null;
  policy_number: string; product: string; plan: string; employee_name: string; employee_no: string; employee_mobile: string | null;
  company: string; documents_count: number;
  documents?: { id: string; filename: string; kind?: string }[];
  amount_claimed?: string | null; approved_amount?: string | null; settled_amount?: string | null; turnaround_days?: number | null;
  details?: Record<string, string>; registered_by_staff?: boolean; nominee?: { name: string; relationship: string } | null;
  checklist?: { kind: string; label: string; required: boolean; received: boolean }[];
};
type Download = (path: string, name: string) => Promise<void> | void;

const PAGE = 50;
const SHOW = [{ value: "", label: "Open claims" }, ...["intimated", "documents_requested", "under_review", "approved", "settled", "rejected", "closed"].map((s) => ({ value: s, label: statusLabel(s) }))];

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
const NEEDS_AMOUNT = ["approved", "settled"];       // approved: the amount the insurer accepts; settled: what is paid (the approved amount if left empty)
const DETAIL_LABELS: Record<string, string> = {
  hospital: "Hospital or clinic", police_report_no: "Police report (FIR) number", claimant_name: "Claimant", claimant_relation: "Relationship to the insured",
  claimant_mobile: "Claimant's mobile",
};

function Card({ c, reload, canProcess, onDownload }: { c: Claim; reload: () => void; canProcess: boolean; onDownload: Download }) {
  const [target, setTarget] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [problem, setProblem] = useState("");

  async function move(status: string, text: string, paid: string) {
    setProblem("");
    if (NEEDS_NOTE.includes(status) && text.trim().length < 3) return setProblem("Please write a note for the employee.");
    if (status === "approved" && !paid.trim()) return setProblem("Please enter the amount you are approving.");
    try {
      await api(`/api/underwriting/claims/${c.id}/status`, {
        method: "POST", body: { status, ...(text.trim() ? { note: text.trim() } : {}), ...(paid.trim() ? { amount: paid.trim() } : {}) },
      });
      setTarget(null); setNote(""); setAmount(""); reload();
    } catch (e) { setProblem(e instanceof ApiError ? e.message : "Something went wrong."); }
  }
  const pick = (status: string) => (NEEDS_NOTE.includes(status) || NEEDS_AMOUNT.includes(status) ? setTarget(status) : void move(status, "", ""));

  return (
    <article className="card desk-card" aria-label={c.reference}>
      <div className="desk-head"><h2>{c.reference}</h2><Status value={c.status} /></div>
      <div className="desk-sub">
        <strong>{c.claim_type}</strong>
        <span>{c.product}, {c.plan}, policy {c.policy_number}</span>
        <span>{c.employee_name} ({c.employee_no}), {c.company}{c.employee_mobile && `, ${c.employee_mobile}`}</span>
        <span>Incident {day(c.incident_date)}, {c.documents_count} {c.documents_count === 1 ? "document" : "documents"}</span>
      </div>
      {c.description && <p>{c.description}</p>}
      <dl className="facts">
        {c.amount_claimed && <><dt>Amount claimed</dt><dd>{money(c.amount_claimed)}</dd></>}
        {Object.entries(c.details ?? {}).map(([k, v]) => <Fragment key={k}><dt>{DETAIL_LABELS[k] ?? words(k)}</dt><dd>{v}</dd></Fragment>)}
        {c.nominee && <><dt>Nominee on the policy</dt><dd>{c.nominee.name}{c.nominee.relationship && ` (${c.nominee.relationship})`}</dd></>}
        {c.approved_amount && <><dt>Approved</dt><dd>{money(c.approved_amount)}</dd></>}
        {c.settled_amount && <><dt>Settled</dt><dd>{money(c.settled_amount)}</dd></>}
        {c.turnaround_days != null && <><dt>Turnaround</dt><dd>{c.turnaround_days} {c.turnaround_days === 1 ? "day" : "days"}</dd></>}
      </dl>
      {(c.checklist?.length ?? 0) > 0 && (
        <>
          <p className="sec-title">Document checklist</p>
          <ul className="ticks" aria-label={`Documents for ${c.reference}`}>
            {c.checklist!.map((l) => (
              <li key={l.kind} className={l.received ? "got" : l.required ? "need" : ""}>
                <span className="mark" aria-hidden="true">{l.received ? "✓" : l.required ? "!" : "·"}</span>
                <span>{l.received ? "Received" : l.required ? "Missing" : "Not sent, optional"}: {l.label}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {(c.documents?.length ?? 0) > 0 && (
        <ul className="files">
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
        <form onSubmit={(e) => { e.preventDefault(); void move(target, note, amount); }}>
          {NEEDS_AMOUNT.includes(target) && (
            <div className="field">
              <label htmlFor={`a-${c.id}`}>{target === "approved" ? "Amount approved (PKR)" : "Amount paid (PKR)"}</label>
              <input id={`a-${c.id}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
              {target === "settled" && <span className="hint">Leave empty to pay the approved amount{c.approved_amount ? ` (${money(c.approved_amount)})` : ""}.</span>}
            </div>
          )}
          <div className="field">
            <label htmlFor={`n-${c.id}`}>Note to the employee</label>
            <textarea id={`n-${c.id}`} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="row"><button className="btn pri">Confirm {words(target).toLowerCase()}</button>
            <button type="button" className="linkish" onClick={() => setTarget(null)}>Cancel</button></div>
        </form>
      ) : canProcess ? (
        <div className="desk-actions">
          {NEXT[c.status]?.map((s) => <button key={s} className="btn ghost" onClick={() => pick(s)}>Move to {words(s).toLowerCase()}</button>)}
        </div>
      ) : null}
    </article>
  );
}

/** A nominee cannot sign in, so the claims team registers the death claim for them, from the policy number. */
function DeathClaim({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [v, setV] = useState({ policy: "", date: "", name: "", relation: "", mobile: "" });
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setProblem("");
    try {
      await api("/api/underwriting/claims/death", {
        method: "POST",
        body: { policy_number: v.policy.trim(), date_of_death: v.date, details: { claimant_name: v.name.trim(), claimant_relation: v.relation.trim(), claimant_mobile: v.mobile.trim() } },
      });
      onDone();
    } catch (err) { setProblem(err instanceof ApiError ? err.message : "Something went wrong."); } finally { setBusy(false); }
  }
  return (
    <form className="card desk-form" onSubmit={submit} aria-label="Register a death claim">
      <h2>Register a death claim</h2>
      <p className="hint" style={{ marginBottom: 16 }}>For a nominee, who cannot sign in. The employee is not emailed. The claim then follows the same document checklist as any other.</p>
      <ErrorBox>{problem}</ErrorBox>
      <div className="cols">
        <Field label="Policy number" value={v.policy} onChange={set("policy")} required />
        <Field label="Date of death" type="date" value={v.date} onChange={set("date")} required />
      </div>
      <div className="cols">
        <Field label="Name of the person claiming" maxLength={120} value={v.name} onChange={set("name")} required />
        <Field label="Their relationship to the insured" maxLength={120} value={v.relation} onChange={set("relation")} required />
      </div>
      <div className="cols">
        <Field label="Their mobile number" inputMode="tel" maxLength={20} value={v.mobile} onChange={set("mobile")} required />
      </div>
      <div className="form-actions"><button className="btn pri" disabled={busy}>Register claim</button><button type="button" className="linkish" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

export function ClaimsDesk({ onDownload = downloadFile }: { onDownload?: Download } = {}) {
  const { can } = useSession();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const offset = Number(params.get("offset")) || 0;
  const { data, error, reload } = useLoad<{ total: number; items: Claim[] }>(`/api/underwriting/claims?limit=${PAGE}&offset=${offset}${status ? `&status=${status}` : ""}`);
  const [registering, setRegistering] = useState(false);
  return (
    <>
      <PageHead title="Claims" intro="Claims from employees, and death claims registered for nominees.">
        {can("claim.process") && !registering && <button className="btn ghost" onClick={() => setRegistering(true)}>Register a death claim</button>}
      </PageHead>
      <ErrorBox>{error}</ErrorBox>
      {registering && <DeathClaim onCancel={() => setRegistering(false)} onDone={() => { setRegistering(false); reload(); }} />}
      <Segments label="Show" options={SHOW} value={status} onChange={(s) => setParams(s ? { status: s } : {}, { replace: true })} />
      {data?.items.length === 0 && <p className="panel-empty">{status ? "No claims with this status." : "No claims are waiting."}</p>}
      <div className="desk-grid">{data?.items.map((c) => <Card key={c.id} c={c} reload={reload} canProcess={can("claim.process")} onDownload={onDownload} />)}</div>
      {data && data.total > PAGE && <Pager total={data.total} offset={offset} size={PAGE} onMove={(to) => setParams({ ...(status && { status }), offset: String(to) })} />}
    </>
  );
}
