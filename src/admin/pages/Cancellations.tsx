import { useState } from "react";
import { api, ApiError } from "../../shared/api";
import { day, money } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";

type Request = {
  id: string; version: number; policy_number: string; product: string; plan: string; employee_name: string; employee_no: string;
  company: string; start_date: string; end_date: string; requested_at: string; reason: string;
};
type Preview = {
  effective_date: string; basis: "free_look" | "pro_rata"; term_premium: string; collected: string; earned: string; refund: string;
  shortfall: string; in_flight: boolean;
};

const BASIS = { free_look: "Free look: everything deducted is returned", pro_rata: "Pro rata: the insurer keeps the days covered" };

function Card({ r, reload }: { r: Request; reload: () => void }) {
  const [date, setDate] = useState(r.requested_at.slice(0, 10));
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState("");

  async function look() {
    setProblem("");
    try { setPreview(await api<Preview>(`/api/underwriting/policies/${r.id}/cancel-preview?effective_date=${date}`)); }
    catch (e) { setPreview(null); setProblem(e instanceof ApiError ? e.message : "Something went wrong."); }
  }
  async function confirm() {
    setProblem("");
    try {
      await api(`/api/underwriting/policies/${r.id}/cancel`, { method: "POST", body: { version: r.version, effective_date: date, ...(note.trim() ? { note: note.trim() } : {}) } });
      reload();
    } catch (e) { setProblem(e instanceof ApiError ? e.message : "Something went wrong."); }
  }

  return (
    <article className="card desk-card" aria-label={`${r.employee_name} policy ${r.policy_number}`}>
      <div className="desk-head"><h2>{r.employee_name}</h2></div>
      <div className="desk-sub">
        <span>{r.employee_no}, {r.company}</span>
        <span>{r.product}, {r.plan}, policy {r.policy_number}</span>
        <span>Covered {day(r.start_date)} to {day(r.end_date)}, asked {day(r.requested_at.slice(0, 10))}</span>
      </div>
      <p>Reason: {r.reason}</p>
      <div className="field" style={{ maxWidth: 260, margin: 0 }}>
        <label htmlFor={`d-${r.id}`}>Cover stops from</label>
        <input id={`d-${r.id}`} type="date" value={date} min={r.start_date} max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => { setDate(e.target.value); setPreview(null); }} />
      </div>
      <div><button type="button" className="btn ghost" onClick={() => void look()}>Work out the refund</button></div>
      <ErrorBox>{problem}</ErrorBox>
      {preview && (
        <>
          <dl className="facts">
            <dt>Basis</dt><dd>{BASIS[preview.basis]}</dd>
            <dt>Premium for the term</dt><dd>{money(preview.term_premium)}</dd>
            <dt>Deducted so far</dt><dd>{money(preview.collected)}</dd>
            <dt>Kept by the insurer</dt><dd>{money(preview.earned)}</dd>
            <dt>Refund to the employee</dt><dd><strong>{money(preview.refund)}</strong></dd>
            {Number(preview.shortfall) > 0 && <><dt>Earned but not yet deducted</dt><dd>{money(preview.shortfall)} (not collected automatically)</dd></>}
          </dl>
          {preview.in_flight && <p className="hint" role="alert">A payroll deduction for this policy is being processed. Cancel once it has been completed.</p>}
          <div className="field">
            <label htmlFor={`n-${r.id}`}>Note (optional)</label>
            <input id={`n-${r.id}`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button type="button" className="btn pri" disabled={preview.in_flight} onClick={() => void confirm()}>Cancel the policy</button>
        </>
      )}
    </article>
  );
}

export function Cancellations() {
  const { data, error, reload } = useLoad<Request[]>("/api/underwriting/cancellation-requests?limit=50");
  return (
    <>
      <PageHead title="Cancellations" intro="Employees who have asked to cancel. The refund is recorded and the employee told; finance pays it out." />
      <ErrorBox>{error}</ErrorBox>
      {data?.length === 0 && <p className="panel-empty">No cancellation requests are waiting.</p>}
      <div className="desk-grid">{data?.map((r) => <Card key={r.id} r={r} reload={reload} />)}</div>
    </>
  );
}
