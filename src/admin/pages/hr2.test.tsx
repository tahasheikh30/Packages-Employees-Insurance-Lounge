import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthGate } from "../../shared/auth/AuthGate";
import { CompanyGate } from "./CompanyGate";
import { Employees } from "./Employees";
import { Enrollments } from "./Enrollments";
import { Reconcile, parseOutcomes } from "./Reconcile";
import { Integrations } from "./Integrations";
import { Companies } from "./Companies";
import { mockApi } from "../../shared/testing";
import { setToken } from "../../shared/session";

const A = { id: "A", code: "pkg", name: "Packages Ltd", is_active: true };
type Grant = { permission: string; all: boolean; targets: string[] };
const grant = (permission: string, ...targets: string[]): Grant => ({ permission, all: targets.length === 0, targets });

function setup(privileges: Grant[], routes: Parameters<typeof mockApi>[0], ui: ReactNode, gate = true) {
  setToken("T");
  const calls = mockApi({
    "GET /api/me": () => ({ body: { id: "u", username: "hr", email: "hr@x.pk", kind: "staff", must_change_password: false, privileges } }),
    "GET /api/hr/companies": () => ({ body: [A] }),
    ...routes,
  });
  render(<MemoryRouter><AuthGate staff>{gate ? <CompanyGate>{ui}</CompanyGate> : ui}</AuthGate></MemoryRouter>);
  return calls;
}
const sent = (calls: { key: string; body: unknown }[], key: string) => calls.find((c) => c.key === key)?.body;

describe("Companies", () => {
  it("renames a company and switches it off only after confirming", async () => {
    const user = userEvent.setup();
    const calls = setup([grant("company.read"), grant("company.manage")], {
      "GET /api/admin/companies": () => ({ body: [A] }),
      "PATCH /api/admin/companies/A": () => ({ body: A }),
    }, <Companies />, false);
    const name = await screen.findByLabelText("Name of pkg");
    await user.clear(name);
    await user.type(name, "Packages Limited");
    await user.click(screen.getByRole("button", { name: "Save name of pkg" }));
    await waitFor(() => expect(sent(calls, "PATCH /api/admin/companies/A")).toEqual({ name: "Packages Limited" }));
    await user.click(await screen.findByRole("button", { name: "Switch off pkg" }));
    expect(calls.filter((c) => c.key.startsWith("PATCH")).length).toBe(1);
    await user.click(screen.getByRole("button", { name: "Yes, switch off pkg" }));
    await waitFor(() => expect(calls.filter((c) => c.key.startsWith("PATCH")).length).toBe(2));
    expect(calls.filter((c) => c.key.startsWith("PATCH"))[1].body).toEqual({ is_active: false });
  });
});

describe("Employees, add and upload", () => {
  const list = { "GET /api/companies/A/employments?limit=50&offset=0": () => ({ body: { total: 1, items: [
    { id: "e1", employee_no: "E1001", full_name: "Amna Khan", department: "Finance", grade: "M2", status: "active", work_email: "a@x.pk" }] } }) };

  it("adds one employee, sending only what was filled in", async () => {
    const user = userEvent.setup();
    const calls = setup([grant("employment.read", "A"), grant("employment.manage", "A")], { ...list, "POST /api/companies/A/employments": () => ({ status: 201, body: {} }) }, <Employees />);
    await user.click(await screen.findByText("Add an employee"));
    await user.type(screen.getByLabelText("Employee number"), "E2002");
    await user.type(screen.getByLabelText("Full name"), "Bilal Raza");
    await user.type(screen.getByLabelText("CNIC"), "4210112345671");
    await user.type(screen.getByLabelText("Work email"), "b@x.pk");
    await user.click(screen.getByRole("button", { name: "Add employee" }));
    await waitFor(() => expect(sent(calls, "POST /api/companies/A/employments")).toEqual({ employee_no: "E2002", full_name: "Bilal Raza", cnic: "4210112345671", work_email: "b@x.pk" }));
    expect(await screen.findByText("Bilal Raza added.")).toBeInTheDocument();
  });

  it("edits an employee, sending only what changed", async () => {
    const user = userEvent.setup();
    const calls = setup([grant("employment.read", "A"), grant("employment.manage", "A")], { ...list, "PATCH /api/companies/A/employments/e1": () => ({ body: {} }) }, <Employees />);
    await user.click(await screen.findByRole("button", { name: "Edit Amna Khan" }));
    const form = within(screen.getByRole("form", { name: "Edit Amna Khan" }));
    const dept = form.getByLabelText("Department");
    await user.clear(dept);
    await user.type(dept, "Audit");
    await user.click(form.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent(calls, "PATCH /api/companies/A/employments/e1")).toEqual({ department: "Audit" }));
  });

  it("uploads the Excel list and shows what was skipped", async () => {
    const user = userEvent.setup();
    const calls = setup([grant("employment.read", "A"), grant("employment.manage", "A")], {
      ...list,
      "POST /api/companies/A/employments/upload": () => ({ body: { total: 3, created: 1, updated: 1, rejected_count: 1, rejected: [{ row: 4, field: "cnic", message: "cnic is required" }] } }),
    }, <Employees />);
    await user.click(await screen.findByText("Upload the employee list"));
    await user.upload(screen.getByLabelText("Excel file"), new File(["x"], "staff.xlsx"));
    await user.click(screen.getByRole("button", { name: "Upload" }));
    expect(await screen.findByText("cnic is required")).toBeInTheDocument();
    expect(sent(calls, "POST /api/companies/A/employments/upload")).toEqual({ file: "staff.xlsx" });
    expect(screen.getByRole("status")).toHaveTextContent("1 added, 1 updated, 1 skipped, out of 3 rows");
  });

  it("offers neither to someone who can only read", async () => {
    setup([grant("employment.read", "A")], list, <Employees />);
    await screen.findByRole("row", { name: /E1001/ });
    expect(screen.queryByText("Add an employee")).not.toBeInTheDocument();
    expect(screen.queryByText("Upload the employee list")).not.toBeInTheDocument();
  });
});

