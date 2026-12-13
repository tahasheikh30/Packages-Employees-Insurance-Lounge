import { Fragment, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { money, providerName, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import { Footer } from "../../shared/chrome";
import { Icon } from "../../shared/Icon";
import { useOptionalSession } from "../../shared/auth/AuthGate";
import { metaFor } from "../productMeta";

type Plan = {
  id: string; name: string; period: string;
  inputs: {
    pricing_keys: string[]; input_options: Record<string, (string | number | boolean)[]>; detail_keys: Record<string, string>;
    optional_keys?: string[];
  };
};
type Product = { id: string; name: string; provider: string; plans: Plan[] };
type Employment = {
  id: string; company_name: string; employee_no: string; department: string | null; grade: string | null; status: string;
  full_name: string; work_email: string; mobile: string | null; cnic_last4: string;
};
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
  const jobs = useLoad<Employment[]>("/api/me/employments");
  const [jobId, setJobId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [members, setMembers] = useState<string[]>([]);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [frequency, setFrequency] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // the same request on a retry or double click

  const me = useOptionalSession()?.me;
  const plan = products.data?.flatMap((p) => p.plans).find((p) => p.id === planId);
  const product = products.data?.find((p) => p.plans.some((pl) => pl.id === planId));
  if (!products.data) return <ErrorBox>{products.error}</ErrorBox>;
  if (!plan || !product) return <p>This plan is not available. <Link to="/">Back to the catalogue</Link></p>;

  const meta = metaFor(product.name);
  const { pricing_keys: pricing, input_options: options, detail_keys: details } = plan.inputs;
  const set = (k: string, v: string) => { setAnswers({ ...answers, [k]: v }); setQuote(null); setFrequency(""); };
  const toggle = (id: string) => { setMembers(members.includes(id) ? members.filter((m) => m !== id) : [...members, id]); setQuote(null); };

  // The employee's own details come from their employee record. They are shown here but can never be edited.
  const active = (jobs.data ?? []).filter((j) => j.status === "active");
  const job = active.find((j) => j.id === jobId) ?? active[0];

  const optional = plan.inputs.optional_keys ?? [];
  const label = (o: string | number | boolean) => (typeof o === "boolean" ? (o ? "Yes" : "No") : words(String(o)));
  // Choices keep the type the server published (a number stays a number, a yes/no stays a boolean).
  const inputs = () => {
    const out: Record<string, string | number | boolean> = {};
    for (const k of pricing) {
      const raw = answers[k];
      if (raw === undefined || raw === "") continue;
      out[k] = options[k] ? (options[k].find((o) => String(o) === raw) ?? raw) : /^\d+$/.test(raw) ? Number(raw) : raw;
    }
    for (const k of Object.keys(details)) {
      const raw = (answers[k] ?? "").trim();
      if (raw !== "") out[k] = raw;
    }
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
        body: { plan_id: plan!.id, inputs: inputs(), member_ids: members, frequency, ...(active.length > 1 && job ? { employment_id: job.id } : {}) },
      });
      navigate("/applications");
    } catch (err) { setError(say(err)); } finally { setBusy(false); }
  }

  return (
    <>
      <div className={`wiz-head ${meta.h}`}>
        <div className="in">
          <div className="row1">
            <button type="button" className="crumb" onClick={() => navigate(`/products/${product.id}`)}><Icon name="cl" size={18} /> {product.name}</button>
            <span className="chip acc"><Icon name="lock" size={13} /> Signed in{me ? ` · ${me.username}` : ""}</span>
          </div>
          <div className="ttl"><span className="ptile"><Icon name={meta.icon} size={24} /></span><h1>{product.name}: {plan.name}</h1></div>
          <ol className="stepper" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
            <li className={quote ? "done" : "cur"}><span className="n">{quote ? <Icon name="check" size={12} /> : 1}</span><b>Your details</b></li>
            <li className={quote ? "cur" : ""}><span className="n">2</span><b>Quote and send</b></li>
          </ol>
        </div>
      </div>
      <ErrorBox>{error}</ErrorBox>
      <div className="in"><div className="wiz"><div>
      <form className="wcard stack" onSubmit={getQuote}>
        {job && (
          <fieldset className="mine" aria-describedby="mine-note">
            <legend>Your details</legend>
            <p className="hint" id="mine-note">These come from your employee record and cannot be changed here. If something is wrong, ask HR to correct it.</p>
            {active.length > 1 && (
              <div className="field">
                <label htmlFor="in-company">Buying through</label>
                <select id="in-company" value={job.id} onChange={(e) => { setJobId(e.target.value); setQuote(null); }}>
                  {active.map((j) => <option key={j.id} value={j.id}>{j.company_name} ({j.employee_no})</option>)}
                </select>
              </div>
            )}
            <div className="mine-grid">
              <Field label="Full name" value={job.full_name} disabled />
              <Field label="Employee number" value={job.employee_no} disabled />
              <Field label="Company" value={job.company_name} disabled />
              <Field label="Department" value={job.department ?? "Not on record"} disabled />
              <Field label="Grade" value={job.grade ?? "Not on record"} disabled />
              <Field label="Work email" value={job.work_email} disabled />
              <Field label="Mobile" value={job.mobile ?? "Not on record"} disabled />
              <Field label="CNIC" value={`Ending in ${job.cnic_last4}`} disabled />
            </div>
          </fieldset>
        )}
        {pricing.map((k) =>
          options[k] ? (
            <div className="field" key={k}>
              <label htmlFor={`in-${k}`}>{words(k)}</label>
              <select id={`in-${k}`} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)}>
                <option value="">Choose</option>
                {options[k].map((o) => <option key={String(o)} value={String(o)}>{label(o)}</option>)}
              </select>
            </div>
          ) : (
            <Field key={k} label={words(k)} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)} />
          ),
        )}
        {Object.entries(details).map(([k, kind]) => (
          <Field key={k} label={words(k)} type={kind === "money" ? "number" : "text"} min={kind === "money" ? 1 : undefined}
            value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)} />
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
        <button className="btn pri lg" disabled={busy}>Get quote</button>
      </form>

      {quote && (
        <section className="wcard stack" style={{ marginTop: 16, marginBottom: 40 }} aria-label="Your quote">
          <h2>Your quote</h2>
          <dl className="facts">
            {quote.lines.map((l) => (<Fragment key={l.label}><dt>{l.label}</dt><dd>{money(l.amount)}</dd></Fragment>))}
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
          <button className="btn pri lg" onClick={send} disabled={busy || !frequency}>Send request</button>
          <p className="hint">Underwriting reviews your request. You give payroll consent from My requests.</p>
        </section>
      )}
      </div>
      <aside className="sum">
        <div className="box">
          <h2>Your cover</h2>
          <div className="facts">
            <div><span>Product</span><span>{product.name}</span></div>
            <div><span>Plan</span><span>{plan.name}</span></div>
            <div><span>Provider</span><span>{providerName(product.provider)}</span></div>
            {quote && <div><span>Total</span><span>{money(quote.net)}</span></div>}
          </div>
        </div>
      </aside>
      </div></div>
      <Footer />
    </>
  );
}
