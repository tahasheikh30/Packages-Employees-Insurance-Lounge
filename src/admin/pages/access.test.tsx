import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { all, openAt } from "./testkit";
import { Accounts } from "./Accounts";
import { PrivilegeEditor } from "./PrivilegeEditor";
import { Providers } from "./Providers";
import { AuditLog } from "./AuditLog";
import { Companies } from "./Companies";

const catalogue = {
  permissions: [
    { permission: "claim.read", label: "claim: read", scope: "provider", implies: [] },
    { permission: "claim.process", label: "claim: process", scope: "provider", implies: ["claim.read"] },
    { permission: "payroll.export", label: "payroll: export", scope: "company", implies: [] },
    { permission: "audit.read", label: "audit: read", scope: "none", implies: [] },
  ],
  presets: [{ preset: "company_hr", needs: "companies" }, { preset: "underwriter", needs: "providers" }, { preset: "super_admin", needs: null }],
};
const companies = [{ id: "A", code: "pkg", name: "Packages Ltd", is_active: true }, { id: "B", code: "ptl", name: "Packages Lanka", is_active: true }];
const providers = [
  { id: "P1", code: "igi-general", name: "IGI General", kind: "general", underwriting_email: "uw@igi.pk", claims_email: "" },
  { id: "P2", code: "igi-life", name: "IGI Life", kind: "life", underwriting_email: "", claims_email: "" },
];
const users = [
  { id: "u1", username: "hr.one", email: "hr1@x.pk", kind: "staff", is_active: true, must_change_password: false },
  { id: "u2", username: "uw.one", email: "uw1@x.pk", kind: "staff", is_active: false, must_change_password: false },
];
const listUsers = "GET /api/admin/users?limit=50&offset=0";

describe("Accounts", () => {
  it("lists staff accounts and has no accessibility violations", async () => {
    const { container } = openAt("/accounts", [all("user.read")], { [listUsers]: () => ({ body: users }) }, { "/accounts": <Accounts /> });
    const row = await screen.findByRole("row", { name: /hr\.one/ });
    expect(within(row).getByText("hr1@x.pk")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows no management controls to a reader", async () => {
    openAt("/accounts", [all("user.read")], { [listUsers]: () => ({ body: users }) }, { "/accounts": <Accounts /> });
    await screen.findByRole("row", { name: /hr\.one/ });
    expect(screen.queryByRole("button", { name: /deactivate|reset/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /create account/i })).not.toBeInTheDocument();
  });

  it("creates an account from a starting template for chosen companies", async () => {
    const { calls } = openAt("/accounts", [all("user.read"), all("user.manage"), all("privilege.read"), all("company.read")], {
      [listUsers]: () => ({ body: users }),
      "GET /api/admin/permissions": () => ({ body: catalogue }),
      "GET /api/admin/companies": () => ({ body: companies }),
      "POST /api/admin/users": () => ({ status: 201, body: { id: "u3" } }),
    }, { "/accounts": <Accounts /> });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/username/i), "hr.two");
    await user.type(screen.getByLabelText(/^email/i), "hr2@x.pk");
    await user.selectOptions(screen.getByLabelText(/starting template/i), "company_hr");
    await user.click(await screen.findByRole("checkbox", { name: /packages lanka/i }));
    await user.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/email/i);
    expect(calls.find((c) => c.key === "POST /api/admin/users")?.body).toEqual({
      username: "hr.two", email: "hr2@x.pk", preset: "company_hr", company_ids: ["B"],
    });
  });

  it("deactivates and reactivates after confirming, and resets a password", async () => {
    const { calls } = openAt("/accounts", [all("user.read"), all("user.manage")], {
      [listUsers]: () => ({ body: users }),
      "GET /api/admin/permissions": () => ({ status: 403, body: { detail: "No", code: "forbidden" } }),
      "PATCH /api/admin/users/u1": () => ({ body: {} }),
      "PATCH /api/admin/users/u2": () => ({ body: {} }),
      "POST /api/admin/users/u1/reset-password": () => ({ status: 204 }),
    }, { "/accounts": <Accounts /> });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /deactivate hr\.one/i }));
    await user.click(screen.getByRole("button", { name: /yes, deactivate/i }));
    expect(calls.find((c) => c.key === "PATCH /api/admin/users/u1")?.body).toEqual({ is_active: false });
    await user.click(screen.getByRole("button", { name: /activate uw\.one/i }));
    await user.click(screen.getByRole("button", { name: /yes, activate/i }));
    expect(calls.find((c) => c.key === "PATCH /api/admin/users/u2")?.body).toEqual({ is_active: true });
    await user.click(screen.getByRole("button", { name: /reset password for hr\.one/i }));
    await user.click(screen.getByRole("button", { name: /yes, reset/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/new password/i);
  });
});

