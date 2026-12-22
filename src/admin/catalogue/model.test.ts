import { describe, expect, it } from "vitest";
import { asValue, emptyTerms, formFromTerms, ratesFromRows, rateColumns, rowsFromRates, termsFromForm } from "./model";
import type { Rate } from "./model";

describe("plan terms", () => {
  const handset = {
    period: "month", benefits: ["Theft", "Screen"], exclusions: ["Loss"], pricing_keys: ["tier"], input_options: { tier: ["gold", 5] },
    detail_keys: { imei: "text", device_value: "money" },
  };

  it("reads taxes and fees from one line each: a percent of the premium or a fixed amount", () => {
    const charges = [{ label: "Sales tax", percent: "16" }, { label: "Policy fee", amount: "50" }];
    const form = formFromTerms({ ...handset, charges });
    expect(form.charges).toBe("Sales tax: 16%\nPolicy fee: 50");
    expect(termsFromForm(form, ["period", "charges"])).toMatchObject({ charges });
    expect(termsFromForm(formFromTerms(handset), ["period", "charges"])).not.toHaveProperty("charges");
  });

  it("round-trips the plan's own questions and makes a key for a new one", () => {
    const form = formFromTerms({ ...handset, form: [{ key: "hospital", label: "Preferred hospital", type: "text", required: true }] });
    expect(form.formFields[0]).toMatchObject({ key: "hospital", required: true });
    const added = { ...form, formFields: [...form.formFields, { key: "", label: "Preferred hospital", type: "choice" as const, required: false, options: "A, B", help: "" }] };
    const out = termsFromForm(added, ["period", "form"]).form as { key: string; options?: string[] }[];
    expect(out.map((q) => q.key)).toEqual(["hospital", "preferred_hospital"]);
    expect(out[1].options).toEqual(["A", "B"]);
    expect(termsFromForm(form, ["period"])).not.toHaveProperty("form");
  });

  it("round-trips the plan's own list of documents and makes a kind from a label", () => {
    const form = formFromTerms({ ...handset, documents: [{ kind: "medical_report", label: "Latest medical report", required: true }] });
    expect(form.documents).toEqual([{ kind: "medical_report", label: "Latest medical report", required: true }]);
    const added = { ...form, documents: [...form.documents, { kind: "", label: "Previous policy copy", required: false }, { kind: "", label: "  ", required: false }] };
    expect(termsFromForm(added, ["period", "documents"]).documents).toEqual([
      { kind: "medical_report", label: "Latest medical report", required: true }, { kind: "previous_policy_copy", label: "Previous policy copy", required: false },
    ]);
    expect(termsFromForm(form, ["period"])).not.toHaveProperty("documents");
  });

  it("keeps takaful and the wakala fee only for a takaful plan the strategy allows", () => {
    const form = formFromTerms({ ...handset, takaful: true, wakala_fee_percent: "30" });
    expect(form).toMatchObject({ takaful: true, wakalaFee: "30" });
    expect(termsFromForm(form, ["period", "takaful", "wakala_fee_percent"])).toMatchObject({ takaful: true, wakala_fee_percent: "30" });
    const conventional = termsFromForm({ ...form, takaful: false }, ["period", "takaful", "wakala_fee_percent"]);
    expect(conventional).not.toHaveProperty("takaful");
    expect(conventional).not.toHaveProperty("wakala_fee_percent");
  });

  it("keeps the buy-for-family setting only when the underwriter set it and the strategy allows it", () => {
    expect(formFromTerms(handset).buyForFamily).toBeNull();
    const off = formFromTerms({ ...handset, buy_for_family: false });
    expect(off.buyForFamily).toBe(false);
    expect(termsFromForm(off, ["period", "buy_for_family"])).toMatchObject({ buy_for_family: false });
    expect(termsFromForm(off, ["period"])).not.toHaveProperty("buy_for_family");
  });

  it("turns stored terms into form fields and back without changing them", () => {
    const form = formFromTerms(handset);
    expect(form.benefits).toBe("Theft\nScreen");
    expect(form.questions).toEqual([{ key: "tier", options: "gold, 5" }]);
    expect(termsFromForm(form, Object.keys(handset))).toEqual(handset);
  });

  it("keeps whole numbers as numbers so they match rates exactly", () => {
    expect(asValue("30")).toBe(30);
    expect(asValue("gold")).toBe("gold");
    expect(asValue("2.5")).toBe("2.5");
  });

  it("sends only what the pricing method accepts", () => {
    const f = { ...emptyTerms(), roundTo: "10", adultFrom: "18", adultTo: "64", questions: [{ key: "tier", options: "" }] };
    expect(Object.keys(termsFromForm(f, ["period", "round_to", "benefits", "exclusions"])).sort()).toEqual(["benefits", "exclusions", "period", "round_to"]);
    const band = termsFromForm({ ...f, ageBasis: "next_birthday" }, ["period", "age_basis", "adult_ages", "child_ages", "benefits", "exclusions"]);
    expect(band).toMatchObject({ age_basis: "next_birthday", adult_ages: [18, 64] });
    expect(band).not.toHaveProperty("child_ages");
  });

  it("drops blank questions and details, and leaves answers open when no options are listed", () => {
    const f = { ...emptyTerms(), questions: [{ key: " ", options: "a" }, { key: "zone", options: "" }], details: [{ key: "", kind: "text" as const }] };
    const t = termsFromForm(f, ["period", "pricing_keys", "input_options", "detail_keys", "benefits", "exclusions"]);
    expect(t.pricing_keys).toEqual(["zone"]);
    expect(t.input_options).toEqual({});
    expect(t.detail_keys).toEqual({});
  });
});

