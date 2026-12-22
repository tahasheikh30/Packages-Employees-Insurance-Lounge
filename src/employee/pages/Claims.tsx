import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError, upload } from "../../shared/api";
import { day, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import type { Policy } from "./Policies";
import { money } from "../../shared/format";
import { Icon } from "../../shared/Icon";
import { Footer } from "../../shared/chrome";
import { StoreButtons } from "../../shared/StoreButtons";
import { metaFor } from "../productMeta";
import { useSearchParams } from "react-router-dom";

type Claim = {
  id: string; reference: string; status: string; claim_type: string; incident_date: string; description: string | null;
  review_note: string | null; policy: { policy_number: string; product: string; category?: string | null; icon?: string | null; plan: string }; provider: string;
  documents?: { id: string; filename: string; kind?: string }[];
  amount_claimed?: string | null; approved_amount?: string | null; settled_amount?: string | null; turnaround_days?: number | null;
  details?: Record<string, string>;
  checklist?: { kind: string; label: string; required: boolean; received: boolean }[];
};

// Claims ship in the next phase. Everything below still works; this flag only puts the "Coming soon" layer over it.
// Set to false to switch the page on.
const COMING_SOON = true;

const OPEN = ["intimated", "documents_requested", "under_review"];
const TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX = 10 * 1024 * 1024;

function Documents({ c, reload }: { c: Claim; reload: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState("other");
  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    if (!TYPES.includes(file.type)) return setError("Please choose a PDF, JPEG or PNG file.");
    if (file.size > MAX) return setError("That file is larger than 10 MB.");
    setBusy(true);
    try {
      await upload(`/api/claims/${c.id}/documents`, file, kind === "other" ? undefined : { kind });
      reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="claim-docs">
      <ErrorBox>{error}</ErrorBox>
      {(c.checklist?.length ?? 0) > 0 && (
        <ul className="ticks" aria-label={`Documents for ${c.reference}`}>
          {c.checklist!.map((l) => (
            <li key={l.kind} className={l.received ? "got" : l.required ? "need" : ""}>
              <span className="mark" aria-hidden="true">{l.received ? "✓" : l.required ? "!" : "·"}</span>
              <span>{l.received ? "Received" : l.required ? "Needed" : "If you have it"}: {l.label}</span>
            </li>
          ))}
        </ul>
      )}
      {(c.documents?.length ?? 0) > 0 && <ul className="files static">{c.documents!.map((d) => <li key={d.id}>{d.filename}</li>)}</ul>}
      {OPEN.includes(c.status) && (
        <div className="field">
          {(c.checklist?.length ?? 0) > 0 && (
            <>
              <label htmlFor={`kind-${c.id}`}>This document is</label>
              <select id={`kind-${c.id}`} value={kind} onChange={(e) => setKind(e.target.value)}>
                {c.checklist!.map((l) => <option key={l.kind} value={l.kind}>{l.label}</option>)}
                <option value="other">Something else</option>
              </select>
            </>
          )}
          <label htmlFor={`doc-${c.id}`}>Add a document to {c.reference}</label>
          <input id={`doc-${c.id}`} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={busy}
            onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          <span className="hint">PDF, JPEG or PNG, up to 10 MB.</span>
        </div>
      )}
    </div>
  );
}

function NewClaim({ policies, initial, onDone, onCancel }: { policies: Policy[]; initial: string; onDone: () => void; onCancel: () => void }) {
  const [policyId, setPolicyId] = useState(initial);
  const [type, setType] = useState("");
  const [date, setDate] = useState("");
  const [what, setWhat] = useState("");
  const [amount, setAmount] = useState("");
  const [facts, setFacts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // a double click or retry is the same claim
  const chosen = policies.find((p) => p.id === policyId);
  const form = chosen?.claim_forms?.[type];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/claims", {
        method: "POST", idempotent: key.current,
        body: {
          policy_id: policyId, claim_type: type, incident_date: date, description: what.trim() || null,
          ...(amount.trim() ? { amount_claimed: amount.trim() } : {}),
          details: Object.fromEntries((form?.details ?? []).map((d) => [d.key, (facts[d.key] ?? "").trim()]).filter(([, v]) => v)),
        },
      });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="wcard" onSubmit={submit} aria-label="New claim" noValidate={false}>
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
        <select id="cl-type" value={type} onChange={(e) => { setType(e.target.value); setFacts({}); }} required disabled={!chosen}>
          <option value="">Choose a type</option>
          {chosen?.claim_types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <Field label="Date of incident" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      {form && (
        <>
          <Field label="Amount you are claiming (PKR)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required={form.amount_required} />
          {form.details.map((d) => (
            <Field key={d.key} label={d.label} maxLength={120} value={facts[d.key] ?? ""} required={d.required} onChange={(e) => setFacts({ ...facts, [d.key]: e.target.value })} />
          ))}
          {form.documents.length > 0 && (
            <div className="box">
              <b>Documents you will need</b>
              <ul>{form.documents.map((d) => <li key={d.kind}>{d.label}{d.required ? "" : " (if you have it)"}</li>)}</ul>
              <span className="hint">You add them to the claim after you submit it. The claim cannot be approved until the required ones are in.</span>
            </div>
          )}
        </>
      )}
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

const HELP: [string, string][] = [
  ["Motor claims", "021-111-567-567"], ["General claims", "021-111-308-308"], ["Life Takaful health claims", "021-111-111-711"],
  ["Health claims email", "claims@igi.com.pk"], ["Life claims", "021-35369600 ext 624 / 638"], ["Life email", "services.life@IGI.COM.PK"],
];

export function Claims() {
  const claims = useLoad<Claim[]>("/api/claims");
  const policies = useLoad<Policy[]>("/api/policies");
  const [params] = useSearchParams();
  const initial = params.get("policy") ?? "";
  const [open, setOpen] = useState(initial !== "");

  return (
    <>
      <div className="in soon-wrap">
        {COMING_SOON && (
          <div className="soon-layer" role="status">
            <div className="soon-card">
              <span className="chip acc">Coming soon</span>
              <h2>Claims are on their way</h2>
              <p className="muted">To explore more products and lodge claims, download the mobile app.</p>
              <StoreButtons />
            </div>
          </div>
        )}
        {/* inert keeps the page underneath out of reach of the mouse, keyboard and screen readers while the layer is up */}
        <div {...(COMING_SOON ? { inert: "" } : {})}>
        <div className="page-h">
          <p className="eyebrow">Easy Claim Intimation</p><h1>My claims</h1>
          <p className="muted" style={{ marginTop: 6 }}>Tell us what happened. The right IGI contact calls you for documents and follows your claim to settlement.</p>
        </div>
        <ErrorBox>{claims.error || policies.error}</ErrorBox>
        <div className="cl">
          <div>
            {open && policies.data ? (
              <NewClaim policies={policies.data} initial={initial} onCancel={() => setOpen(false)} onDone={() => { setOpen(false); claims.reload(); }} />
            ) : (
              <p style={{ marginBottom: 16 }}><button className="btn pri lg" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> New claim</button></p>
            )}
            {claims.data && claims.data.length === 0 && !open && <div className="box"><b>No claims</b><p className="muted">You have not made any claims.</p></div>}
            {(claims.data?.length ?? 0) > 0 && (
              <div style={{ marginTop: 22 }}>
                <h2 style={{ marginBottom: 10, fontSize: 18 }}>Your claims</h2>
                {claims.data!.map((c) => (
                  <article key={c.id} className="box" style={{ marginBottom: 10 }} aria-label={c.reference}>
                    <div className="claim-item" style={{ border: 0, padding: 0 }}>
                      <span className={`ptile ${metaFor({ name: c.policy.product, category: c.policy.category, icon: c.policy.icon }).h}`}><Icon name={metaFor({ name: c.policy.product, category: c.policy.category, icon: c.policy.icon }).icon} size={20} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b>{c.reference}</b>
                        <div className="muted" style={{ fontSize: 13 }}>{c.claim_type} · {c.policy.product} · {day(c.incident_date)}</div>
                        <div className="muted" style={{ fontSize: 13 }}>Policy {c.policy.policy_number} · Handled by {c.provider}</div>
                      </div>
                      <span className="chip acc">{words(c.status)}</span>
                    </div>
                    {(c.amount_claimed || c.approved_amount || c.settled_amount) && (
                      <dl className="facts">
                        {c.amount_claimed && <><dt>Amount claimed</dt><dd>{money(c.amount_claimed)}</dd></>}
                        {c.approved_amount && <><dt>Approved</dt><dd>{money(c.approved_amount)}</dd></>}
                        {c.settled_amount && <><dt>Paid</dt><dd>{money(c.settled_amount)}</dd></>}
                        {c.turnaround_days != null && <><dt>Decided in</dt><dd>{c.turnaround_days} {c.turnaround_days === 1 ? "day" : "days"}</dd></>}
                      </dl>
                    )}
                    {c.review_note && <p className="hint">Note from the insurer: {c.review_note}</p>}
                    <Documents c={c} reload={claims.reload} />
                  </article>
                ))}
              </div>
            )}
          </div>
          <aside className="aside">
            <div className="box">
              <h3>Need to talk to someone?</h3>
              <div className="help">{HELP.map(([a, b]) => <div key={a}><span>{a}</span><span>{b}</span></div>)}</div>
              <p className="hint" style={{ marginTop: 10 }}>Health claims: lodge within 30 days of the loss.</p>
            </div>
          </aside>
        </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
