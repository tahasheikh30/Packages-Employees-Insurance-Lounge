import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "./App";
import { mockApi } from "../shared/testing";
import { getToken, setToken } from "../shared/session";

const me = { id: "u", username: "E1001", email: "e@x.pk", kind: "employee", must_change_password: false, privileges: [] };

describe("employee portal", () => {
  it("signed-in employees land on their home", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }) });
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: /insurance lounge/i })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /main/i })).toBeInTheDocument();
  });

  it("shows an IGI Securities card with the products, and hides it when filtering to one cover type", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }) });
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: "IGI Securities" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Health" }));
    expect(screen.queryByRole("button", { name: "IGI Securities" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All products" }));
    expect(screen.getByRole("button", { name: "IGI Securities" })).toBeInTheDocument();
  });

  it("finishes an SAP sign-in on /sso/callback without needing a token first", async () => {
    mockApi({
      "POST /api/auth/sso/exchange": () => ({ body: { access_token: "SSO", token_type: "bearer", must_change_password: false } }),
      "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }),
    });
    render(<MemoryRouter initialEntries={["/sso/callback"]}><App ssoHash="#code=xyz" /></MemoryRouter>);
    expect(await screen.findByText(/welcome back/i)).toBeInTheDocument();
    expect(getToken()).toBe("SSO");
  });
});
