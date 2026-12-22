import { Fragment, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, upload } from "../../shared/api";
import { money, providerName, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import { Footer } from "../../shared/chrome";
import { Icon } from "../../shared/Icon";
import { metaFor } from "../productMeta";
import { BuyingFor, type BuyFor } from "../BuyingFor";
import { CarCompanyField } from "../CarCompanyField";
import { type DocumentSlot, MotorDocuments, documentProblem, slotsFor } from "../MotorDocuments";

type Plan = {
  id: string; name: string; period: string;
  family_cover: boolean; // health and life plans where underwriting allows family members
  documents?: DocumentSlot[] | null; // the papers this plan asks for, set by underwriting (null: the standard set)
  form?: OwnQuestion[]; // this plan's own questions, set by underwriting
  buy_for_family?: boolean; // underwriting lets the employee buy this plan for a family member they pay for
  inputs: {
    pricing_keys: string[]; input_options: Record<string, (string | number | boolean)[]>; detail_keys: Record<string, string>;
    optional_keys?: string[];
  };
};
type OwnQuestion = { key: string; label: string; type: "text" | "long_text" | "number" | "date" | "choice" | "yes_no"; required: boolean; options: string[]; help: string };
type Product = { id: string; name: string; provider: string; plans: Plan[] };
type Employment = {
  id: string; company_name: string; employee_no: string; department: string | null; grade: string | null; status: string;
  full_name: string; work_email: string; mobile: string | null; cnic_last4: string;
  date_of_birth?: string | null; gender?: string | null; profile?: Record<string, string>;
};
type Dependent = { id: string; relation: string; full_name: string; id_number_masked?: string | null };
type Quote = {
  gross: string; discount_percent: string; net: string; consent_text_version: string; lines: { label: string; amount: string }[];
  takaful?: boolean;
  wakala_fee?: string | null;
  charges?: { label: string; amount: string }[];
  payable?: string;
  payroll_options: { frequency: string; count: number; first_amount: string; total: string }[];
};

// What the IGI form calls each vehicle question. Anything not listed falls back to the key spelled out.
const LABELS: Record<string, string> = {
  vehicle_value: "Invoice price (Rs.)", accessories_value: "Accessories value (Rs.)", model_year: "Vehicle manufacture year",
  vehicle_color: "Vehicle color", vehicle_use: "Use of vehicle", filer: "Filer status", tracker: "Tracker device",
  tracker_vendor: "Tracker vendor", engine_no: "Vehicle engine number", chassis_no: "Vehicle chassis number",
  registration_no: "Vehicle registration number", source_of_income: "Source of income", customer_profile: "Profile of customer",
  politically_exposed: "Politically exposed person (PEP)", related_to_pep: "Related to a PEP",
  trip: "Trip type", traveller: "Travel type", duration_days: "Days", travel_from: "Travelling from", destination: "Destination",
  passport_no: "Passport number", mother_name: "Mother's name", beneficiary_name: "Beneficiary name", beneficiary_cnic: "Beneficiary CNIC",
  beneficiary_relationship: "Beneficiary relationship", beneficiary_address: "Beneficiary address",
  medical_history: "Existing ailment or medical history, if any",
};
// What the employee declares on a travel request. Both boxes must be ticked.
const DECLARATIONS: Record<string, string> = {
  declaration_not_for_treatment: "I am not travelling to receive medical treatment, diagnosis or consultation.",
  declaration_good_health: "I am in good health and have never been treated for or advised that I have heart disease, abnormal blood pressure, kidney disease, cancer or diabetes.",
};
// SAP does not hold these, so the employee answers them. They sit with the employee's own details, not the vehicle questions.
const PROFILE_KEYS = ["source_of_income", "customer_profile", "politically_exposed", "related_to_pep", "passport_no", "mother_name"];
const BENEFICIARY_KEYS = ["beneficiary_name", "beneficiary_cnic", "beneficiary_relationship", "beneficiary_address"];
const DECLARATION_KEYS = [...Object.keys(DECLARATIONS), "medical_history"];
const isoDay = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const labelFor = (k: string) => LABELS[k] ?? words(k);
const YEARS = Array.from({ length: new Date().getFullYear() + 2 - 1980 }, (_, i) => String(new Date().getFullYear() + 1 - i));

const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

export function Apply() {
  const { planId } = useParams();
  const products = useLoad<Product[]>("/api/catalogue/products");
  const plan = products.data?.flatMap((p) => p.plans).find((p) => p.id === planId);
  const product = products.data?.find((p) => p.plans.some((pl) => pl.id === planId));
  if (!products.data) return <ErrorBox>{products.error}</ErrorBox>;
  if (!plan || !product) return <p>This plan is not available. <Link to="/">Back to the catalogue</Link></p>;
  return <ApplyForm key={plan.id} product={product} plan={plan} />;
}

function ApplyForm({ product, plan }: { product: Product; plan: Plan }) {
  const navigate = useNavigate();
  const deps = useLoad<Dependent[]>("/api/dependents");
  const jobs = useLoad<Employment[]>("/api/me/employments");
  const [jobId, setJobId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [own, setOwn] = useState<Record<string, string>>({}); // answers to the plan's own questions
  const [members, setMembers] = useState<string[]>([]);
  const [buyFor, setBuyFor] = useState<BuyFor>("self"); // who the plan is bought for; the employee pays either way
  const [insured, setInsured] = useState("");
  const [declared, setDeclared] = useState(false); // the insured family member knows and agrees
  const [result, setResult] = useState<{ body: string; quote: Quote | null; error: string } | null>(null);
  const [frequency, setFrequency] = useState("");
  const [agreed, setAgreed] = useState(""); // the price and instalments the consent box was ticked for
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID()); // the same request on a retry or double click
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const [fileProblems, setFileProblems] = useState<Record<string, string>>({});
  const sent = useRef(new Set<string>()); // documents already uploaded, so a retry sends only what is missing
  const pick = (kind: string, file: File | undefined) => {
    setFiles((f) => ({ ...f, [kind]: file }));
    setFileProblems((p) => ({ ...p, [kind]: file ? documentProblem(file) : "" }));
    sent.current.delete(kind);
  };

  const meta = metaFor(product);
  const { pricing_keys: pricing, input_options: options, detail_keys: details } = plan.inputs;
  const optional = plan.inputs.optional_keys ?? [];
  const motor = "model_year" in details; // vehicle plans ask for the full motor form and take documents
  const travel = "passport_no" in details; // travel plans ask for the trip, beneficiary and declarations and take documents
  const slots = plan.documents ?? slotsFor(motor ? "motor" : travel ? "travel" : ""); // the underwriter's own list, else the standard set
  const hasTracker = answers.tracker === "true";
  // The tracker vendor is only asked when a tracker is fitted, and then it is needed.
  const asked = Object.entries(details).filter(([k]) => k !== "tracker_vendor" || hasTracker);
  const shown = asked.filter(([k]) => !PROFILE_KEYS.includes(k) && !BENEFICIARY_KEYS.includes(k) && !DECLARATION_KEYS.includes(k));
  const beneficiary = asked.filter(([k]) => BENEFICIARY_KEYS.includes(k));
  const declarations = asked.filter(([k]) => DECLARATION_KEYS.includes(k));
  const profileAsked = PROFILE_KEYS.filter((k) => k in details);
  const set = (k: string, v: string) => { setAnswers({ ...answers, [k]: v }); setError(""); };
  const toggle = (id: string) => { setMembers(members.includes(id) ? members.filter((m) => m !== id) : [...members, id]); setError(""); };

  // The employee's own details come from their employee record. They are shown here but can never be edited.
  const active = (jobs.data ?? []).filter((j) => j.status === "active");
  const job = active.find((j) => j.id === jobId) ?? active[0];

  const label = (o: string | number | boolean) => (typeof o === "boolean" ? (o ? "Yes" : "No") : words(String(o)));
  // Choices keep the type the server published (a number stays a number, a yes/no stays a boolean).
  const inputs = () => {
    const out: Record<string, string | number | boolean> = {};
    for (const k of pricing) {
      const raw = answers[k];
      if (raw === undefined || raw === "") continue;
      out[k] = options[k] ? (options[k].find((o) => String(o) === raw) ?? raw) : /^\d+$/.test(raw) ? Number(raw) : raw;
    }
    for (const [k] of asked) {
      const raw = (answers[k] ?? "").trim();
      if (raw !== "") out[k] = raw;
    }
    return out;
  };

  // The price is worked out by itself once every required question is answered, and again whenever an answer changes,
  // so the payment choices sit on the same page as the form. A price always belongs to the answers it was worked out for.
  const ownQuestions = plan.form ?? [];
  const ownAnswers = () => Object.fromEntries(ownQuestions.filter((q) => (own[q.key] ?? "").trim() !== "").map((q) => [q.key, q.type === "yes_no" ? own[q.key] === "yes" : q.type === "number" ? Number(own[q.key]) : own[q.key].trim()]));
  const ownReady = ownQuestions.every((q) => !q.required || (own[q.key] ?? "").trim() !== "");
  const forFamily = buyFor === "family" && plan.buy_for_family !== false;
  const insuredId = forFamily && insured ? { insured_dependent_id: insured } : {};
  const declaration = forFamily && insured ? { insured_declaration: declared } : {};
  const insuredPerson = deps.data?.find((d) => d.id === insured);
  const familyReady = !forFamily || (!!insuredPerson?.id_number_masked && declared);
  const ready = familyReady && ownReady && [...pricing, ...asked.map(([k]) => k)].every((k) => optional.includes(k) || (answers[k] ?? "").trim() !== "");
  const body = JSON.stringify({ plan_id: plan.id, inputs: inputs(), member_ids: forFamily ? [] : members, ...insuredId });
  useEffect(() => {
    if (!ready) return;
    let stale = false;
    const t = window.setTimeout(() => {
      api<Quote>("/api/quotes", { method: "POST", body: JSON.parse(body) })
        .then((q) => { if (!stale) setResult({ body, quote: q, error: "" }); })
        .catch((err) => { if (!stale) setResult({ body, quote: null, error: say(err) }); });
    }, 300);
    return () => { stale = true; window.clearTimeout(t); };
  }, [body, ready]);
  const current = ready && result?.body === body ? result : null;
  const quote = current?.quote ?? null;
  const quoting = ready && !current;
  // A single payroll option (a monthly or per-trip plan) is chosen for the employee.
  const payrollOptions = quote?.payroll_options ?? [];
  const chosen = payrollOptions.some((o) => o.frequency === frequency) ? frequency : payrollOptions.length === 1 ? payrollOptions[0].frequency : "";

  // The tick belongs to one price and one way of paying it: change either and it has to be given again.
  const terms = `${body}|${chosen}`;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!quote || !chosen || agreed !== terms) return;
    const missing = slots.filter((x: DocumentSlot) => x.required && !files[x.kind]).map((x: DocumentSlot) => x.label);
    if (missing.length) { setError(`Please add: ${missing.join(", ")}.`); return; }
    if (Object.values(fileProblems).some(Boolean)) { setError("Fix or remove the documents marked above, then send again."); return; }
    setBusy(true); setError("");
    try {
      const made = await api<{ id: string }>("/api/applications", {
        method: "POST", idempotent: key.current,
        body: { plan_id: plan.id, inputs: inputs(), member_ids: forFamily ? [] : members, ...insuredId, ...declaration, ...(ownQuestions.length ? { answers: ownAnswers() } : {}), frequency: chosen, consent_text_version: quote.consent_text_version, ...(active.length > 1 && job ? { employment_id: job.id } : {}) },
      });
      const failed: string[] = [];
      for (const { kind, label } of slots) {
        const file = files[kind];
        if (!file || sent.current.has(kind)) continue;
        try { await upload(`/api/applications/${made.id}/documents/${kind}`, file); sent.current.add(kind); } catch { failed.push(label); }
      }
      if (failed.length) {
        setError(`Your request was sent, but these documents could not be uploaded: ${failed.join(", ")}. Press the button again to retry them.`);
        return;
      }
      // Underwriting is emailed now, with the PDF and whatever was sent. Not for plans that take no documents.
      if (slots.length) await api(`/api/applications/${made.id}/documents-done`, { method: "POST" });
      navigate("/applications");
    } catch (err) { setError(say(err)); } finally { setBusy(false); }
  }

  const renderDetail = (k: string, kind: string) => {
          const required = !optional.includes(k) || k === "tracker_vendor";
          if (kind === "car_make") return <CarCompanyField key={k} label="Car company" value={answers[k] ?? ""} onChange={(v) => set(k, v)} required={required} />;
          if (kind === "year" || kind === "choice") {
            const list = kind === "year" ? YEARS : (options[k] ?? []).map(String);
            return (
              <div className="field" key={k}>
                <label htmlFor={`in-${k}`}>{labelFor(k)}</label>
                <select id={`in-${k}`} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={required}>
                  <option value="">Choose</option>
                  {list.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            );
          }
          if (kind === "long_text") {
            return (
              <div className="field" key={k}>
                <label htmlFor={`in-${k}`}>{labelFor(k)}</label>
                <textarea id={`in-${k}`} rows={3} maxLength={250} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={required} />
              </div>
            );
          }
          return (
            <Field key={k} label={kind === "imei" ? "Device IMEI" : labelFor(k)} type={kind === "money" ? "number" : "text"} min={kind === "money" ? 1 : undefined}
              inputMode={kind === "imei" ? "numeric" : undefined} hint={kind === "imei" ? "15 digits. Dial *#06# on the phone to see it." : undefined}
              value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={required} />
          );
  };
  const renderExtra = (k: string, kind: string) => {
    const required = !optional.includes(k);
    if (kind === "declaration") {
      return (
        <label key={k} className="check">
          <input type="checkbox" checked={answers[k] === "Yes"} onChange={(e) => set(k, e.target.checked ? "Yes" : "")} required />
          <span>{DECLARATIONS[k] ?? labelFor(k)}</span>
        </label>
      );
    }
    if (kind === "date") {
      return <Field key={k} label={labelFor(k)} type="date" min={isoDay(0)} max={isoDay(365)} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={required} />;
    }
    return renderDetail(k, kind);
  };

  const pricingFields = (
    <>
        {pricing.map((k) =>
          options[k] ? (
            <div className="field" key={k}>
              <label htmlFor={`in-${k}`}>{labelFor(k)}</label>
              <select id={`in-${k}`} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)}>
                <option value="">Choose</option>
                {options[k].map((o) => <option key={String(o)} value={String(o)}>{label(o)}</option>)}
              </select>
            </div>
          ) : (
            <Field key={k} label={labelFor(k)} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)} />
          ),
        )}
    </>
  );
  const familyPicker = (
    <>
        {plan.family_cover && !forFamily && (deps.data?.length ?? 0) > 0 && (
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
    </>
  );
  const ownerNote = motor && forFamily && insuredPerson && (
    <p className="hint">These papers must be in {insuredPerson.full_name}'s name, the person being insured, not yours.</p>
  );
  const questions = (
    <>
        {pricingFields}
        {shown.map(([k, kind]) => renderExtra(k, kind))}
        {familyPicker}
        {ownerNote}
        {motor && <MotorDocuments slots={slots} files={files} problems={fileProblems} onPick={pick} />}
    </>
  );

  return (
    <>
      <div className={`wiz-head ${meta.h}`}>
        <div className="in">
          <div className="row1">
            <button type="button" className="crumb" onClick={() => navigate(`/products/${product.id}`)}><Icon name="cl" size={18} /> {product.name}</button>
          </div>
          <div className="ttl"><span className="ptile"><Icon name={meta.icon} size={24} /></span><h1>{product.name}: {plan.name}</h1></div>
        </div>
      </div>
      <div className="in"><div className="wiz"><div>
      <form className="stack" onSubmit={send} style={{ marginBottom: 40, gap: 24 }}>
        <section className="wcard stack" aria-labelledby="details-title">
        <h2 id="details-title">Your details</h2>
        {job && (
          <div className="mine stack" aria-describedby="mine-note">
            <p className="hint" id="mine-note">These come from your employee record and cannot be changed here. If something is wrong, ask HR to correct it.</p>
            {active.length > 1 && (
              <div className="field">
                <label htmlFor="in-company">Buying through</label>
                <select id="in-company" value={job.id} onChange={(e) => setJobId(e.target.value)}>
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
              {travel && <>
                <Field label="Gender" value={job.gender ? words(job.gender) : "Not on record"} disabled />
                <Field label="Date of birth" value={job.date_of_birth ?? "Not on record"} disabled />
                <Field label="CNIC issuance date" value={job.profile?.cnic_issue_date ?? "Not on record"} disabled />
                <Field label="Phone" value={job.profile?.telephone ?? "Not on record"} disabled />
                <Field label="City" value={job.profile?.city ?? "Not on record"} disabled />
                <Field label="Address" value={job.profile?.address ?? "Not on record"} disabled />
              </>}
              {motor && <>
                <Field label="Father / husband name" value={job.profile?.father_name ?? "Not on record"} disabled />
                <Field label="Gender" value={job.gender ? words(job.gender) : "Not on record"} disabled />
                <Field label="Date of birth" value={job.date_of_birth ?? "Not on record"} disabled />
                <Field label="CNIC issuance date" value={job.profile?.cnic_issue_date ?? "Not on record"} disabled />
                <Field label="Telephone" value={job.profile?.telephone ?? "Not on record"} disabled />
                <Field label="City" value={job.profile?.city ?? "Not on record"} disabled />
                <Field label="Residential address" value={job.profile?.address ?? "Not on record"} disabled />
                <Field label="NTN" value={job.profile?.ntn ?? "Not on record"} disabled />
              </>}
            </div>
          </div>
        )}
        {plan.buy_for_family !== false && (
          <BuyingFor
            buyFor={buyFor}
            insured={insured}
            dependents={deps.data}
            declared={declared}
            onBuyFor={(v) => { setBuyFor(v); setInsured(""); setDeclared(false); setError(""); }}
            onInsured={(v) => { setInsured(v); setDeclared(false); setError(""); }}
            onDeclared={setDeclared}
          />
        )}
        {profileAsked.length > 0 && (
          <div className="ask-grid">
            {profileAsked.map((k) => details[k] === "choice" ? (
              <div className="field" key={k}>
                <label htmlFor={`in-${k}`}>{labelFor(k)}</label>
                <select id={`in-${k}`} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)}>
                  <option value="">Choose</option>
                  {(options[k] ?? []).map((o) => <option key={String(o)} value={String(o)}>{String(o)}</option>)}
                </select>
              </div>
            ) : (
              <Field key={k} label={labelFor(k)} value={answers[k] ?? ""} onChange={(e) => set(k, e.target.value)} required={!optional.includes(k)} />
            ))}
          </div>
        )}
        {!motor && !travel && questions}
        </section>
        {travel && (
          <>
            <section className="wcard stack" aria-labelledby="trip-title">
              <h2 id="trip-title">Trip details</h2>
              {pricingFields}
              {shown.map(([k, kind]) => renderExtra(k, kind))}
              {familyPicker}
            </section>
            <section className="wcard stack" aria-labelledby="beneficiary-title">
              <h2 id="beneficiary-title">Beneficiary details</h2>
              {beneficiary.map(([k, kind]) => renderExtra(k, kind))}
            </section>
            <section className="wcard stack" aria-labelledby="declaration-title">
              <h2 id="declaration-title">Declaration</h2>
              {declarations.map(([k, kind]) => renderExtra(k, kind))}
            </section>
            <section className="wcard stack" aria-labelledby="documents-title">
              <h2 id="documents-title">Documents</h2>
              {ownerNote}
              <MotorDocuments slots={slots} files={files} problems={fileProblems} onPick={pick} />
            </section>
          </>
        )}
        {motor && (
        <section className="wcard stack" aria-labelledby="vehicle-title">
        <h2 id="vehicle-title">Vehicle details</h2>
        {questions}
        </section>
        )}

        {ownQuestions.length > 0 && (
          <section className="wcard stack" aria-labelledby="own-title">
            <h2 id="own-title">More about this cover</h2>
            {ownQuestions.map((q) => {
              const id = `own-${q.key}`;
              const put = (v: string) => { setOwn({ ...own, [q.key]: v }); setError(""); };
              const value = own[q.key] ?? "";
              return (
                <div className="field" key={q.key}>
                  <label htmlFor={id}>{q.label}{q.required ? "" : " (optional)"}</label>
                  {q.type === "long_text" ? <textarea id={id} rows={3} maxLength={500} value={value} onChange={(e) => put(e.target.value)} aria-describedby={q.help ? `${id}-h` : undefined} />
                    : q.type === "choice" || q.type === "yes_no" ? (
                      <select id={id} value={value} onChange={(e) => put(e.target.value)} aria-describedby={q.help ? `${id}-h` : undefined}>
                        <option value="">Choose</option>
                        {q.type === "yes_no" ? <><option value="yes">Yes</option><option value="no">No</option></> : q.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : <input id={id} type={q.type === "number" ? "number" : q.type === "date" ? "date" : "text"} maxLength={q.type === "text" ? 120 : undefined} value={value} onChange={(e) => put(e.target.value)} aria-describedby={q.help ? `${id}-h` : undefined} />}
                  {q.help && <p className="hint" id={`${id}-h`}>{q.help}</p>}
                </div>
              );
            })}
          </section>
        )}
        {!motor && !travel && slots.length > 0 && (
          <section className="wcard stack" aria-labelledby="plan-docs-title">
            <h2 id="plan-docs-title">Documents</h2>
            {ownerNote}
            <MotorDocuments slots={slots} files={files} problems={fileProblems} onPick={pick} />
          </section>
        )}

        <section className="wcard stack" aria-label="Payment details">
          <h2>Payment details</h2>
          <div className="stack" aria-live="polite">
            {!ready && <p className="hint">Answer the questions above and your price and payment options will appear here.</p>}
            {quoting && <p className="hint">Working out your price…</p>}
            {quote && (
              <>
                <dl className="facts">
                  {quote.lines.map((l) => (<Fragment key={l.label}><dt>{l.label}</dt><dd>{money(l.amount)}</dd></Fragment>))}
                  {Number(quote.discount_percent) > 0 && <><dt>Employee discount</dt><dd>{Number(quote.discount_percent)}%</dd></>}
                  {(quote.charges ?? []).length > 0 && <><dt>{quote.takaful ? "Contribution" : "Premium"}</dt><dd>{money(quote.net)}</dd></>}
                  {(quote.charges ?? []).map((c) => (<Fragment key={c.label}><dt>{c.label}</dt><dd>{money(c.amount)}</dd></Fragment>))}
                  <dt>You pay</dt><dd><strong>{money(quote.payable ?? quote.net)}</strong></dd>
                  {quote.takaful && quote.wakala_fee && <><dt>Wakala fee (included)</dt><dd>{money(quote.wakala_fee)}</dd></>}
                </dl>
                <fieldset>
                  <legend>How would you like it taken from your salary?</legend>
                  {quote.payroll_options.map((o) => (
                    <label key={o.frequency} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
                      <input type="radio" name="freq" value={o.frequency} checked={chosen === o.frequency} onChange={() => setFrequency(o.frequency)} required />
                      {o.count} {o.count === 1 ? "payment" : "payments"}, {money(o.first_amount)} {o.count > 1 ? "each" : ""}
                    </label>
                  ))}
                </fieldset>
                {chosen && (
                  <fieldset className="consent">
                    <legend>Payroll consent</legend>
                    <p>
                      I authorise my employer to deduct {money(quote.payable ?? quote.net)} (the {quote.takaful ? "contribution" : "premium"} and any taxes and fees) for this insurance from my salary, in the
                      instalments I chose ({words(chosen).toLowerCase()}), and to pay it to the insurer. I can withdraw this request
                      before it is approved. (Wording version {quote.consent_text_version})
                    </p>
                    <label>
                      <input type="checkbox" checked={agreed === terms} onChange={(e) => setAgreed(e.target.checked ? terms : "")} required />
                      <span>I have read and understood this, and I agree</span>
                    </label>
                  </fieldset>
                )}
              </>
            )}
          </div>
          <ErrorBox>{current?.error || error}</ErrorBox>
          <button className="btn pri lg" disabled={busy || !quote}>Get plan</button>
          <p className="hint">Underwriting reviews your request. Follow it from My requests.</p>
        </section>
      </form>
      </div>
      <aside className="sum">
        <div className="box">
          <h2>Your cover</h2>
          <div className="facts">
            <div><span>Product</span><span>{product.name}</span></div>
            <div><span>Plan</span><span>{plan.name}</span></div>
            <div><span>Provider</span><span>{providerName(product.provider)}</span></div>
            {quote && <div><span>Total</span><span>{money(quote.payable ?? quote.net)}</span></div>}
          </div>
        </div>
      </aside>
      </div></div>
      <Footer />
    </>
  );
}
