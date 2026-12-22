import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { all, openAt } from "../pages/testkit";
import { Dashboard } from "./Dashboard";
import type { Sections } from "./types";

const waiting = (counts: Record<string, [number, number | null]>) => Object.fromEntries(Object.entries(counts).map(([s, [count, oldest_days]]) => [s, { count, oldest_days }]));
const book = { active: 40, awaiting_number: 1, ending_soon: 3, cancellation_requests: 1, annual_premium: "1450000.00", products: [{ name: "Motor", policies: 25, annual_premium: "1.00" }] };
const underwriting: Partial<Sections> = {
  requests: { waiting: waiting({ submitted: [2, 9], in_review: [0, null], info_requested: [1, 1], approved: [1, 1] }), months: [{ month: "2026-11", received: 4, issued: 3 }, { month: "2026-12", received: 6, issued: 0 }], average_days: 3.6 },
  policies: book,
  claims: { waiting: waiting({ intimated: [0, null], documents_requested: [0, null], under_review: [0, null], approved: [0, null] }), months: [{ month: "2026-12", reported: 0 }], settled: 0, settled_amount: "0.00", average_days: null },
};
const hr: Partial<Sections> = {
  cover: { ...book, employees: 50, covered: 20, grouped_by: "department", groups: [{ name: "Sales", employees: 10, covered: 4 }] },
  deductions: { months: [{ month: "2026-11", by_status: { approved: { count: 2, amount: "900.00" } } }, { month: "2026-12", by_status: { scheduled: { count: 5, amount: "7000.50" }, approved: { count: 1, amount: "10.00" } } }] },
};
const show = (sections: Partial<Sections>, ...permissions: string[]) =>
  openAt("/", permissions.map(all), { "GET /api/dashboard": () => ({ body: { as_of: "2026-12-23", sections } }) }, { "/": <Dashboard /> });
const tasks = async () => within(await screen.findByRole("region", { name: "Waiting for you" })).queryAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);

describe("the staff dashboard", () => {
  it("lists what waits for an underwriter, with links to each, and leaves out what is empty or waits for the employee", async () => {
    const { container } = show(underwriting, "application.review", "policy.issue", "claim.process");
    expect(await tasks()).toEqual([
      ["2 new requests to reviewThe oldest has waited 9 days", "/applications?status=submitted"],
      ["1 approved request waiting for a policy numberWaiting 1 day", "/applications?status=approved"],
      ["1 employee asking to cancel", "/cancellations"],
    ]);
    expect((await axe(container)).violations).toEqual([]);
  });

  it("gives someone who may only read the figures but no tasks", async () => {
    show(underwriting, "application.read");
    expect(await screen.findByText("Nothing is waiting for you.")).toBeInTheDocument();
    expect(screen.getByText("PKR 1.5M")).toBeInTheDocument();
    expect(screen.getByText("3.6 days")).toBeInTheDocument();
  });

  it("asks HR to approve the month and to record last month's payroll results, but not this month's yet", async () => {
    show(hr, "enrollment.read", "deduction.approve", "deduction.reconcile");
    expect(await tasks()).toEqual([
      ["2 payroll results to record for November 2026PKR 900", "/reconcile?month=2026-11"],
      ["5 deductions to approve for December 2026PKR 7,000.50", "/deductions?month=2026-12"],
    ]);
    expect(screen.getByText("20 of 50")).toBeInTheDocument();
    expect(screen.queryByText("Claims paid")).not.toBeInTheDocument();
  });

  it("shows the same figures as a table for those who do not read the chart", async () => {
    show(underwriting, "application.read");
    const panel = await screen.findByRole("region", { name: "Requests received and policies issued" });
    await userEvent.setup().click(within(panel).getByRole("button", { name: "Show as a table" }));
    expect(within(panel).getByRole("row", { name: "Nov 2026 4 3" })).toBeInTheDocument();
  });

  it("says so when a chart has nothing to draw", async () => {
    show(underwriting, "application.read");
    expect(await screen.findByText("No claims in the last 12 months.")).toBeInTheDocument();
  });

  it("lets someone with several kinds of work switch between them, and shows no switch to anyone else", async () => {
    const first = show({ ...underwriting, ...hr }, "application.read", "enrollment.read");
    expect(await screen.findByText("Request to policy")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Employees and payroll" }));
    expect(screen.getByText("Employees with cover")).toBeInTheDocument();
    expect(screen.queryByText("Request to policy")).not.toBeInTheDocument();
    first.unmount();
    show(hr, "enrollment.read");
    await screen.findByText("Employees with cover");
    expect(screen.queryByRole("group", { name: "Show figures for" })).not.toBeInTheDocument();
  });

  it("shows why it could not load", async () => {
    openAt("/", [all("claim.read")], { "GET /api/dashboard": () => ({ status: 503, body: { detail: "The service is busy" } }) }, { "/": <Dashboard /> });
    expect(await screen.findByRole("alert")).toHaveTextContent("busy");
  });
});
