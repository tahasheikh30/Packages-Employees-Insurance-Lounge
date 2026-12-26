import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorText } from "../../shared/api";
import { ErrorBox, Field } from "../../shared/ui";
import { ItemList } from "./ItemList";
import { emptyTerms, FIELD_TYPES, formFromTerms, termsFromForm } from "./model";
import type { FieldType, PlanRecord, ProductRecord, Strategy, TermsForm } from "./model";

const PERIODS: [string, string][] = [["year", "Per year, taken from salary monthly, quarterly, half-yearly or yearly"], ["month", "Per month"], ["trip", "Per trip, paid once"]];

export function PlanForm({ product, strategy, plan, manage, onSaved }: {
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
    } catch (err) { setProblem(errorText(err)); }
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
          <ItemList legend="Questions that decide the price" noun="Question" add="Add a question" blank={{ key: "", options: "" }}
            hint="The employee answers these. Each answer picks a row of the rate table. Use a short name with letters and underscores, such as trip or tier. List the answers allowed, separated by commas, or leave them empty to accept any answer."
            items={terms.questions} onChange={(questions) => set({ questions })}>
            {(q, change, i) => (
              <div className="cols">
                <Field label={`Question ${i + 1} name`} value={q.key} onChange={(e) => change({ key: e.target.value })} />
                <Field label={`Question ${i + 1} allowed answers`} value={q.options} onChange={(e) => change({ options: e.target.value })} />
              </div>
            )}
          </ItemList>
        )}

        {has("detail_keys") && (
          <ItemList legend="Details collected for underwriting" noun="Detail" add="Add a detail" blank={{ key: "", kind: "text" }}
            hint="Asked on the purchase form and shown to the underwriter, but they do not change the price."
            items={terms.details} onChange={(details) => set({ details })}>
            {(d, change, i) => (
              <div className="cols">
                <Field label={`Detail ${i + 1} name`} value={d.key} onChange={(e) => change({ key: e.target.value })} />
                <div className="field">
                  <label htmlFor={`dk-${i}`}>Detail {i + 1} type</label>
                  <select id={`dk-${i}`} value={d.kind} onChange={(e) => change({ kind: e.target.value as "text" | "money" })}>
                    <option value="text">Text</option><option value="money">Amount</option>
                  </select>
                </div>
              </div>
            )}
          </ItemList>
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
          <ItemList legend="Questions for the employee" noun="Question" removeNoun="own question" add="Add an own question" empty="No own questions yet."
            blank={{ key: "", label: "", type: "text", required: false, options: "", help: "" }}
            hint="Asked on the request form for this plan only, after the questions that decide the price. The answers are kept with the request and shown to the underwriter, in the review page and the PDF. They are never put in the email."
            items={terms.formFields} onChange={(formFields) => set({ formFields })}>
            {(q, change, i) => (
              <>
                <div className="cols">
                  <Field label={`Own question ${i + 1}`} value={q.label} maxLength={80} onChange={(e) => change({ label: e.target.value })} />
                  <div className="field">
                    <label htmlFor={`fq-t-${i}`}>Own question {i + 1} answer type</label>
                    <select id={`fq-t-${i}`} value={q.type} onChange={(e) => change({ type: e.target.value as FieldType })}>
                      {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                </div>
                {q.type === "choice" && <Field label={`Own question ${i + 1} choices`} value={q.options} onChange={(e) => change({ options: e.target.value })} hint="Separated by commas, at least two." />}
                <Field label={`Own question ${i + 1} help text`} value={q.help} maxLength={200} onChange={(e) => change({ help: e.target.value })} hint="Optional. A line under the question." />
                <label className="check"><input type="checkbox" checked={q.required} onChange={(e) => change({ required: e.target.checked })} />
                  Own question {i + 1} is required</label>
              </>
            )}
          </ItemList>
        )}

        {has("documents") && (
          <ItemList legend="Documents to upload" noun="Document" add="Add a document" max={12} blank={{ kind: "", label: "", required: false }}
            empty="No own documents. The standard set for the product is used."
            hint="The papers the employee sends with a request for this plan. Leave empty to use the standard set for the product (vehicle and travel plans take their usual papers, other plans take none). A required paper must be sent before the request goes to underwriting. Files are stored encrypted and open only to the provider's underwriters."
            items={terms.documents} onChange={(documents) => set({ documents })}>
            {(d, change, i) => (
              <>
                <Field label={`Document ${i + 1}`} value={d.label} maxLength={80} onChange={(e) => change({ label: e.target.value })} />
                <label className="check"><input type="checkbox" checked={d.required} onChange={(e) => change({ required: e.target.checked })} />
                  Document {i + 1} is required</label>
              </>
            )}
          </ItemList>
        )}
      </fieldset>
      {manage && <div style={{ marginTop: 6 }}><button className="btn pri">{plan ? "Save plan" : "Add plan"}</button></div>}
    </form>
  );
}