describe("rate rows", () => {
  it("has a tracker column for percentage products and age columns for age bands", () => {
    expect(rateColumns("tracker", {}).map((c) => c.key)).toEqual(["tracker"]);
    expect(rateColumns("age_band", {}).map((c) => c.key)).toEqual(["age_min", "age_max"]);
  });

  it("has one column per pricing question, choosing from its listed answers", () => {
    const cols = rateColumns("pricing_keys", { pricing_keys: ["trip", "days"], input_options: { trip: ["single", "annual"] } });
    expect(cols.map((c) => c.key)).toEqual(["trip", "days"]);
    expect(cols[0].choices?.map((c) => c.value)).toEqual(["", "single", "annual"]);
    expect(cols[1].choices).toBeUndefined();
  });

  it("round-trips tracker rates with yes, no and either", () => {
    const cols = rateColumns("tracker", {});
    const rates: Rate[] = [
      { method: "percent_of_value", criteria: { tracker: true }, amount: "2.5" },
      { method: "percent_of_value", criteria: { tracker: false }, amount: "3" },
      { method: "percent_of_value", criteria: {}, amount: "4" },
    ];
    const rows = rowsFromRates(cols, rates);
    expect(rows.map((r) => r.cells[0])).toEqual(["true", "false", ""]);
    expect(ratesFromRows("percent_of_value", cols, {}, rows)).toEqual(rates);
  });

  it("keeps answer types: numbers from the options stay numbers", () => {
    const terms = { pricing_keys: ["days", "trip"], input_options: { days: [5, 7], trip: ["single"] } };
    const cols = rateColumns("pricing_keys", terms);
    const out = ratesFromRows("fixed", cols, terms, [{ cells: ["7", "single"], amount: " 3650 " }]);
    expect(out).toEqual([{ method: "fixed", criteria: { days: 7, trip: "single" }, amount: "3650" }]);
  });

  it("writes age bands as whole numbers", () => {
    const cols = rateColumns("age_band", {});
    expect(ratesFromRows("fixed", cols, {}, [{ cells: ["18", "30"], amount: "9000" }])[0].criteria).toEqual({ age_min: 18, age_max: 30 });
  });
});
