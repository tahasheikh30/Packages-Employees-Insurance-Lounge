import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { SsoCallback } from "./SsoCallback";
import { ChangePassword } from "./ChangePassword";
import { ForgotPassword } from "./ForgotPassword";
import { mockApi } from "../testing";

describe("SsoCallback", () => {
  it("exchanges the one-time code, signs in and wipes the code from the address bar", async () => {
    const calls = mockApi({
      "POST /api/auth/sso/exchange": () => ({ body: { access_token: "T", token_type: "bearer", must_change_password: false } }),
    });
    const replace = vi.spyOn(window.history, "replaceState");
    const done = vi.fn();
    render(<SsoCallback hash="#code=abc123" onSignedIn={done} />);
    await waitFor(() => expect(done).toHaveBeenCalledWith("T", false));
    expect(calls[0].body).toEqual({ code: "abc123" });
    expect(replace).toHaveBeenCalled();
  });

  it.each([
    ["#error=no_access", /no access/i],
    ["#error=failed", /could not sign you in/i],
    ["", /could not sign you in/i],
  ])("explains %s plainly and offers a way back", async (hash, text) => {
    mockApi({});
    render(<SsoCallback hash={hash} onSignedIn={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByRole("link", { name: /back to sign in/i })).toHaveAttribute("href", "/");
  });

  it("shows the server's reason if the code was already used", async () => {
    mockApi({ "POST /api/auth/sso/exchange": () => ({ status: 400, body: { detail: "Code expired", code: "invalid_code" } }) });
    render(<SsoCallback hash="#code=old" onSignedIn={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Code expired");
  });
});

describe("ChangePassword", () => {
  it("refuses a mismatched confirmation without calling the server", async () => {
    const calls = mockApi({});
    const user = userEvent.setup();
    render(<ChangePassword onChanged={vi.fn()} />);
    await user.type(screen.getByLabelText(/current password/i), "Old-pass-1");
    await user.type(screen.getByLabelText(/^new password/i), "New-pass-12345");
    await user.type(screen.getByLabelText(/confirm new password/i), "Different-1");
    await user.click(screen.getByRole("button", { name: /change password/i }));
    expect(screen.getByLabelText(/confirm new password/i)).toHaveAccessibleDescription("The new passwords do not match.");
    expect(screen.getByLabelText(/confirm new password/i)).toHaveFocus();
    expect(calls).toHaveLength(0);
  });

  it("changes the password and hands over the fresh token", async () => {
    const calls = mockApi({
      "POST /api/auth/password/change": () => ({ body: { access_token: "T2", token_type: "bearer", must_change_password: false } }),
    });
    const done = vi.fn();
    const user = userEvent.setup();
    const { container } = render(<ChangePassword onChanged={done} />);
    expect(await axe(container)).toHaveNoViolations();
    await user.type(screen.getByLabelText(/current password/i), "Old-pass-1");
    await user.type(screen.getByLabelText(/^new password/i), "New-pass-12345");
    await user.type(screen.getByLabelText(/confirm new password/i), "New-pass-12345");
    await user.click(screen.getByRole("button", { name: /change password/i }));
    await waitFor(() => expect(done).toHaveBeenCalledWith("T2"));
    expect(calls[0].body).toEqual({ current_password: "Old-pass-1", new_password: "New-pass-12345" });
  });

  it("shows the server's password rule when it refuses", async () => {
    mockApi({ "POST /api/auth/password/change": () => ({ status: 422, body: { detail: "Password too weak", code: "weak_password" } }) });
    const user = userEvent.setup();
    render(<ChangePassword onChanged={vi.fn()} />);
    await user.type(screen.getByLabelText(/current password/i), "a");
    await user.type(screen.getByLabelText(/^new password/i), "b");
    await user.type(screen.getByLabelText(/confirm new password/i), "b");
    await user.click(screen.getByRole("button", { name: /change password/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Password too weak");
  });
});

describe("ForgotPassword", () => {
  it("asks for the account, then the emailed code with a new password, then finishes", async () => {
    const calls = mockApi({
      "POST /api/auth/password/forgot": () => ({ body: { challenge_id: "c9", message: "If that account exists, a code was sent" } }),
      "POST /api/auth/password/reset": () => ({ status: 204 }),
    });
    const done = vi.fn();
    const user = userEvent.setup();
    render(<ForgotPassword onDone={done} />);
    await user.type(screen.getByLabelText(/employee number or email/i), "E1001");
    await user.click(screen.getByRole("button", { name: /send code/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), "654321");
    await user.type(screen.getByLabelText(/^new password/i), "New-pass-12345");
    await user.click(screen.getByRole("button", { name: /set new password/i }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(calls[1].body).toEqual({ challenge_id: "c9", code: "654321", new_password: "New-pass-12345" });
  });
});
