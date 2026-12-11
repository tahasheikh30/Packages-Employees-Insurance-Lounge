import { useRef, useState } from "react";
import { api, ApiError } from "../../shared/api";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";

export type Policy = {
  id: string; status: string; policy_number: string | null; product: string; plan: string; provider: string;
  premium_net: string; frequency: string; start_date: string | null; end_date: string | null; renewal_date: string | null;
  claim_types: string[]; members: { relation: string; full_name: string }[];
};

function Card({ p }: { p: Policy }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID());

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
    <article className="card" aria-label={p.product}>
      <div className="row"><h2>{p.product}</h2><span className={`pill ${p.status === "active" ? "good" : ""}`}>{words(p.status)}</span></div>
      <p>{p.plan} · {p.provider}</p>
      <dl className="facts">
        <dt>Policy number</dt><dd>{p.policy_number}</dd>
        <dt>Premium</dt><dd>{money(p.premium_net)} {words(p.frequency).toLowerCase()}</dd>
        <dt>Cover</dt><dd>{day(p.start_date)} to {day(p.end_date)}</dd>
        <dt>Covered</dt><dd>{p.members.map((m) => m.full_name).join(", ")}</dd>
      </dl>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{sent ? "Your renewal request has been sent to the underwriting team." : ""}</Notice>
      {p.status === "active" && !sent && (
        <button className="btn ghost" onClick={renew} disabled={busy}>Request renewal</button>
      )}
    </article>
  );
}

export function Policies() {
  const { data, error } = useLoad<Policy[]>("/api/policies");
  return (
    <>
      <h1>My policies</h1>
      <ErrorBox>{error}</ErrorBox>
      {data && data.length === 0 && <p>No policies yet. Browse the catalogue to find cover.</p>}
      <div className="grid">{data?.map((p) => <Card key={p.id} p={p} />)}</div>
    </>
  );
}
