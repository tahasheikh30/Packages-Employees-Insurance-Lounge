import { useRef, useState } from "react";
import { api, ApiError } from "../../shared/api";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import { Icon } from "../../shared/Icon";
import { PageHeading } from "../../shared/chrome";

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

  const active = p.status === "active";
  return (
    <article className="pol" aria-label={p.product}>
      <div className="hd">
        <span className="ptile"><Icon name="shield" size={24} /></span>
        <div className="meta"><h2>{p.product}</h2><p>{p.plan} · {p.provider}</p></div>
        <span className={`chip ${active ? "good" : "acc"}`}>{words(p.status)}</span>
      </div>
      <div className="nums">
        <div><small>Policy number</small><b className="num">{p.policy_number}</b></div>
        <div><small>Premium</small><b className="num">{money(p.premium_net)} {words(p.frequency).toLowerCase()}</b></div>
        <div><small>Cover</small><b>{day(p.start_date)} to {day(p.end_date)}</b></div>
        <div><small>Covered</small><b>{p.members.map((m) => m.full_name).join(", ")}</b></div>
      </div>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{sent ? "Your renewal request has been sent to the underwriting team." : ""}</Notice>
      {active && !sent && (
        <div className="acts">
          <button className="btn pri sm" onClick={renew} disabled={busy}><Icon name="refresh" size={16} /> Request renewal</button>
        </div>
      )}
    </article>
  );
}

export function Policies() {
  const { data, error } = useLoad<Policy[]>("/api/policies");
  const inForce = data?.filter((p) => p.status === "active").length ?? 0;
  return (
    <>
      <PageHeading eyebrow="Policy Wallet" title="My policies">Every policy in one place. Request a renewal or make a claim without calling anyone.</PageHeading>
      <ErrorBox>{error}</ErrorBox>
      {data && data.length > 0 && (
        <div className="tiles">
          <div className="tile"><small>Policies</small><b className="num">{data.length}</b><span>{inForce} in force</span></div>
        </div>
      )}
      {data && data.length === 0 && <div className="box"><b>Nothing here yet</b><p className="muted">No policies yet. Browse the catalogue to find cover.</p></div>}
      <div className="pols">{data?.map((p) => <Card key={p.id} p={p} />)}</div>
    </>
  );
}
