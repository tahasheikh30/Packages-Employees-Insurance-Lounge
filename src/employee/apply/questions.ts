/** What a plan asks for and how the answers are sent. No React here, so every rule can be tested on its own. */
import { words } from "../../shared/format";
import type { Choice, OwnQuestion, Plan } from "./types";

export type Answers = Record<string, string>;
export type Question = { key: string; kind: string };
/** Vehicle and travel plans have a page layout of their own; every other plan shares one. */
export type FormKind = "motor" | "travel" | "general";

// What the IGI form calls each question. Anything not listed falls back to the key spelled out.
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
// SAP does not hold these, so the employee answers them. They sit with the employee's own details, in this order.
const PROFILE_KEYS = ["source_of_income", "customer_profile", "politically_exposed", "related_to_pep", "passport_no", "mother_name"];
const BENEFICIARY_KEYS = ["beneficiary_name", "beneficiary_cnic", "beneficiary_relationship", "beneficiary_address"];
const DECLARATION_KEYS = [...Object.keys(DECLARATIONS), "medical_history"];

export const labelFor = (key: string) => LABELS[key] ?? DECLARATIONS[key] ?? words(key);

export function formKind(plan: Plan): FormKind {
  if ("model_year" in plan.inputs.detail_keys) return "motor";
  if ("passport_no" in plan.inputs.detail_keys) return "travel";
  return "general";
}

/** The tracker vendor is only asked when a tracker is fitted, and then it is needed. */
export function questionsAsked(plan: Plan, answers: Answers): Question[] {
  return Object.entries(plan.inputs.detail_keys)
    .filter(([key]) => key !== "tracker_vendor" || answers.tracker === "true")
    .map(([key, kind]) => ({ key, kind }));
}

export function isRequired(plan: Plan, key: string): boolean {
  return key === "tracker_vendor" || !(plan.inputs.optional_keys ?? []).includes(key);
}

/** The questions by the part of the page they belong to. */
export function groupQuestions(asked: Question[]) {
  const pick = (keys: string[]) => asked.filter((q) => keys.includes(q.key));
  const profile = PROFILE_KEYS.flatMap((key) => asked.filter((q) => q.key === key));
  return {
    profile,
    beneficiary: pick(BENEFICIARY_KEYS),
    declarations: pick(DECLARATION_KEYS),
    main: asked.filter((q) => ![...PROFILE_KEYS, ...BENEFICIARY_KEYS, ...DECLARATION_KEYS].includes(q.key)),
  };
}

const answered = (answers: Answers, key: string) => (answers[key] ?? "").trim() !== "";

/** Choices keep the type the server published (a number stays a number, a yes/no stays a boolean). Blank answers are left out. */
export function toInputs(plan: Plan, answers: Answers): Record<string, Choice> {
  const { pricing_keys, input_options } = plan.inputs;
  const out: Record<string, Choice> = {};
  for (const key of pricing_keys) {
    const raw = answers[key];
    if (raw === undefined || raw === "") continue;
    if (input_options[key]) out[key] = input_options[key].find((o) => String(o) === raw) ?? raw;
    else out[key] = /^\d+$/.test(raw) ? Number(raw) : raw;
  }
  for (const { key } of questionsAsked(plan, answers)) if (answered(answers, key)) out[key] = answers[key].trim();
  return out;
}

/** Answers to the plan's own questions, in the type each question asks for. */
export function toOwnAnswers(questions: OwnQuestion[], own: Answers): Record<string, Choice> {
  const typed = (q: OwnQuestion): Choice => {
    if (q.type === "yes_no") return own[q.key] === "yes";
    return q.type === "number" ? Number(own[q.key]) : own[q.key].trim();
  };
  return Object.fromEntries(questions.filter((q) => answered(own, q.key)).map((q) => [q.key, typed(q)]));
}

/** Every question that needs an answer has one, so a price can be worked out. */
export function allAnswered(plan: Plan, answers: Answers, own: Answers): boolean {
  const keys = [...plan.inputs.pricing_keys, ...questionsAsked(plan, answers).map((q) => q.key)];
  const optional = plan.inputs.optional_keys ?? [];
  return keys.every((key) => optional.includes(key) || answered(answers, key))
    && (plan.form ?? []).every((q) => !q.required || answered(own, q.key));
}
