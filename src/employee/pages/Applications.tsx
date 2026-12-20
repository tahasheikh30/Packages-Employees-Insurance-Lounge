import { useState } from "react";
import { api, ApiError } from "../../shared/api";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";
import { PageHeading } from "../../shared/chrome";

type App = {
  id: string; status: string; product: string; plan: string; premium_net: string; premium_payable?: string; frequency: string;
  review_note: string | null; submitted_at: string;
  members: { full_name: string }[];
  bought_for?: { relation: string; full_name: string } | null;
};

const OPEN = ["submitted", "in_review", "info_requested", "approved"];
const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

function Card({ a, reload }: { a: App; reload: () => void }) {
  const [mode, setMode] = useState<"" | "withdraw">("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function act(job: () => Promise<unknown>, done: string) {
    setError("");
    try { await job(); setNote(done); setMode(""); reload(); } catch (e) { setError(say(e)); }
  }

  return (
    <article className="card stack" aria-label={a.product}>
      <div className="row"><h2>{a.product}</h2><span className="pill">{words(a.status)}</span></div>
      <p>{a.plan} · {money(a.premium_payable ?? a.premium_net)} · {words(a.frequency)}</p>
      <p className="hint">Sent {day(a.submitted_at.slice(0, 10))} · {a.bought_for ? "Bought for" : "Covers"} {a.members.map((m) => m.full_name).join(", ")}</p>
      {a.review_note && <p><strong>Note from underwriting:</strong> {a.review_note}</p>}
      <ErrorBox>{error}</ErrorBox>
      <Notice>{note}</Notice>

      {a.status === "info_requested" && (
        <form onSubmit={(e) => { e.preventDefault(); void act(() => api(`/api/applications/${a.id}/reply`, { method: "POST", body: { message: reply } }), "Reply sent."); }}>
          <div className="field">
            <label htmlFor={`r-${a.id}`}>Your reply</label>
            <textarea id={`r-${a.id}`} rows={3} minLength={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} required />
          </div>
          <button className="btn">Send reply</button>
        </form>
      )}

      {mode === "withdraw" ? (
        <div className="row">
          <span>Withdraw this request?</span>
          <button className="btn" onClick={() => void act(() => api(`/api/applications/${a.id}/withdraw`, { method: "POST" }), "Request withdrawn.")}>Yes, withdraw</button>
          <button className="linkish" onClick={() => setMode("")}>Keep it</button>
        </div>
      ) : (
        OPEN.includes(a.status) && <div className="row"><button className="linkish" onClick={() => setMode("withdraw")}>Withdraw request</button></div>
      )}
    </article>
  );
}

export function Applications() {
  const { data, error, reload } = useLoad<App[]>("/api/applications");
  return (
    <>
      <PageHeading eyebrow="Your requests" title="My requests">What you have asked for, and where each request stands.</PageHeading>
      <ErrorBox>{error}</ErrorBox>
      {data && data.length === 0 && <p>You have no requests yet. Choose a plan from the catalogue to start.</p>}
      <div className="grid">{data?.map((a) => <Card key={a.id} a={a} reload={reload} />)}</div>
    </>
  );
}
