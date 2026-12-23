import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { all, openAt } from "../pages/testkit";
import { sidesOf } from "./history";
import type { PolicyRecord, PolicyRow } from "./history";
import { Policies } from "./Policies";
import { PolicyPage } from "./PolicyPage";

const row = (over: Partial<PolicyRow> = {}): PolicyRow => ({
  id: "p1", status: "active", policy_number: "M-2026-00011", start_date: "2026-03-01", end_date: "2027-02-28", issued_at: "2026-03-01T08:00:00Z",
  product: "Motor", category: "vehicle", plan: "Comprehensive", provider: "IGI General", company: "Packages Ltd", employee_name: "Usman Abbasi", employee_no: "E1107",
  department: "Sales", frequency: "monthly", premium_period: "year", premium_net: "90950.00", premium_charges: "0.00", members_count: 1, cancellation_requested: false, ...over,
});
const found = (...items: PolicyRow[]) => ({ body: { total: items.length, by_status: { active: items.length, pending_number: 0, expired: 4, cancelled: 0 }, items } });
const choices = { body: { companies: [{ id: "c1", name: "Packages Ltd" }, { id: "c2", name: "Packages Lanka" }], products: [{ id: "m", name: "Motor" }] } };
const UW = "GET /api/underwriting/policies";
const pages = { "/policies": <Policies />, "/policies/:id": <PolicyPage /> };

describe("searching the policy history", () => {
  it("finds who bought which policy as you type, with one request for the finished word", async () => {
    const { calls, container } = openAt("/policies", [all("application.read")], {
      [`${UW}?limit=50&offset=0`]: () => found(row(), row({ id: "p2", policy_number: null, employee_name: "Noor Raza", status: "pending_number", start_date: null })),
      [`${UW}/choices`]: () => choices, [`${UW}?limit=50&offset=0&q=usman`]: () => found(row()),
    }, pages);
    expect(await screen.findByText("Noor Raza")).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    await userEvent.setup().type(screen.getByRole("searchbox"), "usman");
    await waitFor(() => expect(screen.queryByText("Noor Raza")).not.toBeInTheDocument());
    expect(screen.getByRole("link", { name: "M-2026-00011" })).toHaveAttribute("href", "/policies/p1");
    expect(calls.filter((c) => c.key.includes("q=")).length).toBe(1);
  });

  it("opens on the filters a dashboard link carries, and clears them", async () => {
    openAt("/policies?status=active&dates=ends&from=2026-12-23&to=2027-01-22", [all("application.read")], {
      [`${UW}?limit=50&offset=0&status=active&date_kind=ends&date_from=2026-12-23&date_to=2027-01-22`]: () => found(row()),
      [`${UW}?limit=50&offset=0&status=active`]: () => found(row({ employee_name: "Someone Else" })), [`${UW}/choices`]: () => choices,
    }, pages);
    expect(await screen.findByText("Usman Abbasi")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Active/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.setup().click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Someone Else")).toBeInTheDocument();
  });

  it("filters by company and says what to do when nothing matches", async () => {
    openAt("/policies", [all("application.read")], {
      [`${UW}?limit=50&offset=0`]: () => found(row()), [`${UW}/choices`]: () => choices, [`${UW}?limit=50&offset=0&company_id=c2`]: () => found(),
    }, pages);
    await screen.findByText("Usman Abbasi");
    await userEvent.setup().selectOptions(await screen.findByLabelText("Company"), "c2");
    expect(await screen.findByText(/No policies match/)).toBeInTheDocument();
  });

  it("reads HR's own companies from the employer's side", async () => {
    openAt("/policies", [{ permission: "enrollment.read", all: false, targets: ["c1"] }], {
      "GET /api/hr/policies?limit=50&offset=0": () => found(row()),
      "GET /api/hr/policies/choices": () => ({ body: { companies: [{ id: "c1", name: "Packages Ltd" }], products: [] } }),
    }, pages);
    expect(await screen.findByText("Usman Abbasi")).toBeInTheDocument();
    expect(screen.queryByLabelText("Company")).not.toBeInTheDocument();          // there is only one
  });

  it("offers both sides only to someone who sees part of each", () => {
    const some = (permission: string) => ({ permission, all: false, targets: ["x"] });
    expect(sidesOf([some("application.read"), some("enrollment.read")])).toEqual(["insurer", "employer"]);
    expect(sidesOf([some("application.read"), all("enrollment.read")])).toEqual(["employer"]);
    expect(sidesOf([all("application.read"), all("enrollment.read")])).toEqual(["insurer"]);
  });
});

describe("one policy", () => {
  const record: PolicyRecord = {
    ...row(), employment_status: "active", bought_for_family: false, requested_at: "2026-02-25T08:00:00Z", approved_at: "2026-02-27T08:00:00Z",
    cancellation_requested_at: null, cancelled_at: null, cancel_effective_date: null, others: [row({ id: "p9", policy_number: "H-2025-00002", product: "Handset" })],
  };

  it("tells its story in order, with the payments, claims and the employee's other policies", async () => {
    openAt("/policies/p1", [all("application.read")], { [`${UW}/p1`]: () => ({ body: {
      ...record, application_id: "a1", members: [{ full_name: "Usman Abbasi", relation: "self" }, { full_name: "Sana", relation: "spouse" }],
      instalments: { planned: 12, taken: 9, total: "90950.00", collected: "68212.50", next_period: "2027-01-01" },
      claims: [{ id: "c", reference: "CLM-7", claim_type: "Theft", status: "settled", incident_date: "2026-05-02" }],
    } }) }, pages);
    expect(await screen.findByRole("heading", { name: "M-2026-00011" })).toBeInTheDocument();
    const history = within(screen.getByRole("region", { name: "History" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(history).toEqual(["25 Feb 2026Usman Abbasi asked for the cover", "27 Feb 2026Approved by underwriting", "1 Mar 2026Issued as M-2026-00011", "1 Mar 2026Cover starts", "28 Feb 2027Cover ends"]);
    expect(screen.getByText("Usman Abbasi, Sana (spouse)")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Payroll deductions" })).toHaveTextContent("PKR 68,212.50 of PKR 90,950 taken, 9 of 12 instalments.");
    expect(screen.getByText("CLM-7")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "H-2025-00002" })).toHaveAttribute("href", "/policies/p9");
    expect(screen.getByRole("link", { name: "Open the request" })).toHaveAttribute("href", "/applications/a1");
  });

  it("shows HR only what the employer is sent", async () => {
    openAt("/policies/p1", [all("enrollment.read")], { "GET /api/hr/policies/p1": () => ({ body: { ...record, others: [] } }) }, pages);
    await screen.findByRole("heading", { name: "M-2026-00011" });
    expect(screen.queryByText(/Claims on this policy/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open the request" })).not.toBeInTheDocument();
  });
});
