import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import { emptyTerms, FIELD_TYPES, formFromTerms, ratesFromRows, rateColumns, rowsFromRates, termsFromForm } from "../catalogue/model";
import type { FieldType, FormField, PlanDocument, Options, PlanRecord, ProductRecord, RateRow, Strategy, TermsForm } from "../catalogue/model";

const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.");
const PERIODS: [string, string][] = [["year", "Per year, taken from salary monthly, quarterly, half-yearly or yearly"], ["month", "Per month"], ["trip", "Per trip, paid once"]];

function PlanForm({ product, strategy, plan, manage, onSaved }: {
  product: ProductRecord; strategy: Strategy; plan: PlanRecord | null; manage: boolean; onSaved: (p: PlanRecord, message: string) => void;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(plan?.name ?? "");
  const [code, setCode] = useState(plan?.code ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [sum, setSum] = useState(plan?.sum_insured ? String(Number(plan.sum_insured)) : "");
  const [from, setFrom] = useState(plan?.effective_from ?? "");
  const [to, setTo] = useState(plan?.effective_to ?? "");
  const [terms, setTerms] = useState<TermsForm>(plan ? formFromTerms(plan.terms) : emptyTerms());
  const [problem, setProblem] = useState("");
  const has = (key: string) => strategy.term_keys.includes(key);
  const set = (patch: Partial<TermsForm>) => setTerms({ ...terms, ...patch });
  const setDoc = (i: number, patch: Partial<PlanDocument>) => set({ documents: terms.documents.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const setField = (i: number, patch: Partial<FormField>) => set({ formFields: terms.formFields.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    const common = { name: name.trim(), description: description.trim() || null, sum_insured: sum.trim() || null, terms: termsFromForm(terms, strategy.term_keys) };
    try {
      if (!plan) {
        const made = await api<PlanRecord>("/api/underwriting/plans", {
          method: "POST", body: { ...common, product_id: product.id, code: code.trim(), ...(from ? { effective_from: from } : {}) },
        });
        navigate(`/catalogue/${product.id}/plans/${made.id}`, { replace: true, state: { added: true } });
      } else {
        const saved = await api<PlanRecord>(`/api/underwriting/plans/${plan.id}`, {
          method: "PATCH", body: { ...common, version: plan.version, effective_from: from || undefined, effective_to: to || null },
        });
        onSaved(saved, "Plan saved.");
      }
    } catch (err) { setProblem(say(err)); }
  }

  return (
    <form className="cat-section stack" onSubmit={save} aria-labelledby="plan-h">
      <h2 id="plan-h">{plan ? "Plan details" : "New plan"}</h2>
      <ErrorBox>{problem}</ErrorBox>
      <fieldset className="plan-body" disabled={!manage}>
        <section className="plan-sec" aria-label="Basics">
          <h3>Basics</h3>
          <div className="cols">
            <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} hint="Shown to employees." />
            <Field label="Code" value={code} onChange={(e) => setCode(e.target.value)} required disabled={!!plan} hint="Lowercase letters, digits and dashes. It cannot be changed later." />
          </div>
          <div className="field">
            <label htmlFor="pl-desc">Description</label>
            <textarea id="pl-desc" rows={2} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="cols">
            <Field label="Sum insured (PKR)" type="number" min={0} step="0.01" value={sum} onChange={(e) => setSum(e.target.value)} hint="Leave empty when the cover has no single limit." />
            <div className="field">
              <label htmlFor="pl-period">How the premium is counted</label>
              <select id="pl-period" value={terms.period} onChange={(e) => set({ period: e.target.value })}>
                {PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <div className="cols">
            <Field label="On sale from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} hint={plan ? undefined : "Leave empty to start today."} />
            {plan && <Field label="On sale until" type="date" value={to} onChange={(e) => setTo(e.target.value)} hint="Leave empty for no end date." />}
          </div>
        </section>

        <section className="plan-sec" aria-label="Cover">
          <h3>What the plan says</h3>
          <p className="hint">Shown to employees on the plan card and in the policy. One item per line.</p>
          <div className="cols">
            <div className="field">
              <label htmlFor="pl-ben">What it covers</label>
              <textarea id="pl-ben" rows={5} value={terms.benefits} onChange={(e) => set({ benefits: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pl-exc">What it does not cover</label>
              <textarea id="pl-exc" rows={5} value={terms.exclusions} onChange={(e) => set({ exclusions: e.target.value })} />
            </div>
          </div>
        </section>

        {(has("age_basis") || has("adult_ages") || has("child_ages") || has("round_to")) && (
          <section className="plan-sec" aria-label="Eligibility">
            <h3>Eligibility and rounding</h3>
            {has("age_basis") && (
              <div className="field">
                <label htmlFor="pl-basis">Age counts on</label>
                <select id="pl-basis" value={terms.ageBasis} onChange={(e) => set({ ageBasis: e.target.value })}>
                  <option value="">Age today</option><option value="last_birthday">Last birthday</option><option value="next_birthday">Next birthday</option>
                </select>
              </div>
            )}
            {has("adult_ages") && (
              <div className="cols">
                <Field label="Adults eligible from age" type="number" min={0} max={120} value={terms.adultFrom} onChange={(e) => set({ adultFrom: e.target.value })} />
                <Field label="Adults eligible up to age" type="number" min={0} max={120} value={terms.adultTo} onChange={(e) => set({ adultTo: e.target.value })} />
              </div>
            )}
            {has("child_ages") && (
              <div className="cols">
                <Field label="Children eligible from age" type="number" min={0} max={120} value={terms.childFrom} onChange={(e) => set({ childFrom: e.target.value })} />
                <Field label="Children eligible up to age" type="number" min={0} max={120} value={terms.childTo} onChange={(e) => set({ childTo: e.target.value })} />
              </div>
            )}
            {has("round_to") && <Field label="Round the premium to the nearest (PKR)" type="number" min={1} max={1000} value={terms.roundTo} onChange={(e) => set({ roundTo: e.target.value })} hint="Leave empty for no rounding." />}
          </section>
        )}

        {has("pricing_keys") && (
          <fieldset className="plan-sec">
            <legend>Questions that decide the price</legend>
            <p className="hint">The employee answers these. Each answer picks a row of the rate table. Use a short name with letters and underscores, such as trip or tier. List the answers allowed, separated by commas, or leave them empty to accept any answer.</p>
            {terms.questions.map((q, i) => (
              <div className="item-card" key={i}>
                <div className="item-head"><strong>Question {i + 1}</strong>
                  <button type="button" className="btn ghost sm" onClick={() => set({ questions: terms.questions.filter((_, j) => j !== i) })}>Remove question {i + 1}</button></div>
                <div className="cols">
                  <Field label={`Question ${i + 1} name`} value={q.key} onChange={(e) => set({ questions: terms.questions.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })} />
                  <Field label={`Question ${i + 1} allowed answers`} value={q.options} onChange={(e) => set({ questions: terms.questions.map((x, j) => (j === i ? { ...x, options: e.target.value } : x)) })} />
                </div>
              </div>
            ))}
            <div><button type="button" className="btn ghost" onClick={() => set({ questions: [...terms.questions, { key: "", options: "" }] })}>Add a question</button></div>
          </fieldset>
        )}

        {has("detail_keys") && (
          <fieldset className="plan-sec">
            <legend>Details collected for underwriting</legend>
            <p className="hint">Asked on the purchase form and shown to the underwriter, but they do not change the price.</p>
            {terms.details.map((d, i) => (
              <div className="item-card" key={i}>
                <div className="item-head"><strong>Detail {i + 1}</strong>
                  <button type="button" className="btn ghost sm" onClick={() => set({ details: terms.details.filter((_, j) => j !== i) })}>Remove detail {i + 1}</button></div>
                <div className="cols">
                  <Field label={`Detail ${i + 1} name`} value={d.key} onChange={(e) => set({ details: terms.details.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })} />
                  <div className="field">
                    <label htmlFor={`dk-${i}`}>Detail {i + 1} type</label>
                    <select id={`dk-${i}`} value={d.kind} onChange={(e) => set({ details: terms.details.map((x, j) => (j === i ? { ...x, kind: e.target.value as "text" | "money" } : x)) })}>
                      <option value="text">Text</option><option value="money">Amount</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
            <div><button type="button" className="btn ghost" onClick={() => set({ details: [...terms.details, { key: "", kind: "text" }] })}>Add a detail</button></div>
          </fieldset>
        )}

        {(has("family_cover") && (product.category === "health" || product.category === "life") || has("buy_for_family") || has("takaful") || has("charges")) && (
          <section className="plan-sec" aria-label="Options">
            <h3>Options and charges</h3>
            {has("family_cover") && (product.category === "health" || product.category === "life") && (
              <label className="check"><input type="checkbox" checked={terms.familyCover ?? product.category === "health"} onChange={(e) => set({ familyCover: e.target.checked })} />
                Employees can cover family members on this plan</label>
            )}
            {has("buy_for_family") && (
              <label className="check"><input type="checkbox" checked={terms.buyForFamily ?? true} onChange={(e) => set({ buyForFamily: e.target.checked })} />
                Employees can buy this plan for a family member they pay for</label>
            )}
            {has("takaful") && (
              <>
                <label className="check"><input type="checkbox" checked={terms.takaful} onChange={(e) => set({ takaful: e.target.checked })} />
                  This is a takaful plan (shown to employees as a contribution, not a premium)</label>
                {terms.takaful && <div className="indent"><Field label="Wakala fee (% of the contribution)" type="number" min={0} max={100} step="0.01" value={terms.wakalaFee} onChange={(e) => set({ wakalaFee: e.target.value })} hint="Shown to the employee as part of the contribution, not added to it. Leave empty to show none." /></div>}
              </>
            )}
            {has("charges") && (
              <div className="field">
                <label htmlFor="in-charges">Taxes and fees on top of the premium</label>
                <textarea id="in-charges" rows={3} value={terms.charges} onChange={(e) => set({ charges: e.target.value })} placeholder={"Sales tax: 16%\nPolicy fee: 50"} />
                <p className="hint">One per line. A percent is taken on the premium after the employee discount; a plain number is a fixed amount in PKR. Employees see each line and pay the total. Leave empty for none.</p>
              </div>
            )}
          </section>
        )}

        {has("form") && (
          <fieldset className="plan-sec">
            <legend>Questions for the employee</legend>
            <p className="hint">Asked on the request form for this plan only, after the questions that decide the price. The answers are kept with the request and shown to the underwriter, in the review page and the PDF. They are never put in the email.</p>
            {terms.formFields.map((q, i) => (
              <div className="item-card" key={i}>
                <div className="item-head"><strong>Question {i + 1}</strong>
                  <button type="button" className="btn ghost sm" onClick={() => set({ formFields: terms.formFields.filter((_, j) => j !== i) })}>Remove own question {i + 1}</button></div>
                <div className="cols">
                  <Field label={`Own question ${i + 1}`} value={q.label} maxLength={80} onChange={(e) => setField(i, { label: e.target.value })} />
                  <div className="field">
                    <label htmlFor={`fq-t-${i}`}>Own question {i + 1} answer type</label>
                    <select id={`fq-t-${i}`} value={q.type} onChange={(e) => setField(i, { type: e.target.value as FieldType })}>
                      {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </div>
                {q.type === "choice" && <Field label={`Own question ${i + 1} choices`} value={q.options} onChange={(e) => setField(i, { options: e.target.value })} hint="Separated by commas, at least two." />}
                <Field label={`Own question ${i + 1} help text`} value={q.help} maxLength={200} onChange={(e) => setField(i, { help: e.target.value })} hint="Optional. A line under the question." />
                <label className="check"><input type="checkbox" checked={q.required} onChange={(e) => setField(i, { required: e.target.checked })} />
                  Own question {i + 1} is required</label>
              </div>
            ))}
            {terms.formFields.length === 0 && <p className="empty">No own questions yet.</p>}
            <div><button type="button" className="btn ghost" onClick={() => set({ formFields: [...terms.formFields, { key: "", label: "", type: "text", required: false, options: "", help: "" }] })}>Add an own question</button></div>
          </fieldset>
        )}

        {has("documents") && (
          <fieldset className="plan-sec">
            <legend>Documents to upload</legend>
            <p className="hint">The papers the employee sends with a request for this plan. Leave empty to use the standard set for the product (vehicle and travel plans take their usual papers, other plans take none). A required paper must be sent before the request goes to underwriting. Files are stored encrypted and open only to the provider's underwriters.</p>
            {terms.documents.map((d, i) => (
              <div className="item-card" key={i}>
                <div className="item-head"><strong>Document {i + 1}</strong>
                  <button type="button" className="btn ghost sm" onClick={() => set({ documents: terms.documents.filter((_, j) => j !== i) })}>Remove document {i + 1}</button></div>
                <Field label={`Document ${i + 1}`} value={d.label} maxLength={80} onChange={(e) => setDoc(i, { label: e.target.value })} />
                <label className="check"><input type="checkbox" checked={d.required} onChange={(e) => setDoc(i, { required: e.target.checked })} />
                  Document {i + 1} is required</label>
              </div>
            ))}
            {terms.documents.length === 0 && <p className="empty">No own documents. The standard set for the product is used.</p>}
            {terms.documents.length < 12 && (
              <div><button type="button" className="btn ghost" onClick={() => set({ documents: [...terms.documents, { kind: "", label: "", required: false }] })}>Add a document</button></div>
            )}
          </fieldset>
        )}
      </fieldset>
      {manage && <div style={{ marginTop: 6 }}><button className="btn">{plan ? "Save plan" : "Add plan"}</button></div>}
    </form>
  );
}

function RateTable({ plan, strategy, manage, onSaved }: { plan: PlanRecord; strategy: Strategy; manage: boolean; onSaved: (p: PlanRecord, message: string) => void }) {
  const columns = rateColumns(strategy.rate_shape, plan.terms);
  const [rows, setRows] = useState<RateRow[]>(() => rowsFromRates(columns, plan.rates));
  const [problem, setProblem] = useState("");
  const percent = strategy.rate_method === "percent_of_value";
  const cell = (i: number, c: number, value: string) => setRows(rows.map((r, j) => (j === i ? { ...r, cells: r.cells.map((x, k) => (k === c ? value : x)) } : r)));

  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try {
      const saved = await api<PlanRecord>(`/api/underwriting/plans/${plan.id}/rates`, {
        method: "PUT", body: { rates: ratesFromRows(strategy.rate_method, columns, plan.terms, rows) },
      });
      onSaved(saved, "Rates saved.");
    } catch (err) { setProblem(say(err)); }
  }
  return (
    <form className="cat-section stack" onSubmit={save} aria-labelledby="rates-h">
      <h2 id="rates-h">Rates</h2>
      <p className="hint">
        {percent ? "Each row is a percentage of the insured value. " : "Each row is a fixed amount in PKR. "}
        Saving replaces the whole table. The columns follow the saved plan, so save the plan first after changing its questions.
        {strategy.rate_shape === "pricing_keys" && " Leave an answer on Any to match whatever the employee chooses; the most specific row wins."}
      </p>
      <ErrorBox>{problem}</ErrorBox>
      {plan.rates.length === 0 && rows.length === 0 && <p>No rates yet. Employees cannot buy this plan until it has rates.</p>}
      <div className="tw" tabIndex={0} role="region" aria-label="Rates, scrolls sideways when narrow">
        <table>
          <thead><tr>{columns.map((c) => <th key={c.key}>{words(c.label)}</th>)}<th>{percent ? "Rate (%)" : "Amount (PKR)"}</th><th><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {columns.map((c, k) => (
                  <td key={c.key}>
                    {c.choices ? (
                      <select aria-label={`${words(c.label)}, row ${i + 1}`} value={r.cells[k]} onChange={(e) => cell(i, k, e.target.value)} disabled={!manage}>
                        {c.choices.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : (
                      <input aria-label={`${words(c.label)}, row ${i + 1}`} type={c.number ? "number" : "text"} min={c.number ? 0 : undefined} value={r.cells[k]} onChange={(e) => cell(i, k, e.target.value)} disabled={!manage} />
                    )}
                  </td>
                ))}
                <td><input aria-label={`${percent ? "Rate" : "Amount"}, row ${i + 1}`} inputMode="decimal" value={r.amount} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} disabled={!manage} required /></td>
                <td>{manage && <button type="button" className="btn ghost" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove row {i + 1}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {manage && (
        <div className="row review-actions" style={{ marginTop: 8 }}>
          <button type="button" className="btn ghost" onClick={() => setRows([...rows, { cells: columns.map(() => ""), amount: "" }])}>Add a row</button>
          <button className="btn" disabled={rows.length === 0}>Save rates</button>
        </div>
      )}
    </form>
  );
}

export function PlanEditor() {
  const { productId, planId } = useParams();
  const { can } = useSession();
  const adding = planId === "new";
  const products = useLoad<ProductRecord[]>("/api/underwriting/products");
  const plans = useLoad<PlanRecord[]>(`/api/underwriting/plans?product_id=${productId}`);
  const options = useLoad<Options>("/api/underwriting/options");
  const [latest, setLatest] = useState<PlanRecord | null>(null);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");

  const product = products.data?.find((p) => p.id === productId);
  const strategy = options.data?.strategies.find((s) => s.name === product?.pricing_strategy);
  const loaded = plans.data?.find((p) => p.id === planId);
  const plan = latest && latest.id === planId ? latest : loaded ?? null;
  const back = <Link to={`/catalogue/${productId}`}>Back to {product?.name ?? "product"}</Link>;

  if (!product || !strategy || (!adding && !plan)) {
    const waiting = !(products.error || plans.error || options.error) && (!products.data || !plans.data || !options.data);
    return <>{back}<ErrorBox>{products.error || plans.error || options.error}</ErrorBox>{!waiting && !products.error && !plans.error && !options.error && <p>This plan is not available.</p>}</>;
  }
  const manage = can("plan.manage", product.provider_id);
  const saved = (p: PlanRecord, message: string) => { setLatest(p); setNotice(message); setProblem(""); };

  async function toggleSale() {
    if (!plan) return;
    setProblem(""); setNotice("");
    try {
      const r = plan.is_active
        ? await api<PlanRecord>(`/api/underwriting/plans/${plan.id}`, { method: "DELETE" })
        : await api<PlanRecord>(`/api/underwriting/plans/${plan.id}`, { method: "PATCH", body: { version: plan.version, is_active: true, effective_to: null } });
      saved(r, plan.is_active ? "The plan is retired. Existing policies are not affected." : "The plan is back on sale.");
    } catch (err) { setProblem(say(err)); }
  }

  return (
    <>
      {back}
      <h1 className="review-title">{adding ? `New plan for ${product.name}` : plan!.name}</h1>
      {!adding && (
        <p className="review-status"><span className="pill">{plan!.is_active ? "On sale" : "Retired"}</span> {product.name}</p>
      )}
      <ErrorBox>{problem}</ErrorBox>
      <Notice>{notice}</Notice>
      {!adding && manage && (
        <div className="review-actions" style={{ marginTop: 0 }}>
          <button type="button" className="btn ghost" onClick={() => void toggleSale()}>{plan!.is_active ? "Retire this plan" : "Put back on sale"}</button>
        </div>
      )}
      <PlanForm key={plan ? `${plan.id}-${plan.version}` : "new"} product={product} strategy={strategy} plan={adding ? null : plan} manage={manage} onSaved={saved} />
      {!adding && plan && <RateTable key={`r-${plan.id}-${plan.version}`} plan={plan} strategy={strategy} manage={manage} onSaved={saved} />}
    </>
  );
}
