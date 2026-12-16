import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthGate, useSession } from "./AuthGate";
import { mockApi } from "../testing";
import { getToken, setToken } from "../session";

const me = (extra = {}) => ({
  id: "u1", username: "hr1", email: "hr@x.pk", kind: "staff", must_change_password: false,
  privileges: [{ permission: "claim.review", all: true, targets: [] }], ...extra,
});

function Inside() {
  const s = useSession();
  return (
    <div>
      <p>Hello {s.me.email}</p>
      <p>{s.can("claim.review") ? "can review" : "cannot review"}</p>
      <p>{s.can("payroll.export") ? "can export" : "cannot export"}</p>
      <button onClick={s.signOut}>Log out</button>
    </div>
  );
}

describe("AuthGate", () => {
  it("shows sign in when nobody is signed in", async () => {
    mockApi({ "GET /api/auth/methods": () => ({ body: { sso: false, password: true } }) });
    render(<AuthGate staff><Inside /></AuthGate>);
    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  });

  it("loads the account and gives the page its privileges", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me() }) });
    render(<AuthGate staff><Inside /></AuthGate>);
    expect(await screen.findByText("Hello hr@x.pk")).toBeInTheDocument();
    expect(screen.getByText("can review")).toBeInTheDocument();
    expect(screen.getByText("cannot export")).toBeInTheDocument();
  });

  it("sends a staff account that signed in on the employee portal to the staff portal", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me({ kind: "staff" }) }) });
    const goTo = vi.fn();
    render(<AuthGate goTo={goTo}><Inside /></AuthGate>);
    await waitFor(() => expect(goTo).toHaveBeenCalledWith("/admin/"));
    expect(screen.queryByText(/Hello/)).not.toBeInTheDocument();
  });

  it("sends an employee who opened the staff portal to the employee portal", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me({ kind: "employee" }) }) });
    const goTo = vi.fn();
    render(<AuthGate staff goTo={goTo}><Inside /></AuthGate>);
    await waitFor(() => expect(goTo).toHaveBeenCalledWith("/"));
    expect(screen.queryByText(/Hello/)).not.toBeInTheDocument();
  });

  it("keeps each account in its own portal", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me({ kind: "staff" }) }) });
    const goTo = vi.fn();
    render(<AuthGate staff goTo={goTo}><Inside /></AuthGate>);
    expect(await screen.findByText("Hello hr@x.pk")).toBeInTheDocument();
    expect(goTo).not.toHaveBeenCalled();
  });

  it("forces a password change before anything else", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me({ must_change_password: true }) }) });
    render(<AuthGate staff><Inside /></AuthGate>);
    expect(await screen.findByRole("heading", { name: /change your password/i })).toBeInTheDocument();
    expect(screen.queryByText(/Hello/)).not.toBeInTheDocument();
  });

  it("falls back to sign in when the session is no longer valid", async () => {
    setToken("old");
    mockApi({
      "GET /api/me": () => ({ status: 401, body: { detail: "Invalid or expired session", code: "unauthorized" } }),
      "GET /api/auth/methods": () => ({ body: { sso: false, password: true } }),
    });
    render(<AuthGate staff><Inside /></AuthGate>);
    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });

  it("logs out on the server, clears the token and returns to sign in", async () => {
    setToken("T");
    const calls = mockApi({
      "GET /api/me": () => ({ body: me() }),
      "POST /api/auth/logout": () => ({ status: 204 }),
      "GET /api/auth/methods": () => ({ body: { sso: false, password: true } }),
    });
    const user = userEvent.setup();
    render(<AuthGate staff><Inside /></AuthGate>);
    await user.click(await screen.findByRole("button", { name: /log out/i }));
    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
    expect(getToken()).toBeNull();
    expect(calls.some((c) => c.key === "POST /api/auth/logout")).toBe(true);
  });

  it("opens the forgot-password screen from sign in", async () => {
    mockApi({ "GET /api/auth/methods": () => ({ body: { sso: false, password: true } }) });
    const user = userEvent.setup();
    render(<AuthGate><Inside /></AuthGate>);
    await user.click(await screen.findByRole("button", { name: /forgot your password/i }));
    expect(screen.getByRole("heading", { name: /reset your password/i })).toBeInTheDocument();
  });
});
