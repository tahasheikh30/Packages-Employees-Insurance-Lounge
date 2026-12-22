// What the catalogue screens read from the API, and the plain conversions between form fields and the terms and
// rate rows the API stores. Nothing here is specific to one product: the pricing methods and their choices come from
// GET /api/underwriting/options.

export type Strategy = {
  name: string; label: string; summary: string; rate_method: string; rate_shape: "tracker" | "pricing_keys" | "age_band"; term_keys: string[];
};
export type Category = { code: string; label: string; chip: string; sort_order: number; is_active: boolean };
export type IconOption = { code: string; label: string; path: string | null };   // path is null for the built-in icons
export type Options = {
  providers: { id: string; code: string; name: string; kind: string }[]; categories: Category[]; icons: IconOption[]; strategies: Strategy[];
};
export type ProductRecord = {
  id: string; code: string; name: string; category: string; provider: string; provider_id: string; provider_name: string;
  pricing_strategy: string; description: string | null; icon: string | null; is_active: boolean; discount_percent: string;
};
type Criteria = Record<string, string | number | boolean>;
export type Rate = { method: string; criteria: Criteria; amount: string };
export type Terms = Record<string, unknown>;
export type PlanRecord = {
  id: string; product_id: string; code: string; name: string; description: string | null; sum_insured: string | null; terms: Terms;
  is_active: boolean; effective_from: string; effective_to: string | null; version: number; rates: Rate[];
};

// ------------------------------------------------------------------ plan terms
type Question = { key: string; options: string };      // options: comma separated, blank means any answer is accepted
type Detail = { key: string; kind: "text" | "money" };
export type FieldType = "text" | "long_text" | "number" | "date" | "choice" | "yes_no";
export const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: "text", label: "Short text" }, { value: "long_text", label: "Long text" }, { value: "number", label: "Number" },
  { value: "date", label: "Date" }, { value: "choice", label: "Dropdown" }, { value: "yes_no", label: "Yes or no" },
];
/** One paper the plan asks for. A plan with none of its own takes the standard set for its product. */
export type PlanDocument = { kind: string; label: string; required: boolean };
/** One question the employee answers for this plan. `key` stays as saved; a new question gets one made from its label. */
export type FormField = { key: string; label: string; type: FieldType; required: boolean; options: string; help: string };
export type TermsForm = {
  period: string; benefits: string; exclusions: string; roundTo: string; ageBasis: string;
  adultFrom: string; adultTo: string; childFrom: string; childTo: string; questions: Question[]; details: Detail[];
  familyCover: boolean | null; // null: not set, so the category's default applies
  buyForFamily: boolean | null; // null: not set, so employees can buy for a family member
  takaful: boolean;
  wakalaFee: string; // takaful only: the share of the contribution kept as the operator's fee, shown to the employee
  formFields: FormField[]; // the plan's own questions for the employee
  documents: PlanDocument[]; // the papers the plan asks for, instead of the standard set
  charges: string; // taxes and fees, one per line: "Sales tax: 16%" or "Policy fee: 50"
};

export const emptyTerms = (): TermsForm => ({
  period: "year", benefits: "", exclusions: "", roundTo: "", ageBasis: "", adultFrom: "", adultTo: "", childFrom: "", childTo: "", questions: [], details: [], familyCover: null, buyForFamily: null, formFields: [], documents: [], charges: "", takaful: false, wakalaFee: "",
});

const lines = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
/** Whole numbers stay numbers, because rates and answers are matched exactly. */
export const asValue = (t: string): string | number => (/^\d+$/.test(t) ? Number(t) : t);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const ages = (v: unknown): [string, string] => (Array.isArray(v) && v.length === 2 ? [String(v[0]), String(v[1])] : ["", ""]);