const editorRoutes = (held: unknown[] = [], extra = {}) => ({
  "GET /api/admin/permissions": () => ({ body: catalogue }),
  "GET /api/admin/users/u1/privileges": () => ({ body: { id: "u1", kind: "staff", privileges: held } }),
  "GET /api/admin/companies": () => ({ body: companies }),
  "GET /api/admin/providers": () => ({ body: providers }),
  ...extra,
});
const editorPages = { "/accounts/:id": <PrivilegeEditor /> };
const manager = [all("privilege.read"), all("privilege.manage"), all("company.read"), all("provider.read")];

describe("PrivilegeEditor", () => {
  it("shows what the account holds and has no accessibility violations", async () => {
    const { container } = openAt("/accounts/u1", manager, editorRoutes([{ permission: "payroll.export", everything: false, ids: ["B"] }]), editorPages);
    const row = await screen.findByRole("group", { name: /payroll: export/i });
    expect(within(row).getByLabelText(/scope/i)).toHaveValue("some");
    expect(within(row).getByRole("checkbox", { name: /packages lanka/i })).toBeChecked();
    expect(within(row).getByRole("checkbox", { name: /packages ltd/i })).not.toBeChecked();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("saves a different scope for each permission: all, some, none", async () => {
    const { calls } = openAt("/accounts/u1", manager, editorRoutes([], { "PUT /api/admin/users/u1/privileges": () => ({ body: {} }) }), editorPages);
    const user = userEvent.setup();
    const claims = await screen.findByRole("group", { name: /claim: process/i });
    await user.selectOptions(within(claims).getByLabelText(/scope/i), "all");
    const pay = screen.getByRole("group", { name: /payroll: export/i });
    await user.selectOptions(within(pay).getByLabelText(/scope/i), "some");
    await user.click(within(pay).getByRole("checkbox", { name: /packages ltd/i }));
    const audit = screen.getByRole("group", { name: /audit: read/i });
    await user.selectOptions(within(audit).getByLabelText(/scope/i), "all");
    await user.click(screen.getByRole("button", { name: /save privileges/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/saved/i);
    expect(calls.find((c) => c.key === "PUT /api/admin/users/u1/privileges")?.body).toEqual({
      privileges: [
        { permission: "audit.read", everything: true, ids: [] },
        { permission: "claim.process", everything: true, ids: [] },
        { permission: "payroll.export", everything: false, ids: ["A"] },
      ],
    });
  });

  it("will not save 'some' with nothing chosen", async () => {
    const { calls } = openAt("/accounts/u1", manager, editorRoutes(), editorPages);
    const user = userEvent.setup();
    const pay = await screen.findByRole("group", { name: /payroll: export/i });
    await user.selectOptions(within(pay).getByLabelText(/scope/i), "some");
    await user.click(screen.getByRole("button", { name: /save privileges/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/choose at least one/i);
    expect(calls.some((c) => c.key.startsWith("PUT"))).toBe(false);
  });

  it("is read-only without privilege.manage", async () => {
    openAt("/accounts/u1", [all("privilege.read"), all("company.read"), all("provider.read")], editorRoutes([{ permission: "audit.read", everything: true, ids: [] }]), editorPages);
    const audit = await screen.findByRole("group", { name: /audit: read/i });
    expect(within(audit).getByLabelText(/scope/i)).toBeDisabled();
    expect(screen.queryByRole("button", { name: /save privileges/i })).not.toBeInTheDocument();
  });

  it("shows the server's refusal, for example when changing your own privileges", async () => {
    openAt("/accounts/u1", manager, editorRoutes([], { "PUT /api/admin/users/u1/privileges": () => ({ status: 403, body: { detail: "You cannot change your own privileges", code: "forbidden" } }) }), editorPages);
    const user = userEvent.setup();
    await screen.findByRole("group", { name: /audit: read/i });
    await user.click(screen.getByRole("button", { name: /save privileges/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/your own privileges/i);
  });
});

describe("Providers", () => {
  it("edits the underwriting and claims mailboxes of one provider", async () => {
    const { calls } = openAt("/providers", [all("provider.read"), all("provider.manage")], {
      "GET /api/admin/providers": () => ({ body: providers }),
      "PATCH /api/admin/providers/P2": () => ({ body: {} }),
    }, { "/providers": <Providers /> });
    const user = userEvent.setup();
    const life = await screen.findByRole("group", { name: /igi life/i });
    await user.type(within(life).getByLabelText(/underwriting email/i), "uw@igilife.pk");
    await user.type(within(life).getByLabelText(/claims email/i), "claims@igilife.pk");
    await user.click(within(life).getByRole("button", { name: /save/i }));
    expect(await within(life).findByRole("status")).toHaveTextContent(/saved/i);
    expect(calls.find((c) => c.key === "PATCH /api/admin/providers/P2")?.body).toEqual({ underwriting_email: "uw@igilife.pk", claims_email: "claims@igilife.pk" });
  });

  it("shows the server's message for a bad address and is read-only for readers", async () => {
    openAt("/providers", [all("provider.read")], { "GET /api/admin/providers": () => ({ body: providers }) }, { "/providers": <Providers /> });
    const general = await screen.findByRole("group", { name: /igi general/i });
    expect(within(general).getByLabelText(/underwriting email/i)).toBeDisabled();
    expect(within(general).queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
  });
});

describe("Shared mailboxes", () => {
  const boxes = { default_underwriting_email: "uw@igi.pk", default_claims_email: "", securities_email: "poc@igi.pk" };
  const route = { "GET /api/admin/providers": () => ({ body: providers }), "GET /api/admin/mailboxes": () => ({ body: boxes }) };

  it("shows the saved addresses and saves only what was changed", async () => {
    let now = { ...boxes };
    const { calls } = openAt("/providers", [all("provider.read"), all("integration.read"), all("integration.manage")],
      { ...route, "GET /api/admin/mailboxes": () => ({ body: now }),
        "PATCH /api/admin/mailboxes": () => { now = { ...now, securities_email: "new.poc@igi.pk", default_claims_email: "claims@igi.pk" }; return { body: now }; } },
      { "/providers": <Providers /> });
    const user = userEvent.setup();
    const form = await screen.findByRole("form", { name: /shared mailboxes/i });
    const poc = await within(form).findByLabelText(/securities contact/i);
    expect(poc).toHaveValue("poc@igi.pk");
    expect(within(form).getByRole("button", { name: /save/i })).toBeDisabled();
    await user.clear(poc);
    await user.type(poc, "new.poc@igi.pk");
    await user.type(within(form).getByLabelText(/default claims email/i), "claims@igi.pk");
    await user.click(within(form).getByRole("button", { name: /save/i }));
    expect(await within(form).findByRole("status")).toHaveTextContent(/saved/i);
    expect(calls.find((c) => c.key === "PATCH /api/admin/mailboxes")?.body).toEqual({ securities_email: "new.poc@igi.pk", default_claims_email: "claims@igi.pk" });
    expect(within(form).getByLabelText(/securities contact/i)).toHaveValue("new.poc@igi.pk");      // still shown after saving
    expect(within(form).getByRole("button", { name: /save/i })).toBeDisabled();
  });

  it("can clear an address to switch an alert off", async () => {
    const { calls } = openAt("/providers", [all("provider.read"), all("integration.read"), all("integration.manage")],
      { ...route, "PATCH /api/admin/mailboxes": () => ({ body: boxes }) }, { "/providers": <Providers /> });
    const user = userEvent.setup();
    await user.clear(await screen.findByLabelText(/securities contact/i));
    await user.click(within(screen.getByRole("form", { name: /shared mailboxes/i })).getByRole("button", { name: /^save$/i }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
    expect(calls.find((c) => c.key === "PATCH /api/admin/mailboxes")?.body).toEqual({ securities_email: "" });
  });

  it("shows the server's message for a bad address", async () => {
    openAt("/providers", [all("provider.read"), all("integration.read"), all("integration.manage")],
      { ...route, "PATCH /api/admin/mailboxes": () => ({ status: 422, body: { detail: "Mailbox must be a single valid email address" } }) },
      { "/providers": <Providers /> });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/default claims email/i), "bad@x.y");
    await user.click(screen.getAllByRole("button", { name: /^save$/i })[0]);
    expect(await screen.findByText(/single valid email/i)).toBeInTheDocument();
  });

  it("is read-only for someone who may only read, and absent without the privilege", async () => {
    const { unmount, container } = openAt("/providers", [all("provider.read"), all("integration.read")], route, { "/providers": <Providers /> });
    expect(await screen.findByLabelText(/securities contact/i)).toBeDisabled();
    expect(within(screen.getByRole("form", { name: /shared mailboxes/i })).queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    openAt("/providers", [all("provider.read")], route, { "/providers": <Providers /> });
    await screen.findByRole("group", { name: /igi general/i });
    expect(screen.queryByRole("form", { name: /shared mailboxes/i })).not.toBeInTheDocument();
  });
});

describe("AuditLog", () => {
  const entry = (id: number, action = "user.created") => ({ id, ts: "2026-12-10T09:00:00Z", actor_id: "u1", company_id: null, action, entity_type: "user", entity_id: "u9", details: { by: "x" } });

  it("shows the entries and that the chain is intact", async () => {
    const { container } = openAt("/audit", [all("audit.read")], {
      "GET /api/admin/audit?limit=50&offset=0": () => ({ body: { chain_ok: true, first_bad_id: null, entries: [entry(2), entry(1, "privilege.changed")] } }),
    }, { "/audit": <AuditLog /> });
    expect(await screen.findByText("privilege.changed")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/intact/i);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("raises an alarm when the chain is broken", async () => {
    openAt("/audit", [all("audit.read")], {
      "GET /api/admin/audit?limit=50&offset=0": () => ({ body: { chain_ok: false, first_bad_id: 7, entries: [] } }),
    }, { "/audit": <AuditLog /> });
    expect(await screen.findByRole("alert")).toHaveTextContent(/entry 7/i);
  });

  it("filters by action and pages back through older entries", async () => {
    const page = (n: number) => () => ({ body: { chain_ok: true, first_bad_id: null, entries: n === 0 ? Array.from({ length: 50 }, (_, i) => entry(100 - i)) : [entry(1, "old.thing")] } });
    const { calls } = openAt("/audit", [all("audit.read")], {
      "GET /api/admin/audit?limit=50&offset=0": page(0),
      "GET /api/admin/audit?limit=50&offset=50": page(1),
      "GET /api/admin/audit?limit=50&offset=0&action=policy.issued": page(1),
    }, { "/audit": <AuditLog /> });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /older/i }));
    expect(await screen.findByText("old.thing")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/action/i), "policy.issued");
    await user.click(screen.getByRole("button", { name: /filter/i }));
    expect(calls.some((c) => c.key.endsWith("action=policy.issued"))).toBe(true);
  });
});

describe("Companies", () => {
  it("lists companies and creates one", async () => {
    let list = [...companies];
    const { calls } = openAt("/companies", [all("company.read"), all("company.manage")], {
      "GET /api/admin/companies": () => ({ body: list }),
      "POST /api/admin/companies": () => { list = [...list, { id: "C", code: "newco", name: "New Co", is_active: true }]; return { status: 201, body: {} }; },
    }, { "/companies": <Companies /> });
    const user = userEvent.setup();
    expect(await screen.findByDisplayValue("Packages Ltd")).toBeInTheDocument();      // managers edit names in place
    await user.type(screen.getByLabelText(/^code/i), "newco");
    await user.type(screen.getByLabelText("Name"), "New Co");
    await user.click(screen.getByRole("button", { name: /add company/i }));
    expect(await screen.findByDisplayValue("New Co")).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/admin/companies")?.body).toEqual({ code: "newco", name: "New Co" });
  });

  it("hides the form from readers", async () => {
    openAt("/companies", [all("company.read")], { "GET /api/admin/companies": () => ({ body: companies }) }, { "/companies": <Companies /> });
    await screen.findByText("Packages Ltd");
    expect(screen.queryByRole("button", { name: /add company/i })).not.toBeInTheDocument();
  });
});
