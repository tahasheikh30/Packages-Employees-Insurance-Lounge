import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthGate } from "../../shared/auth/AuthGate";
import { CompanyGate } from "./CompanyGate";
import { Employees } from "./Employees";
import { Deductions } from "./Deductions";
import { Payroll } from "./Payroll";
import { mockApi } from "../../shared/testing";
import { setToken } from "../../shared/session";

const A = { id: "A", code: "pkg", name: "Packages Ltd", is_active: true };
const B = { id: "B", code: "ptl", name: "Packages Lanka", is_active: true };

type Grant = { permission: string; all: boolean; targets: string[] };
const grant = (permission: string, ...targets: string[]): Grant => ({ permission, all: false, targets });

function setup(privileges: Grant[], routes: Parameters<typeof mockApi>[0], ui: ReactNode, companies = [A, B]) {
  setToken("T");
  const calls = mockApi({
    "GET /api/me": () => ({ body: { id: "u", username: "hr", email: "hr@x.pk", kind: "staff", must_change_password: false, privileges } }),
    "GET /api/hr/companies": () => ({ body: companies }),
    ...routes,
  });
  const view = render(<MemoryRouter><AuthGate staff><CompanyGate>{ui}</CompanyGate></AuthGate></MemoryRouter>);
  return { calls, ...view };
}

describe("CompanyGate", () => {
  it("lets the person choose among their companies and loads the page for the chosen one", async () => {
    const user = userEvent.setup();
    const { calls } = setup([grant("deduction.read", "A", "B")], {
      "GET /api/companies/A/deductions?period=2026-12&limit=200&offset=0": () => ({ body: { period: "2026-12", total: 0, amount_total: "0.00", by_status: {}, items: [] } }),
      "GET /api/companies/B/deductions?period=2026-12&limit=200&offset=0": () => ({ body: { period: "2026-12", total: 0, amount_total: "0.00", by_status: {}, items: [] } }),
    }, <Deductions defaultPeriod="2026-12" />);
    await user.selectOptions(await screen.findByLabelText(/company/i), "B");
    expect(calls.some((c) => c.key.includes("/companies/B/deductions"))).toBe(true);
  });

  it("says so when the account manages no company", async () => {
    setup([grant("deduction.read")], {}, <p>page</p>, []);
    expect(await screen.findByText(/no companies/i)).toBeInTheDocument();
  });
});

describe("Employees", () => {
  it("lists the company's employees and offboards one after confirming", async () => {
    let active = true;
    const calls = setup([grant("employment.read", "A"), grant("employment.manage", "A")], {
      "GET /api/companies/A/employments?limit=50&offset=0": () => ({ body: { total: 1, items: [
        { id: "e1", employee_no: "E1001", full_name: "Amna Khan", department: "Finance", grade: "M2", status: active ? "active" : "inactive", work_email: "a@x.pk" }] } }),
      "POST /api/companies/A/employments/e1/deactivate": () => { active = false; return { body: {} }; },
    }, <Employees />).calls;
    const user = userEvent.setup();
    const row = await screen.findByRole("row", { name: /E1001/ });
    expect(within(row).getByText("E1001")).toBeInTheDocument();
    expect(within(row).queryByText("Amna Khan")).not.toBeInTheDocument();
    await user.click(within(row).getByRole("button", { name: /remove amna khan/i }));
    expect(calls.some((c) => c.key.endsWith("/deactivate"))).toBe(false);
    await user.click(screen.getByRole("button", { name: /yes, remove/i }));
    expect(calls.some((c) => c.key.endsWith("/deactivate"))).toBe(true);
  });

  it("hides removal from someone who can only read", async () => {
    setup([grant("employment.read", "A")], {
      "GET /api/companies/A/employments?limit=50&offset=0": () => ({ body: { total: 1, items: [
        { id: "e1", employee_no: "E1001", full_name: "Amna Khan", department: null, grade: null, status: "active", work_email: "a@x.pk" }] } }),
    }, <Employees />);
    await screen.findByRole("row", { name: /E1001/ });
    expect(screen.queryByRole("button", { name: /remove/i })).not.toBeInTheDocument();
  });
});

const ded = (status = "scheduled") => ({
  period: "2026-12", total: 1, amount_total: "4000.00", by_status: { [status]: 1 },
  items: [{ employee_no: "E1001", employee_name: "Amna Khan", policy_number: "POL-1", product: "Motor", amount: "4000.00", status }],
});

