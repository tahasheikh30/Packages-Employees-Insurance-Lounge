import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { all, openAt } from "./testkit";
import { Catalogue } from "./Catalogue";
import { PlanEditor } from "./PlanEditor";

const options = {
  providers: [{ id: "pv1", code: "igi-general", name: "IGI General Takaful", kind: "general" }],
  categories: ["vehicle", "travel"], icons: ["car", "plane"],
  strategies: [
    { name: "age_band", label: "By age band", summary: "Fixed amount by age.", rate_method: "fixed", rate_shape: "age_band", term_keys: ["period", "age_basis", "adult_ages", "child_ages", "benefits", "exclusions"] },
    { name: "vehicle_value", label: "Percent of value", summary: "Percent.", rate_method: "percent_of_value", rate_shape: "tracker", term_keys: ["period", "round_to", "benefits", "exclusions"] },
  ],
};
const product = { id: "pr1", code: "term-life", name: "Term Life", category: "vehicle", provider: "igi-general", provider_id: "pv1", provider_name: "IGI General Takaful", pricing_strategy: "age_band", description: null, icon: "car", is_active: true, discount_percent: "5.00" };
const plan = { id: "pl1", product_id: "pr1", code: "gold", name: "Gold", description: null, sum_insured: "1000000.00", terms: { period: "year", benefits: ["Death cover"] }, is_active: true, effective_from: "2026-01-01", effective_to: null, version: 2, rates: [{ method: "fixed", criteria: { age_min: 18, age_max: 40 }, amount: "9000.00" }] };
const base = {
  "GET /api/underwriting/products": () => ({ body: [product] }),
  "GET /api/underwriting/plans": () => ({ body: [plan] }),
  "GET /api/underwriting/plans?product_id=pr1": () => ({ body: [plan] }),
  "GET /api/underwriting/options": () => ({ body: options }),
};

describe("Catalogue", () => {
  it("lists products with their pricing method and plans on sale", async () => {
    openAt("/catalogue", [all("plan.read")], base, { "/catalogue": <Catalogue /> });
    const row = await screen.findByRole("row", { name: /Term Life/ });
    expect(row).toHaveTextContent("By age band");
    expect(row).toHaveTextContent("5%");
  });
});

describe("PlanEditor", () => {
  it("saves the rate table with typed age bands", async () => {
    const user = userEvent.setup();
    const { calls } = openAt("/catalogue/pr1/plans/pl1", [all("plan.read"), all("plan.manage")], {
      ...base,
      "PUT /api/underwriting/plans/pl1/rates": () => ({ body: { ...plan, version: 3 } }),
    }, { "/catalogue/:productId/plans/:planId": <PlanEditor /> });
    await screen.findByRole("heading", { name: "Gold" });
    await user.click(screen.getByRole("button", { name: "Add a row" }));
    await user.type(screen.getByLabelText("Age from, row 2"), "41");
    await user.type(screen.getByLabelText("Age to, row 2"), "60");
    await user.type(screen.getByLabelText("Amount, row 2"), "15000");
    await user.click(screen.getByRole("button", { name: "Save rates" }));
    await waitFor(() => expect(calls.find((c) => c.key.startsWith("PUT"))).toBeTruthy());
    expect(calls.find((c) => c.key.startsWith("PUT"))?.body).toEqual({
      rates: [
        { method: "fixed", criteria: { age_min: 18, age_max: 40 }, amount: "9000.00" },
        { method: "fixed", criteria: { age_min: 41, age_max: 60 }, amount: "15000" },
      ],
    });
    expect(await screen.findByText("Rates saved.")).toBeInTheDocument();
  });

  it("creates a plan and sends only the terms this pricing method allows", async () => {
    const user = userEvent.setup();
    const { calls } = openAt("/catalogue/pr1/plans/new", [all("plan.read"), all("plan.manage")], {
      ...base,
      "POST /api/underwriting/plans": () => ({ status: 201, body: { ...plan, id: "pl2", name: "Silver", code: "silver" } }),
      "GET /api/underwriting/plans?product_id=pr1 ": () => ({ body: [] }),
    }, { "/catalogue/:productId/plans/:planId": <PlanEditor />, "/catalogue/:productId/plans/pl2": <p>edit</p> });
    await user.type(await screen.findByLabelText(/^Name/), "Silver");
    await user.type(screen.getByLabelText(/^Code/), "silver");
    await user.type(screen.getByLabelText("What it covers"), "Death cover");
    await user.click(screen.getByRole("button", { name: "Add plan" }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/underwriting/plans")).toBe(true));
    const body = calls.find((c) => c.key.startsWith("POST"))?.body as { terms: Record<string, unknown>; product_id: string };
    expect(body.product_id).toBe("pr1");
    expect(body.terms.benefits).toEqual(["Death cover"]);
    expect(body.terms).not.toHaveProperty("round_to");
  });

  it("is read-only without plan.manage", async () => {
    openAt("/catalogue/pr1/plans/pl1", [all("plan.read")], base, { "/catalogue/:productId/plans/:planId": <PlanEditor /> });
    await screen.findByRole("heading", { name: "Gold" });
    expect(screen.queryByRole("button", { name: "Save plan" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save rates" })).not.toBeInTheDocument();
  });
});
