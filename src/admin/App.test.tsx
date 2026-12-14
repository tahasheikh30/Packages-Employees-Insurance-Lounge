import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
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

  it("tells an account with no privileges that it has no access", async () => {
    await open([]).catch(() => undefined);
    expect(await screen.findByRole("heading", { name: /no access/i })).toBeInTheDocument();
  });
});
