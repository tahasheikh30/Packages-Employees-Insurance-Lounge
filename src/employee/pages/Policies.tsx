import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { Footer } from "../../shared/chrome";
import { Icon } from "../../shared/Icon";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import { metaFor, onPolicy } from "../productMeta";
import { daysUntil } from "./Home";

/** What a kind of claim asks for: set by the claims rules on the server, so the form never has to guess. */
export type ClaimForm = {
  amount_required: boolean;
  details: { key: string; label: string; required: boolean }[];
  documents: { kind: string; label: string; required: boolean }[];
};
export type Policy = {
  id: string; status: string; policy_number: string | null; product: string; product_category?: string | null; product_icon?: string | null; plan: string; provider: string;
  premium_net: string; premium_payable?: string; takaful?: boolean; cancellation_requested?: boolean;
  cancellation?: { effective_date: string; basis: string; refund: string; note: string | null } | null;
  frequency: string; start_date: string | null; end_date: string | null; renewal_date: string | null;
  claim_types: string[]; claim_forms?: Record<string, ClaimForm>; members: { relation: string; full_name: string }[];
  bought_for?: { relation: string; full_name: string } | null;
};

// Underwriting still takes a renewal request for this long after a policy ends. The cover itself stops on the last day.
const RENEWAL_GRACE_DAYS = 30;

type State = { k: "act" | "due" | "exp" | "stop"; label: string; cls: string; days: number | null };
function stateOf(p: Policy): State {
  const days = daysUntil(p.end_date);
  if (p.status !== "active") return { k: "stop", label: words(p.status), cls: "acc", days };
  if (days !== null && days < 0) return { k: "exp", label: "Expired", cls: "bad", days };
  if (days !== null && days <= 30) return { k: "due", label: days <= 7 ? `Renew within ${days} days` : "Renewal window open", cls: days <= 7 ? "bad" : "warn", days };
  return { k: "act", label: "Active", cls: "good", days };
}

function Renewal({ p, st }: { p: Policy; st: State }) {
  const [now] = useState(() => Date.now());
  const start = p.start_date ? new Date(p.start_date).getTime() : 0;
  const end = p.end_date ? new Date(p.end_date).getTime() : 0;
  if (!start || !end || st.days === null) return null;
  const total = Math.max(1, Math.round((end - start) / 86400000) + 1);
  const el = Math.min(total, Math.max(0, Math.round((now - start) / 86400000)));
  const termLen = Math.max(1, total - 30);
  const tf = Math.min(1, el / termLen) * 100;
  const wf = Math.min(1, Math.max(0, el - termLen) / 30) * 100;
  const inWin = el > termLen || st.days < 0;
  const cls = st.days <= 7 ? "urgent" : st.days <= 30 ? "due" : "";
  const d = st.days;
  const head = d > 30
    ? <><span><b>Renewal window opens {day(new Date(end - 30 * 86400000).toISOString().slice(0, 10))}</b></span><span>{d - 30} days to go</span></>
    : d >= 0
      ? <><span><b>Renew by {day(p.end_date)}</b></span><span>{d} {d === 1 ? "day" : "days"} left in your renewal window</span></>
      : <><span><b>Expired {day(p.end_date)}</b></span><span>Renew to restore cover</span></>;
  const label = d < 0 ? `Expired ${day(p.end_date)}` : d > 30 ? `${d - 30} days until the renewal window opens` : `${d} days left in the renewal window`;
  return (
    <div className={`rw ${cls}`}>
      <div className="top3">{head}</div>
      <div className="rbar" role="img" aria-label={label}>
        <span className="seg"><i style={{ width: `${tf}%` }} />{!inWin && <span className="now" style={{ left: `${tf}%` }} />}</span>
        <span className="seg w"><i style={{ width: `${wf}%` }} />{inWin && <span className="now" style={{ left: `${wf}%` }} />}</span>
      </div>
      <div className="rlab">
        <span className="lg"><i className="sw" />Policy term, {day(p.start_date)} to {day(new Date(end - 30 * 86400000).toISOString().slice(0, 10))}</span>
        <span className="lg"><i className="sw w" />Renewal window, last 30 days</span>
        <span className="lg"><i className="sw n" />Today</span>
      </div>
    </div>
  );
}