describe("Enrollments", () => {
  it("lists who enrolled, with the premium", async () => {
    setup([grant("enrollment.read", "A")], {
      "GET /api/companies/A/enrollments?limit=50&offset=0": () => ({ body: { total: 1, items: [{
        application_id: "x", employee_name: "Amna Khan", employee_no: "E1001", department: "Finance", product: "Family Health", plan: "Gold",
        application_status: "approved", policy_number: "POL-1", policy_status: "active", premium_net: "12000.00", frequency: "monthly", instalment_amount: "12000.00", members_count: 3 }] } }),
    }, <Enrollments />);
    const row = await screen.findByRole("row", { name: /E1001/ });
    expect(row).toHaveTextContent("Family Health, Gold");
    expect(row).toHaveTextContent("POL-1");
  });
});

describe("Reconcile", () => {
  const items = [
    { employee_no: "E1", employee_name: "Amna Khan", policy_number: "P1", product: "Health", amount: "100.00", status: "approved" },
    { employee_no: "E2", employee_name: "Bilal Raza", policy_number: "P2", product: "Health", amount: "200.00", status: "approved" },
    { employee_no: "E3", employee_name: "Sara Ali", policy_number: "P3", product: "Health", amount: "300.00", status: "scheduled" },
  ];
  it("records a result for each approved deduction, using a file for the ones payroll could not take", async () => {
    const user = userEvent.setup();
    const calls = setup([grant("deduction.read", "A"), grant("deduction.reconcile", "A")], {
      "GET /api/companies/A/deductions?period=2026-12&limit=500&offset=0": () => ({ body: { items } }),
      "POST /api/companies/A/deductions/reconcile": () => ({ body: { period: "2026-12", deducted: 1, failed: 1, amount_deducted: "100.00", amount_failed: "200.00", remaining_approved: 0, skipped: [] } }),
    }, <Reconcile defaultPeriod="2026-12" />);
    await screen.findByText("Amna Khan");
    expect(screen.queryByText("Sara Ali")).not.toBeInTheDocument();           // not approved yet, so nothing to report
    await user.click(screen.getByRole("button", { name: "Mark all deducted" }));
    await user.upload(screen.getByLabelText("Payroll result file (CSV)"), new File(["employee_no,policy_number,outcome\nE2,P2,failed\n"], "result.csv"));
    expect(await screen.findByText(/1 of 1 lines in the file matched/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Record 2 results" }));
    await waitFor(() => expect(sent(calls, "POST /api/companies/A/deductions/reconcile")).toEqual({
      period: "2026-12",
      results: [{ employee_no: "E1", policy_number: "P1", outcome: "deducted" }, { employee_no: "E2", policy_number: "P2", outcome: "failed" }],
    }));
    expect(await screen.findByText(/Recorded 1 deducted/)).toBeInTheDocument();
  });

  it("understands payroll files with or without a heading row", () => {
    const { found, ignored } = parseOutcomes("Employee No;Policy;Outcome\nE1;P1;Deducted\nE2,P2,FAILED\nbad line\n");
    expect([...found.values()]).toEqual(["deducted", "failed"]);
    expect(ignored).toBe(1);
  });
});

describe("Integrations", () => {
  const runs = { total: 1, items: [{ id: "r1", trigger: "manual", status: "finished", started_at: "2026-12-16T09:00:00Z", finished_at: "2026-12-16T09:01:00Z", fetched: 120, created: 3, updated: 5, deactivated: 1, rejected: 2, error: null }] };
  it("starts a sync and shows what each run rejected", async () => {
    const user = userEvent.setup();
    const calls = setup([grant("integration.read"), grant("integration.manage")], {
      "GET /api/integrations/directory/runs?limit=20&offset=0": () => ({ body: runs }),
      "POST /api/integrations/directory/sync": () => ({ status: 202, body: { run_id: "r2", status: "running" } }),
      "GET /api/integrations/directory/runs/r1": () => ({ body: { ...runs.items[0], rejected_detail: [{ employee: "E9", reason: "bad email" }] } }),
    }, <Integrations />, false);
    const row = await screen.findByRole("row", { name: /By hand/ });
    expect(within(row).getByText("120")).toBeInTheDocument();
    await user.click(within(row).getByRole("button", { name: /Details/ }));
    expect(await screen.findByText("E9: bad email")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sync now" }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/integrations/directory/sync")).toBe(true));
    expect(await screen.findByText(/The sync has started/)).toBeInTheDocument();
  });
  it("hides Sync now from someone who can only read", async () => {
    setup([grant("integration.read")], { "GET /api/integrations/directory/runs?limit=20&offset=0": () => ({ body: runs }) }, <Integrations />, false);
    await screen.findByRole("row", { name: /By hand/ });
    expect(screen.queryByRole("button", { name: "Sync now" })).not.toBeInTheDocument();
  });
});
