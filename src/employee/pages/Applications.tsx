import { useState } from "react";
import { api } from "../../shared/api";
import { day, money, words } from "../../shared/format";
import { useAction } from "../../shared/useAction";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, TextAreaField } from "../../shared/ui";
import { Form } from "../../shared/Form";
import { toast } from "../../shared/toast";
import { PageHeading } from "../../shared/chrome";

type App = {
  id: string; status: string; product: string; plan: string; premium_net: string; premium_payable?: string; frequency: string;
  review_note: string | null; submitted_at: string;
  members: { full_name: string }[];
  bought_for?: { relation: string; full_name: string } | null;
};

const OPEN = ["submitted", "in_review", "info_requested", "approved"];

function Card({ a, reload }: { a: App; reload: () => void }) {
  const [mode, setMode] = useState<"" | "withdraw">("");
  const [reply, setReply] = useState("");
  const { problem: error, attempt } = useAction();

  async function act(job: () => Promise<unknown>, done: string) {
    await attempt(async () => { await job(); toast.success(done); setMode(""); reload(); });
  }

  return (
    <article className="card stack" aria-label={a.product}>
      <div className="row"><h2>{a.product}</h2><span className="pill">{words(a.status)}</span></div>
      <p>{a.plan} · {money(a.premium_payable ?? a.premium_net)} · {words(a.frequency)}</p>
      <p className="hint">Sent {day(a.submitted_at.slice(0, 10))} · {a.bought_for ? "Bought for" : "Covers"} {a.members.map((m) => m.full_name).join(", ")}</p>
      {a.review_note && <p><strong>Note from underwriting:</strong> {a.review_note}</p>}
      <ErrorBox>{error}</ErrorBox>

      {a.status === "info_requested" && (
        <Form onValid={() => void act(() => api(`/api/applications/${a.id}/reply`, { method: "POST", body: { message: reply } }), "Reply sent.")}>
          <TextAreaField id={`r-${a.id}`} label="Your reply" rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} required
            check={reply && reply.trim().length < 3 ? "Write at least 3 characters." : ""} />
          <button className="btn">Send reply</button>
        </Form>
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