function Card({ p }: { p: Policy }) {
  const go = useNavigate();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelSent, setCancelSent] = useState(false);
  const key = useRef(crypto.randomUUID());
  const cancelKey = useRef(crypto.randomUUID());
  const st = stateOf(p);
  const m = metaFor(onPolicy(p));

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/policies/${p.id}/cancellation-request`, { method: "POST", body: { reason: reason.trim() }, idempotent: cancelKey.current });
      setCancelSent(true);
      setAsking(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function renew() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/policies/${p.id}/renewal-request`, { method: "POST", idempotent: key.current });
      setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`pol ${m.h}`} aria-label={p.product}>
      <div className="hd">
        <span className="ptile"><Icon name={m.icon} size={24} /></span>
        <div className="meta"><h2>{p.product}</h2><p>{p.plan} · {p.provider}</p></div>
        <span className={`chip ${st.cls}`}>{st.label}</span>
      </div>
      <div className="nums">
        <div><small>Policy no.</small><b className="num">{p.policy_number}</b></div>
        <div><small>{p.bought_for ? "Bought for" : "Covered"}</small><b>{p.bought_for ? `${p.bought_for.full_name} (${words(p.bought_for.relation)})` : p.members.map((x) => x.full_name).join(", ") || "Yourself"}</b></div>
        <div><small>{p.takaful ? "Contribution" : "Premium"}</small><b className="num">{money(p.premium_payable ?? p.premium_net)} {words(p.frequency).toLowerCase()}</b></div>
        <div><small>Valid</small><b>{day(p.start_date)} to {day(p.end_date)}</b></div>
      </div>
      <Renewal p={p} st={st} />
      <ErrorBox>{error}</ErrorBox>
      <Notice>{sent ? "Your renewal request has been sent to the underwriting team." : ""}</Notice>
      {p.status === "expired" && st.days !== null && st.days >= -RENEWAL_GRACE_DAYS && !sent && (
        <div className="acts">
          <button className="btn pri sm" onClick={renew} disabled={busy}><Icon name="refresh" size={16} /> Request renewal</button>
        </div>
      )}
      {p.status === "active" && (
        <div className="acts">
          {!sent && <button className="btn pri sm" onClick={renew} disabled={busy}><Icon name="refresh" size={16} /> Request renewal</button>}
          <button className="btn sec sm" onClick={() => go(`/claims?policy=${p.id}`)}><Icon name="clip" size={16} /> Make a claim</button>
          {!cancelSent && !p.cancellation_requested && !asking && <button className="btn ghost sm" onClick={() => setAsking(true)}>Cancel this policy</button>}
        </div>
      )}
      {(cancelSent || p.cancellation_requested) && p.status === "active" && (
        <p className="hint" role="status">You have asked to cancel this policy. It stays in force until underwriting confirms the date, and they will tell you what is refunded.</p>
      )}
      {asking && p.status === "active" && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (reason.trim().length >= 3) void cancel(); }}>
          <div className="field">
            <label htmlFor={`why-${p.id}`}>Why do you want to cancel?</label>
            <textarea id={`why-${p.id}`} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            <p className="hint">Within 7 days of issue, and with no claim, everything deducted is returned. After that you get back what was deducted beyond the days you were covered.</p>
          </div>
          <div className="acts">
            <button className="btn pri sm" disabled={busy || reason.trim().length < 3}>Send cancellation request</button>
            <button type="button" className="btn ghost sm" onClick={() => setAsking(false)}>Keep the policy</button>
          </div>
        </form>
      )}
      {p.status === "cancelled" && p.cancellation && (
        <p className="hint">Cancelled from {day(p.cancellation.effective_date)}. {Number(p.cancellation.refund) > 0 ? `Refund due to you: ${money(p.cancellation.refund)}.` : "No refund is due."}</p>
      )}
    </article>
  );
}

export function Policies() {
  const { data, error } = useLoad<Policy[]>("/api/policies");
  const [filter, setFilter] = useState("all");
  const list = data ?? [];
  const states = list.map((p) => stateOf(p));
  const cnt = (k: string) => list.filter((_, i) => (k === "active" ? states[i].k === "act" : k === "due" ? ["due", "exp"].includes(states[i].k) : states[i].k === "stop")).length;
  const shown = list.filter((_, i) => filter === "all" || (filter === "active" && states[i].k === "act") || (filter === "due" && ["due", "exp"].includes(states[i].k)) || (filter === "ended" && states[i].k === "stop"));
  const dues = list.map((p, i) => ({ p, d: states[i].days })).filter((x) => x.p.status === "active" && x.d !== null && x.d >= 0).sort((a, b) => a.d! - b.d!);
  const yearly = list.filter((p) => p.status === "active").reduce((s, p) => s + Number(p.premium_payable ?? p.premium_net) * (p.frequency === "monthly" ? 12 : 1), 0);

  return (
    <>
      <div className="in">
        <div className="page-h"><p className="eyebrow">Policy Wallet</p><h1>My policies</h1><p className="muted" style={{ marginTop: 6 }}>Every policy in one place. Renew or claim without calling anyone.</p></div>
        <ErrorBox>{error}</ErrorBox>
        <div className="tiles">
          <div className="tile"><small>Policies</small><b className="num">{list.length}</b><span>{list.filter((p) => p.status === "active").length} in force</span></div>
          <div className="tile"><small>Next renewal</small><b className="num">{dues[0] ? `${dues[0].d} days` : "None"}</b><span>{dues[0] ? dues[0].p.product : "Nothing due"}</span></div>
          <div className="tile"><small>{list.length > 0 && list.every((p) => p.takaful) ? "Yearly contributions" : "Yearly premiums"}</small><b className="num">{money(yearly)}</b><span>across active policies</span></div>
        </div>
        <div className="filters" role="group" aria-label="Filter policies">
          {([["all", "All", list.length], ["active", "Active", cnt("active")], ["due", "Renewal due", cnt("due")], ["ended", "Stopping", cnt("ended")]] as const).map(([k, label, n]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label} · {n}</button>
          ))}
        </div>
        <div className="pols">
          {data && shown.length === 0 && <div className="box"><b>Nothing here</b><p className="muted">{list.length === 0 ? "No policies yet. Browse the catalogue to find cover." : "No policies match this filter."}</p></div>}
          {shown.map((p) => <Card key={p.id} p={p} />)}
        </div>
      </div>
      <Footer />
    </>
  );
}
