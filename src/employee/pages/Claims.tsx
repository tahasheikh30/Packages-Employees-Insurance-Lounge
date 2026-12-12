import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, upload } from "../../shared/api";
import { day, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import type { Policy } from "./Policies";
import { Icon } from "../../shared/Icon";
import { PageHeading } from "../../shared/chrome";

type Claim = {
  id: string; reference: string; status: string; claim_type: string; incident_date: string; description: string | null;
  review_note: string | null; policy: { policy_number: string; product: string; plan: string }; provider: string;
  documents?: { id: string; filename: string }[];
};

const OPEN = ["intimated", "documents_requested", "under_review"];
const TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX = 10 * 1024 * 1024;

function Documents({ c, reload }: { c: Claim; reload: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!TYPES.includes(file.type)) return setError("Please choose a PDF, JPEG or PNG file.");
    if (file.size > MAX) return setError("That file is larger than 10 MB.");
    setBusy(true);
    try {
      await upload(`/api/claims/${c.id}/documents`, file);
      reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <ErrorBox>{error}</ErrorBox>
      {(c.documents?.length ?? 0) > 0 && <ul>{c.documents!.map((d) => <li key={d.id}>{d.filename}</li>)}</ul>}
      {OPEN.includes(c.status) && (
        <div className="field">
          <label htmlFor={`doc-${c.id}`}>Add a document to {c.reference}</label>
          <input id={`doc-${c.id}`} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={busy}
            onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          <span className="hint">PDF, JPEG or PNG, up to 10 MB.</span>
        </div>
      )}
    </div>
  );
}

function NewClaim({ policies, onDone, onCancel }: { policies: Policy[]; onDone: () => void; onCancel: () => void }) {
  const [policyId, setPolicyId] = useState("");
  const [type, setType] = useState("");
  const [date, setDate] = useState("");
  const [what, setWhat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // a double click or retry is the same claim
  const chosen = policies.find((p) => p.id === policyId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/claims", {
        method: "POST", idempotent: key.current,
        body: { policy_id: policyId, claim_type: type, incident_date: date, description: what.trim() || null },
      });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="wcard" onSubmit={submit} aria-label="New claim">
      <h2>New claim</h2>
      <p className="sub">Takes about a minute. The right IGI contact calls you for documents.</p>
      <ErrorBox>{error}</ErrorBox>
      <div className="field">
        <label htmlFor="cl-policy">Policy</label>
        <select id="cl-policy" value={policyId} onChange={(e) => { setPolicyId(e.target.value); setType(""); }} required>
          <option value="">Choose a policy</option>
          {policies.filter((p) => p.status === "active").map((p) => (
            <option key={p.id} value={p.id}>{p.product} ({p.policy_number})</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="cl-type">Type of claim</label>
        <select id="cl-type" value={type} onChange={(e) => setType(e.target.value)} required disabled={!chosen}>
          <option value="">Choose a type</option>
          {chosen?.claim_types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <Field label="Date of incident" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      <div className="field">
        <label htmlFor="cl-what">What happened</label>
        <textarea id="cl-what" rows={4} maxLength={2000} value={what} onChange={(e) => setWhat(e.target.value)} />
        <span className="hint">Do not include ID or bank details here.</span>
      </div>
      <div className="row">
        <button className="btn pri lg" disabled={busy}>Submit claim <Icon name="arrow" size={18} /></button>
        <button type="button" className="btn sec" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export function Claims() {
  const claims = useLoad<Claim[]>("/api/claims");
  const policies = useLoad<Policy[]>("/api/policies");
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHeading eyebrow="Easy Claim Intimation" title="My claims">Tell us what happened. The right IGI contact follows your claim to settlement.</PageHeading>
      {!open && <p><button className="btn pri" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> New claim</button></p>}
      <ErrorBox>{claims.error || policies.error}</ErrorBox>
      {open && policies.data && (
        <NewClaim policies={policies.data} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); claims.reload(); }} />
      )}
      {claims.data && claims.data.length === 0 && !open && <div className="box"><b>No claims</b><p className="muted">You have not made any claims.</p></div>}
      <div className="grid" style={{ marginTop: 16, paddingBottom: 40 }}>
        {claims.data?.map((c) => (
          <article key={c.id} className="box" aria-label={c.reference}>
            <div className="row"><h2>{c.reference}</h2><span className="chip acc">{words(c.status)}</span></div>
            <p>{c.claim_type} · {c.policy.product}</p>
            <dl className="facts">
              <dt>Incident</dt><dd>{day(c.incident_date)}</dd>
              <dt>Policy</dt><dd>{c.policy.policy_number}</dd>
              <dt>Handled by</dt><dd>{c.provider}</dd>
            </dl>
            {c.review_note && <p className="hint">Note from the insurer: {c.review_note}</p>}
            <Documents c={c} reload={claims.reload} />
          </article>
        ))}
      </div>
    </>
  );
}
