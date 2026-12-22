import { describe, expect, it } from "vitest";
import { type Answers, allAnswered, formKind, groupQuestions, isRequired, labelFor, questionsAsked, toInputs, toOwnAnswers } from "./questions";
import type { OwnQuestion, Plan } from "./types";

const plan = (inputs: Partial<Plan["inputs"]>, more: Partial<Plan> = {}): Plan =>
  ({ id: "p", name: "Plan", period: "year", family_cover: false, inputs: { pricing_keys: [], input_options: {}, detail_keys: {}, ...inputs }, ...more });
const own = (key: string, type: OwnQuestion["type"], required = false): OwnQuestion => ({ key, label: key, type, required, options: [], help: "" });

describe("the questions of a plan", () => {
  it("recognises vehicle and travel plans by what they ask", () => {
    expect(formKind(plan({ detail_keys: { model_year: "year" } }))).toBe("motor");
    expect(formKind(plan({ detail_keys: { passport_no: "text" } }))).toBe("travel");
    expect(formKind(plan({ detail_keys: { imei: "imei" } }))).toBe("general");
  });

  it("asks for the tracker vendor only when a tracker is fitted, and then needs it", () => {
    const p = plan({ pricing_keys: ["tracker"], detail_keys: { tracker_vendor: "text" }, optional_keys: ["tracker_vendor"] });
    expect(questionsAsked(p, { tracker: "false" })).toEqual([]);
    expect(questionsAsked(p, { tracker: "true" })).toEqual([{ key: "tracker_vendor", kind: "text" }]);
    expect(isRequired(p, "tracker_vendor")).toBe(true);
  });

  it("puts every question in exactly one group, the employee's own ones in a fixed order", () => {
    const asked = ["mother_name", "destination", "beneficiary_name", "source_of_income", "medical_history"].map((key) => ({ key, kind: "text" }));
    const groups = groupQuestions(asked);
    expect(groups.profile.map((q) => q.key)).toEqual(["source_of_income", "mother_name"]);
    expect(Object.values(groups).flat()).toHaveLength(asked.length);
  });

  it("names a question as the insurer's form does, else spells out its key", () => {
    expect([labelFor("filer"), labelFor("policy_type")]).toEqual(["Filer status", "Policy type"]);
  });
});

describe("the answers as they are sent", () => {
  it("keeps the type the server published and leaves blanks out", () => {
    const p = plan({ pricing_keys: ["tracker", "tier", "days", "code", "blank"], input_options: { tracker: [true, false], tier: [1, 2] }, detail_keys: { note: "text", empty: "text" } });
    const answers: Answers = { tracker: "false", tier: "2", days: "10", code: "a1", blank: "", note: " hi ", empty: "  " };
    expect(toInputs(p, answers)).toEqual({ tracker: false, tier: 2, days: 10, code: "a1", note: "hi" });
  });

  it("gives the plan's own answers the type each question asks for", () => {
    const questions = [own("yes", "yes_no"), own("no", "yes_no"), own("n", "number"), own("t", "text"), own("skipped", "text")];
    expect(toOwnAnswers(questions, { yes: "yes", no: "no", n: "0", t: " x ", skipped: " " })).toEqual({ yes: true, no: false, n: 0, t: "x" });
  });

  it("is ready for a price once every required question has an answer", () => {
    const p = plan({ pricing_keys: ["tier"], detail_keys: { a: "text", b: "text" }, optional_keys: ["b"] }, { form: [own("q", "text", true), own("r", "text")] });
    expect(allAnswered(p, { tier: "1", a: "x" }, { q: "y" })).toBe(true);
    expect(allAnswered(p, { tier: "1", a: " " }, { q: "y" })).toBe(false);
    expect(allAnswered(p, { tier: "1", a: "x" }, {})).toBe(false);
  });
});