describe("Deductions", () => {
  const url = "GET /api/companies/A/deductions?period=2026-12&limit=200&offset=0";

  it("shows the month's deductions and approves them once", async () => {
    const { calls } = setup([grant("deduction.read", "A"), grant("deduction.approve", "A")], {
      [url]: () => ({ body: ded() }),
      "POST /api/companies/A/deductions/approve": () => ({ body: { period: "2026-12", approved: 1, amount_total: "4000.00" } }),
    }, <Deductions defaultPeriod="2026-12" />);
    const user = userEvent.setup();
    expect(await screen.findByText("Amna Khan")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /approve december 2026/i }));
    await user.click(screen.getByRole("button", { name: /yes, approve/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/approved 1/i);
    expect(calls.find((c) => c.key.endsWith("/approve"))?.body).toEqual({ period: "2026-12" });
  });

  it("offers approval only for companies where the account may approve", async () => {
    setup([grant("deduction.read", "A", "B"), grant("deduction.approve", "B")], {
      [url]: () => ({ body: ded() }),
    }, <Deductions defaultPeriod="2026-12" />);
    await screen.findByText("Amna Khan");
    expect(screen.queryByRole("button", { name: /approve december/i })).not.toBeInTheDocument();
  });

  it("does not offer approval when nothing is waiting", async () => {
    setup([grant("deduction.read", "A"), grant("deduction.approve", "A")], { [url]: () => ({ body: ded("approved") }) }, <Deductions defaultPeriod="2026-12" />);
    await screen.findByText("Amna Khan");
    expect(screen.queryByRole("button", { name: /approve december/i })).not.toBeInTheDocument();
  });

  it("moves between months and explains an empty one", async () => {
    const empty = { period: "2027-01", total: 0, amount_total: "0.00", by_status: {}, items: [] };
    const { calls } = setup([grant("deduction.read", "A")], {
      [url]: () => ({ body: { ...empty, period: "2026-12" } }),
      "GET /api/companies/A/deductions?period=2027-01&limit=200&offset=0": () => ({ body: empty }),
    }, <Deductions defaultPeriod="2026-12" />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /next month/i }));
    expect(await screen.findByText(/nothing is scheduled for january 2027/i)).toBeInTheDocument();
    expect(calls.some((c) => c.key.includes("period=2027-01"))).toBe(true);
    await user.click(screen.getByRole("button", { name: /previous month/i }));
    expect(await screen.findByText(/nothing is scheduled for december 2026/i)).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = setup([grant("deduction.read", "A")], { [url]: () => ({ body: ded() }) }, <Deductions defaultPeriod="2026-12" />);
    await screen.findByText("Amna Khan");
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("Payroll", () => {
  const fmts = "GET /api/companies/A/payroll-formats";
  const exps = "GET /api/companies/A/payroll-exports?limit=50&offset=0";

  it("generates the deduction file for a month and format, and lists it", async () => {
    let made = false;
    const { calls } = setup([grant("payroll.export", "A"), grant("payroll.format_read", "A")], {
      [fmts]: () => ({ body: [{ id: "f1", code: "std", name: "Standard CSV", is_active: true, config: {} }] }),
      [exps]: () => ({ body: { total: made ? 1 : 0, items: made ? [{ id: "x1", period: "2026-12", row_count: 3, total_amount: "9000.00", format: "std", filename: "deductions-pkg-2026-12-x.csv", created_at: "2026-12-11T10:00:00Z" }] : [] } }),
      "POST /api/companies/A/payroll-exports": () => { made = true; return { status: 201, body: {} }; },
    }, <Payroll defaultPeriod="2026-12" />);
    const user = userEvent.setup();
    await user.selectOptions(await screen.findByLabelText(/file format/i), "f1");
    await user.click(screen.getByRole("button", { name: /generate file/i }));
    expect(await screen.findByText("deductions-pkg-2026-12-x.csv")).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/companies/A/payroll-exports")?.body).toEqual({ period: "2026-12", format_id: "f1" });
  });

  it("tells an account without export rights for this company, and asks the server for nothing", async () => {
    const { calls } = setup([grant("payroll.export", "B")], {}, <Payroll defaultPeriod="2026-12" />);
    expect(await screen.findByText(/cannot generate payroll files for packages ltd/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /generate file/i })).not.toBeInTheDocument();
    expect(calls.some((c) => c.key.includes("payroll-"))).toBe(false);
  });

  it("generates for the month chosen with the month buttons", async () => {
    const { calls } = setup([grant("payroll.export", "A"), grant("payroll.format_read", "A")], {
      [fmts]: () => ({ body: [{ id: "f1", code: "std", name: "Standard CSV", is_active: true, config: {} }] }),
      [exps]: () => ({ body: { total: 0, items: [] } }),
      "POST /api/companies/A/payroll-exports": () => ({ status: 201, body: {} }),
    }, <Payroll defaultPeriod="2026-12" />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /next month/i }));
    await user.selectOptions(screen.getByLabelText(/file format/i), "f1");
    await user.click(screen.getByRole("button", { name: /generate file/i }));
    await screen.findByRole("status");
    expect(calls.find((c) => c.key === "POST /api/companies/A/payroll-exports")?.body).toEqual({ period: "2027-01", format_id: "f1" });
  });

  it("downloads a file with the signed-in request", async () => {
    const download = vi.fn();
    setup([grant("payroll.export", "A"), grant("payroll.format_read", "A")], {
      [fmts]: () => ({ body: [] }),
      [exps]: () => ({ body: { total: 1, items: [{ id: "x1", period: "2026-12", row_count: 3, total_amount: "9000.00", format: "std", filename: "f.csv", created_at: "2026-12-11T10:00:00Z" }] } }),
    }, <Payroll defaultPeriod="2026-12" onDownload={download} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /download f\.csv/i }));
    expect(download).toHaveBeenCalledWith("/api/companies/A/payroll-exports/x1/download", "f.csv");
  });
});
