import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "./App";
import { mockApi } from "../shared/testing";
import { setToken } from "../shared/session";

const staff = (privileges: { permission: string; all: boolean; targets: string[] }[]) => ({
  id: "u", username: "s", email: "s@x.pk", kind: "staff", must_change_password: false, privileges,
});

async function open(privileges: { permission: string; all: boolean; targets: string[] }[]) {
  setToken("T");
  mockApi({ "GET /api/me": () => ({ body: staff(privileges) }) });
  render(<MemoryRouter><App /></MemoryRouter>);
  return screen.findByRole("navigation", { name: /main/i });
}

describe("staff portal navigation", () => {
  it("shows only what the account may use", async () => {
    const nav = await open([{ permission: "claim.read", all: true, targets: [] }]);
    expect(nav).toHaveTextContent(/claims/i);
    expect(nav).not.toHaveTextContent(/payroll/i);
    expect(nav).not.toHaveTextContent(/accounts/i);
    expect(nav).not.toHaveTextContent(/audit/i);
  });

  it("shows the Securities desk only to those who hold its privilege", async () => {
    const nav = await open([{ permission: "securities.read", all: true, targets: [] }]);
    expect(nav).toHaveTextContent(/securities/i);
    expect(nav).not.toHaveTextContent(/claims/i);
  });

  it("shows account management to those who can read users", async () => {
    const nav = await open([{ permission: "user.read", all: true, targets: [] }]);
    expect(nav).toHaveTextContent(/accounts/i);
  });

  it("groups the links in a sidebar and leaves nothing in the header bar", async () => {
    const nav = await open([
      { permission: "claim.read", all: true, targets: [] }, { permission: "payroll.export", all: true, targets: [] },
      { permission: "audit.read", all: true, targets: [] },
    ]);
    expect(nav.closest("aside")).toHaveAttribute("id", "staff-menu");
    expect(nav.closest("header")).toBeNull();
    expect(within(nav).getAllByRole("heading").map((h) => h.textContent)).toEqual(["Work", "People and payroll", "Administration"]);
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Dashboard", "Claims", "Payroll files", "Audit log"]);
  });

  it("opens and closes the menu with the Menu button and closes it after choosing a page", async () => {
    const nav = await open([{ permission: "claim.read", all: true, targets: [] }, { permission: "audit.read", all: true, targets: [] }]);
    const user = userEvent.setup();
    const button = screen.getByRole("button", { name: /^menu$/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(nav.closest("aside")).toHaveClass("open");
    await user.click(within(nav).getByRole("link", { name: "Audit log" }));
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the menu to an account limited to one company or provider", async () => {
    const nav = await open([{ permission: "claim.read", all: false, targets: ["p1"] }]);
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Dashboard", "Claims"]);
  });

  it("tells an account with no privileges that it has no access", async () => {
    await open([]).catch(() => undefined);
    expect(await screen.findByRole("heading", { name: /no access/i })).toBeInTheDocument();
  });
});
