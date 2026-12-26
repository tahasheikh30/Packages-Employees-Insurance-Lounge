import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { all, openAt } from "./testkit";
import { HrAccounts } from "./HrAccounts";

const companies = [
  { id: "A", name: "Packages Ltd", is_active: true, last_sent: "2026-11", accounts: [{ id: "u1", username: "hr", email: "hr@pkg.pk", is_active: true }] },
  { id: "B", name: "Packages Lanka", is_active: true, last_sent: null, accounts: [] },
];
const off = { enabled: false, day: 25, time: "09:00", next_send: null };

function open(privileges = [all("user.manage"), all("integration.read"), all("integration.manage")]) {
  return openAt("/hr-accounts", privileges, {
    "GET /api/admin/hr-accounts": () => ({ body: companies }),
    "GET /api/admin/payroll-schedule": () => ({ body: off }),
    "POST /api/admin/users": () => ({ status: 201, body: { id: "u2" } }),
    "PUT /api/admin/payroll-schedule": (body) => ({ body: { ...(body as object), next_send: "2027-01-05T09:30:00+05:00" } }),
  }, { "/hr-accounts": <HrAccounts /> });
}

describe("HR accounts", () => {
  it("shows each company's HR and which company has none", async () => {
    const { container } = open();
    const row = await screen.findByRole("row", { name: /packages ltd/i });
    expect(within(row).getByText("hr@pkg.pk")).toBeInTheDocument();
    expect(within(row).getByText("November 2026")).toBeInTheDocument();
    expect(screen.getByText(/no file will be sent: packages lanka\./i)).toBeInTheDocument();
    await screen.findByRole("form", { name: /schedule/i });
    expect(await axe(container)).toHaveNoViolations();
  });

  it("adds an account for the company chosen from the dropdown, signing in by email", async () => {
    const { calls } = open();
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: /new hr account/i });
    await user.selectOptions(within(form).getByLabelText("Company"), "B");
    await user.type(within(form).getByLabelText(/hr email/i), "Sara+hr@Lanka.lk");
    await user.click(within(form).getByRole("button", { name: /add account/i }));
    expect(await screen.findByText(/temporary password was emailed/i)).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/admin/users")?.body).toEqual(
      { username: "sara_hr@lanka.lk", email: "Sara+hr@Lanka.lk", preset: "company_hr", company_ids: ["B"] });
  });

  it("saves one monthly day and time and says when the next send is", async () => {
    const { calls } = open();
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: /schedule/i });
    await user.click(within(form).getByRole("checkbox"));
    await user.selectOptions(within(form).getByLabelText(/day of the month/i), "5");
    await user.click(within(form).getByRole("button", { name: /save schedule/i }));
    expect(await within(form).findByText(/next send: 5 january 2027/i)).toBeInTheDocument();
    expect(calls.find((c) => c.key === "PUT /api/admin/payroll-schedule")?.body).toEqual({ enabled: true, day: 5, time: "09:00" });
  });

  it("lets a reader of the schedule see it but not change it", async () => {
    open([all("user.read"), all("integration.read")]);
    const form = await screen.findByRole("form", { name: /schedule/i });
    expect(within(form).getByRole("checkbox")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /add account|save schedule/i })).not.toBeInTheDocument();
  });
});
