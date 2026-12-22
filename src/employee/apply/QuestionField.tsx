import { Field } from "../../shared/ui";
import { words } from "../../shared/format";
import { CarCompanyField } from "./CarCompanyField";
import { type Answers, type Question, isRequired, labelFor } from "./questions";
import type { Plan } from "./types";

/** The plan's questions with the answers so far: what every group of fields on the page needs. */
export type Sheet = { plan: Plan; answers: Answers; set: (key: string, value: string) => void };

const YEARS = Array.from({ length: new Date().getFullYear() + 2 - 1980 }, (_, i) => String(new Date().getFullYear() + 1 - i));
const isoDay = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

function SelectField({ name, value, required, options, onChange }: {
  name: string; value: string; required: boolean; options: { value: string; label: string }[]; onChange: (value: string) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={`in-${name}`}>{labelFor(name)}</label>
      <select id={`in-${name}`} value={value} onChange={(e) => onChange(e.target.value)} required={required}>
        <option value="">Choose</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/** One of the plan's detail questions, drawn by its kind. */
function QuestionField({ question: { key, kind }, sheet: { plan, answers, set } }: { question: Question; sheet: Sheet }) {
  const value = answers[key] ?? "";
  const required = isRequired(plan, key);
  const put = (v: string) => set(key, v);
  const asIs = (list: string[]) => list.map((o) => ({ value: o, label: o }));
  switch (kind) {
    case "car_make":
      return <CarCompanyField label="Car company" value={value} onChange={put} required={required} />;
    case "year":
      return <SelectField name={key} value={value} required={required} options={asIs(YEARS)} onChange={put} />;
    case "choice":
      return <SelectField name={key} value={value} required={required} options={asIs((plan.inputs.input_options[key] ?? []).map(String))} onChange={put} />;
    case "long_text":
      return (
        <div className="field">
          <label htmlFor={`in-${key}`}>{labelFor(key)}</label>
          <textarea id={`in-${key}`} rows={3} maxLength={250} value={value} onChange={(e) => put(e.target.value)} required={required} />
        </div>
      );
    case "declaration":
      return (
        <label className="check">
          <input type="checkbox" checked={value === "Yes"} onChange={(e) => put(e.target.checked ? "Yes" : "")} required />
          <span>{labelFor(key)}</span>
        </label>
      );
    case "date":
      return <Field label={labelFor(key)} type="date" min={isoDay(0)} max={isoDay(365)} value={value} onChange={(e) => put(e.target.value)} required={required} />;
    case "money":
      return <Field label={labelFor(key)} type="number" min={1} value={value} onChange={(e) => put(e.target.value)} required={required} />;
    case "imei":
      return (
        <Field label="Device IMEI" type="text" inputMode="numeric" hint="15 digits. Dial *#06# on the phone to see it."
          value={value} onChange={(e) => put(e.target.value)} required={required} />
      );
    default:
      return <Field label={labelFor(key)} type="text" value={value} onChange={(e) => put(e.target.value)} required={required} />;
  }
}

export function QuestionFields({ questions, sheet }: { questions: Question[]; sheet: Sheet }) {
  return <>{questions.map((q) => <QuestionField key={q.key} question={q} sheet={sheet} />)}</>;
}

/** The questions that decide the price. Those with a published list of answers are chosen from it. */
export function PricingFields({ sheet: { plan, answers, set } }: { sheet: Sheet }) {
  const text = (o: string | number | boolean) => (typeof o === "boolean" ? (o ? "Yes" : "No") : words(String(o)));
  return (
    <>
      {plan.inputs.pricing_keys.map((key) => {
        const options = plan.inputs.input_options[key];
        const shared = { value: answers[key] ?? "", required: isRequired(plan, key) };
        return options
          ? <SelectField key={key} name={key} {...shared} options={options.map((o) => ({ value: String(o), label: text(o) }))} onChange={(v) => set(key, v)} />
          : <Field key={key} label={labelFor(key)} {...shared} onChange={(e) => set(key, e.target.value)} />;
      })}
    </>
  );
}