export function formFromTerms(terms: Terms): TermsForm {
  const options = (terms.input_options ?? {}) as Record<string, unknown[]>;
  const details = (terms.detail_keys ?? {}) as Record<string, string>;
  const [adultFrom, adultTo] = ages(terms.adult_ages);
  const [childFrom, childTo] = ages(terms.child_ages);
  return {
    period: String(terms.period ?? "year"),
    benefits: list(terms.benefits).join("\n"),
    exclusions: list(terms.exclusions).join("\n"),
    familyCover: typeof terms.family_cover === "boolean" ? terms.family_cover : null,
    buyForFamily: typeof terms.buy_for_family === "boolean" ? terms.buy_for_family : null,
    charges: chargesText(terms.charges),
    formFields: fieldsFromTerms(terms.form),
    documents: documentsFromTerms(terms.documents),
    takaful: terms.takaful === true,
    wakalaFee: terms.wakala_fee_percent == null ? "" : String(terms.wakala_fee_percent),
    roundTo: terms.round_to == null ? "" : String(terms.round_to),
    ageBasis: String(terms.age_basis ?? ""),
    adultFrom, adultTo, childFrom, childTo,
    questions: list(terms.pricing_keys).map((key) => ({ key, options: (options[key] ?? []).map(String).join(", ") })),
    details: Object.entries(details).map(([key, kind]) => ({ key, kind: kind === "money" ? "money" : "text" })),
  };
}

const documentsFromTerms = (value: unknown): PlanDocument[] =>
  (Array.isArray(value) ? (value as { kind: string; label: string; required?: boolean }[]) : []).map((d) => ({ kind: d.kind, label: d.label, required: d.required === true }));

function documentsToTerms(documents: PlanDocument[]): PlanDocument[] {
  const used = new Set(documents.map((d) => d.kind.trim()).filter(Boolean));
  return documents.filter((d) => d.label.trim()).map((d) => {
    const kind = d.kind.trim() || keyFor(d.label, used);
    used.add(kind);
    return { kind, label: d.label.trim(), required: d.required };
  });
}

type StoredField = { key: string; label: string; type: FieldType; required?: boolean; options?: string[]; help?: string };

const fieldsFromTerms = (value: unknown): FormField[] =>
  (Array.isArray(value) ? (value as StoredField[]) : []).map((f) => ({
    key: f.key, label: f.label, type: f.type, required: f.required === true, options: (f.options ?? []).join(", "), help: f.help ?? "",
  }));

/** A short lowercase key from a question's label, different from the keys already used. */
export function keyFor(label: string, used: Set<string>): string {
  const base = (label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").replace(/^[0-9]+/, "") || "question").slice(0, 36);
  let key = base, n = 2;
  while (used.has(key)) key = `${base}_${n++}`;
  return key;
}

function fieldsToTerms(fields: FormField[]): StoredField[] {
  const used = new Set(fields.map((f) => f.key.trim()).filter(Boolean));
  return fields.filter((f) => f.label.trim()).map((f) => {
    const key = f.key.trim() || keyFor(f.label, used);
    used.add(key);
    return {
      key, label: f.label.trim(), type: f.type, required: f.required,
      ...(f.type === "choice" ? { options: f.options.split(",").map((o) => o.trim()).filter(Boolean) } : {}),
      ...(f.help.trim() ? { help: f.help.trim() } : {}),
    };
  });
}

type Charge = { label: string; percent?: string; amount?: string };

const chargesText = (value: unknown): string =>
  (Array.isArray(value) ? (value as Charge[]) : []).map((c) => `${c.label}: ${c.percent != null ? `${c.percent}%` : c.amount}`).join("\n");

/** "Sales tax: 16%" is a share of the premium, "Policy fee: 50" a fixed amount. A line that does not fit is kept as typed, so the server explains it. */
export function parseCharges(text: string): Charge[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
    const at = line.lastIndexOf(":");
    const label = (at < 0 ? line : line.slice(0, at)).trim();
    const value = at < 0 ? "" : line.slice(at + 1).trim();
    return value.endsWith("%") ? { label, percent: value.slice(0, -1).trim() } : { label, amount: value };
  });
}

