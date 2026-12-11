import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";

type Plan = {
  id: string; name: string; period: string;
  inputs: { pricing_keys: string[]; input_options: Record<string, (string | number)[]>; detail_keys: Record<string, string> };
};
type Product = { id: string; name: string; plans: Plan[] };
type Dependent = { id: string; relation: string; full_name: string };
type Quote = {
  gross: string; discount_percent: string; net: string; lines: { label: string; amount: string }[];
  payroll_options: { frequency: string; count: number; first_amount: string; total: string }[];
};

const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

export function Apply() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const products = useLoad<Product[]>("/api/catalogue/products");
  const deps = useLoad<Dependent[]>("/api/dependents");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [members, setMembers] = useState<string[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [frequency, setFrequency] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // the same request on a retry or double click

  const plan = products.data?.flatMap((p) => p.plans).find((p) => p.id === planId);
  const product = products.data?.find((p) => p.plans.some((pl) => pl.id === planId));
  if (!products.data) return <ErrorBox>{products.error}</ErrorBox>;
  if (!plan || !product) return <p>This plan is not available. <Link to="/catalogue">Back to the catalogue</Link></p>;

  const { pricing_keys: pricing, input_options: options, detail_keys: details } = plan.inputs;
  const set = (k: string, v: string) => { setAnswers({ ...answers, [k]: v }); setQuote(null); setFrequency(""); };
  const toggle = (id: string) => { setMembers(members.includes(id) ? members.filter((m) => m !== id) : [...members, id]); setQuote(null); };

  const inputs = () => {
    const out: Record<string, string | number> = {};
    for (const k of pricing) out[k] = options[k] || !/^\d+$/.test(answers[k] ?? "") ? answers[k] : Number(answers[k]);
    for (const [k, kind] of Object.entries(details)) out[k] = kind === "money" ? Number(answers[k]) : (answers[k] ?? "").trim();
    return out;
  };

  async function getQuote(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      setQuote(await api<Quote>("/api/quotes", { method: "POST", body: { plan_id: plan!.id, inputs: inputs(), member_ids: members } }));
    } catch (err) { setError(say(err)); } finally { setBusy(false); }
  }

  async function send() {
    setBusy(true); setError("");
    try {
      await api("/api/applications", {
        method: "POST", idempotent: key.current,
        body: { plan_id: plan!.id, inputs: inputs(), member_ids: members, frequency },
      });
      navigate("/applications");
    } catch (err) { setError(say(err)); } finally { setBusy(false); }
  }

  return (
    <>
      <h1>{product.name}: {plan.name}</h1>
      <ErrorBox>{error}</ErrorBox>
      <form className="card stack" onSubmit={getQuote}>
        {pricing.map((k) =>
          options[k] ? (
            <div className="field" key={k}>
              <label htmlFor={`in-${k}`}>{words(k)}</label>
              <select id={`in-${k}`} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required>
                <option value="">Choose</option>
                {options[k].map((o) => <option key={o} value={o}>{words(String(o))}</option>)}
              </select>
            </div>
          ) : (
            <Field key={k} label={words(k)} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required />
          ),
        )}
        {Object.entries(details).map(([k, kind]) => (
          <Field key={k} label={words(k)} type={kind === "money" ? "number" : "text"} min={kind === "money" ? 1 : undefined}
            value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required />
        ))}
        {(deps.data?.length ?? 0) > 0 && (
          <fieldset>
            <legend>Who else is covered</legend>
            {deps.data!.map((d) => (
              <label key={d.id} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
                <input type="checkbox" checked={members.includes(d.id)} onChange={() => toggle(d.id)} />
                {d.full_name} ({d.relation})
              </label>
            ))}
          </fieldset>
        )}
        <button className="btn" disabled={busy}>Get quote</button>
      </form>

      {quote && (
        <section className="card stack" style={{ marginTop: 16 }} aria-label="Your quote">
          <h2>Your quote</h2>
          <dl className="facts">
            {quote.lines.map((l) => (<><dt key={`t${l.label}`}>{l.label}</dt><dd key={`d${l.label}`}>{money(l.amount)}</dd></>))}
            {Number(quote.discount_percent) > 0 && <><dt>Employee discount</dt><dd>{Number(quote.discount_percent)}%</dd></>}
            <dt>You pay</dt><dd><strong>{money(quote.net)}</strong></dd>
          </dl>
          <fieldset>
            <legend>How would you like it taken from your salary?</legend>
            {quote.payroll_options.map((o) => (
              <label key={o.frequency} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
                <input type="radio" name="freq" value={o.frequency} checked={frequency === o.frequency} onChange={() => setFrequency(o.frequency)} />
                {o.count} {o.count === 1 ? "payment" : "payments"}, {money(o.first_amount)} {o.count > 1 ? "each" : ""}
              </label>
            ))}
          </fieldset>
          <button className="btn" onClick={send} disabled={busy || !frequency}>Send request</button>
          <p className="hint">Underwriting reviews your request. You give payroll consent from My requests.</p>
        </section>
      )}
    </>
  );
}
