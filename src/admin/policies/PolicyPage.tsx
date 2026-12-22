import { Link, useParams, useSearchParams } from "react-router-dom";
import { useSession } from "../../shared/auth/AuthGate";
import { day, money, monthName, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";
import { TableFrame } from "../ui/TableFrame";
import { NO_NUMBER, PATHS, per, sidesOf } from "./history";
import type { PolicyRecord } from "./history";
import { PolicyTable } from "./PolicyTable";

/** What happened to a policy, in the order it happened. Dates that never came are left out. */
function events(p: PolicyRecord): { on: string; what: string }[] {
  const all: [string | null | undefined, string][] = [
    [p.requested_at, `${p.employee_name} asked for the cover`], [p.approved_at, "Approved by underwriting"], [p.issued_at, `Issued as ${p.policy_number}`],
    [p.start_date, "Cover starts"], [p.cancellation_requested_at, "Employee asked to cancel"], [p.cancelled_at, "Cancelled"],
    [p.status === "cancelled" ? p.cancel_effective_date : p.end_date, p.status === "cancelled" ? "Cover stopped" : "Cover ends"],
  ];
  return all.flatMap(([on, what]) => (on ? [{ on: on.slice(0, 10), what }] : [])).sort((a, b) => a.on.localeCompare(b.on));
}

function Payments({ i }: { i: NonNullable<PolicyRecord["instalments"]> }) {
  return (
    <section className="panel" aria-labelledby="pay-h">
      <h2 id="pay-h">Payroll deductions</h2>
      <p><b>{money(i.collected)}</b> of {money(i.total)} taken, {i.taken} of {i.planned} instalments.</p>
      <progress max={i.planned || 1} value={i.taken} aria-label="Instalments taken" />
      <p className="hint">{i.next_period ? `Next in ${monthName(i.next_period.slice(0, 7))}` : "No more instalments to come"}</p>
    </section>
  );
}

function Claims({ claims }: { claims: NonNullable<PolicyRecord["claims"]> }) {
  return (
    <section className="block" aria-labelledby="claims-h">
      <h2 id="claims-h">Claims on this policy</h2>
      {claims.length === 0 ? <p className="hint">No claims have been made.</p> : (
        <TableFrame label="Claims">
          <thead><tr><th>Reference</th><th>Type</th><th>Incident</th><th>Status</th></tr></thead>
          <tbody>{claims.map((c) => <tr key={c.id}><td>{c.reference}</td><td>{c.claim_type}</td><td>{day(c.incident_date)}</td><td><Status value={c.status} /></td></tr>)}</tbody>
        </TableFrame>
      )}
    </section>
  );
}

export function PolicyPage() {
  const { id } = useParams();
  const { me } = useSession();
  const [params] = useSearchParams();
  const sides = sidesOf(me.privileges);
  const side = sides.find((s) => s === params.get("side")) ?? sides[0];
  const query = sides.length > 1 ? `?side=${side}` : "";
  const { data: p, error } = useLoad<PolicyRecord>(`${PATHS[side]}/${id}`);
  const back = { to: `/policies${query}`, label: "All policies" };
  if (!p || p.id !== id) return <><PageHead title="Policy" back={back} /><ErrorBox>{error}</ErrorBox></>;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHead title={p.policy_number ?? NO_NUMBER} back={back} intro={<>{p.product}, {p.plan} <Status value={p.status} /></>}>
        {p.application_id && <Link className="btn ghost" to={`/applications/${p.application_id}`}>Open the request</Link>}
      </PageHead>
      <div className="record">
        <section className="panel" aria-labelledby="rec-h">
          <h2 id="rec-h">Who and what</h2>
          <dl className="facts">
            <dt>Employee</dt><dd>{p.employee_name}</dd>
            <dt>Employee number</dt><dd>{p.employee_no}{p.employment_status !== "active" && " (has left)"}</dd>
            <dt>Company</dt><dd>{p.company}{p.department && `, ${p.department}`}</dd>
            <dt>Insurer</dt><dd>{p.provider}</dd>
            <dt>People covered</dt>
            <dd>{p.members ? p.members.map((m) => `${m.full_name}${m.relation === "self" ? "" : ` (${words(m.relation).toLowerCase()})`}`).join(", ") : p.members_count}</dd>
            {p.bought_for_family && <><dt>Bought for</dt><dd>A family member, paid by the employee</dd></>}
            <dt>Premium</dt><dd>{money(p.premium_net)} {per(p.premium_period)}</dd>
            {Number(p.premium_charges) > 0 && <><dt>Taxes and fees</dt><dd>{money(p.premium_charges)}</dd></>}
            {p.cancellation_reason && <><dt>Reason for cancelling</dt><dd>{p.cancellation_reason}</dd></>}
            {p.cancel_refund && <><dt>Refund</dt><dd>{money(p.cancel_refund)}</dd></>}
          </dl>
        </section>
        <div className="record-side">
          <section className="panel" aria-labelledby="hist-h">
            <h2 id="hist-h">History</h2>
            <ol className="events">
              {events(p).map((e) => <li key={e.what} className={e.on > today ? "ahead" : undefined}><time dateTime={e.on}>{day(e.on)}</time>{e.what}</li>)}
            </ol>
          </section>
          {p.instalments && <Payments i={p.instalments} />}
        </div>
      </div>
      {p.claims && <Claims claims={p.claims} />}
      <section className="block" aria-labelledby="other-h">
        <h2 id="other-h">Other policies of {p.employee_name}</h2>
        {p.others.length === 0 ? <p className="hint">None.</p> : <PolicyTable label="Other policies" rows={p.others} query={query} whose={false} />}
      </section>
    </>
  );
}