/** Only the keys the pricing method accepts are sent, so an unused field can never be rejected. */
export function termsFromForm(f: TermsForm, allowed: string[]): Terms {
  const out: Terms = {};
  const put = (key: string, value: unknown) => { if (allowed.includes(key)) out[key] = value; };
  put("period", f.period);
  put("benefits", lines(f.benefits));
  put("exclusions", lines(f.exclusions));
  if (f.roundTo.trim()) put("round_to", Number(f.roundTo));
  if (f.familyCover !== null) put("family_cover", f.familyCover);
  if (f.takaful) put("takaful", true);
  if (f.takaful && f.wakalaFee.trim()) put("wakala_fee_percent", f.wakalaFee.trim());
  if (f.formFields.some((x) => x.label.trim())) put("form", fieldsToTerms(f.formFields));
  if (f.documents.some((x) => x.label.trim())) put("documents", documentsToTerms(f.documents));
  if (f.charges.trim()) put("charges", parseCharges(f.charges));
  if (f.buyForFamily !== null) put("buy_for_family", f.buyForFamily);
  if (f.ageBasis) put("age_basis", f.ageBasis);
  if (f.adultFrom.trim() && f.adultTo.trim()) put("adult_ages", [Number(f.adultFrom), Number(f.adultTo)]);
  if (f.childFrom.trim() && f.childTo.trim()) put("child_ages", [Number(f.childFrom), Number(f.childTo)]);
  const questions = f.questions.map((q) => ({ ...q, key: q.key.trim() })).filter((q) => q.key);
  put("pricing_keys", questions.map((q) => q.key));
  put("input_options", Object.fromEntries(questions.filter((q) => q.options.trim()).map((q) => [q.key, q.options.split(",").map((o) => o.trim()).filter(Boolean).map(asValue)])));
  put("detail_keys", Object.fromEntries(f.details.map((d) => ({ ...d, key: d.key.trim() })).filter((d) => d.key).map((d) => [d.key, d.kind])));
  return out;
}

// ------------------------------------------------------------------ rate table
type Column = { key: string; label: string; choices?: { value: string; label: string }[]; number?: boolean };
export type RateRow = { cells: string[]; amount: string };

/** The columns a rate row has: set by the pricing method, and for fixed-amount products by the plan's own questions. */
export function rateColumns(shape: Strategy["rate_shape"], terms: Terms): Column[] {
  if (shape === "tracker") {
    return [{ key: "tracker", label: "Tracker fitted", choices: [{ value: "", label: "Either" }, { value: "true", label: "Yes" }, { value: "false", label: "No" }] }];
  }
  if (shape === "age_band") return [{ key: "age_min", label: "Age from", number: true }, { key: "age_max", label: "Age to", number: true }];
  const options = (terms.input_options ?? {}) as Record<string, unknown[]>;
  return list(terms.pricing_keys).map((key) => ({
    key, label: key,
    choices: options[key]?.length ? [{ value: "", label: "Any" }, ...options[key].map((o) => ({ value: String(o), label: String(o) }))] : undefined,
  }));
}

export function rowsFromRates(columns: Column[], rates: Rate[]): RateRow[] {
  return rates.map((r) => ({ cells: columns.map((c) => (c.key in r.criteria ? String(r.criteria[c.key]) : "")), amount: r.amount }));
}

export function ratesFromRows(method: string, columns: Column[], terms: Terms, rows: RateRow[]): Rate[] {
  const options = (terms.input_options ?? {}) as Record<string, unknown[]>;
  return rows.map((row) => {
    const criteria: Criteria = {};
    columns.forEach((c, i) => {
      const cell = row.cells[i].trim();
      if (!cell) return;
      if (c.key === "tracker") criteria[c.key] = cell === "true";
      else if (c.number) criteria[c.key] = Number(cell);
      else criteria[c.key] = (options[c.key]?.find((o) => String(o) === cell) as string | number | undefined) ?? asValue(cell);
    });
    return { method, criteria, amount: row.amount.trim() };
  });
}
