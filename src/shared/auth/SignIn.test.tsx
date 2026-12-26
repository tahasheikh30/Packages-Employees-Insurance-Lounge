import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { SignIn } from "./SignIn";
import { mockApi } from "../testing";

const methods = (sso: boolean) => ({ "GET /api/auth/methods": () => ({ body: { sso, password: true } }) });

async function fillCredentials(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(/employee number or email/i), "E1001");
  await user.type(screen.getByLabelText(/^password$/i), "Correct-horse-9");
  await user.click(screen.getByRole("button", { name: /continue/i }));
}

describe("SignIn", () => {
  it("has no accessibility violations", async () => {
    mockApi(methods(false));
    const { container } = render(<SignIn onSignedIn={vi.fn()} />);
    await screen.findByLabelText(/employee number or email/i);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("password, then emailed code, then reports the signed-in token", async () => {
    const calls = mockApi({
      ...methods(false),
      "POST /api/auth/login": () => ({ body: { challenge_id: "c1", message: "Code sent" } }),
      "POST /api/auth/otp/verify": () => ({ body: { access_token: "T", token_type: "bearer", must_change_password: false } }),
    });
    const done = vi.fn();
    const user = userEvent.setup();
    render(<SignIn onSignedIn={done} />);
    await fillCredentials(user);
    await user.type(await screen.findByLabelText(/6-digit code/i), "123456");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(done).toHaveBeenCalledWith("T", false));
    expect(calls.find((c) => c.key === "POST /api/auth/login")?.body).toEqual({ identifier: "E1001", password: "Correct-horse-9" });
    expect(calls.find((c) => c.key === "POST /api/auth/otp/verify")?.body).toEqual({ challenge_id: "c1", code: "123456" });
  });

  it("signs in from the password alone where codes are switched off", async () => {
    mockApi({ ...methods(false), "POST /api/auth/login": () => ({ body: { access_token: "T", token_type: "bearer", must_change_password: true } }) });
    const done = vi.fn();
    const user = userEvent.setup();
    render(<SignIn onSignedIn={done} />);
    await fillCredentials(user);
    await waitFor(() => expect(done).toHaveBeenCalledWith("T", true));
    expect(screen.queryByLabelText(/6-digit code/i)).not.toBeInTheDocument();
  });

  it("shows the server's message when the password is wrong, and stays on the first step", async () => {
    mockApi({ ...methods(false), "POST /api/auth/login": () => ({ status: 401, body: { detail: "Wrong details", code: "unauthorized" } }) });
    const user = userEvent.setup();
    render(<SignIn onSignedIn={vi.fn()} />);
    await fillCredentials(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong details");
    expect(screen.queryByLabelText(/6-digit code/i)).not.toBeInTheDocument();
  });

  it("shows an error for a wrong code and lets the person resend it", async () => {
    const calls = mockApi({
      ...methods(false),
      "POST /api/auth/login": () => ({ body: { challenge_id: "c1", message: "Code sent" } }),
      "POST /api/auth/otp/verify": () => ({ status: 400, body: { detail: "Incorrect code", code: "invalid_code" } }),
      "POST /api/auth/otp/resend": () => ({ status: 204 }),
    });
    const user = userEvent.setup();
    render(<SignIn onSignedIn={vi.fn()} />);
    await fillCredentials(user);
    await user.type(await screen.findByLabelText(/6-digit code/i), "000000");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect code");
    await user.click(screen.getByRole("button", { name: /send a new code/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/new code/i);
    expect(calls.some((c) => c.key === "POST /api/auth/otp/resend")).toBe(true);
  });

  it("with SAP on, employees get the SAP button and no password form, reset link or code box", async () => {
    mockApi(methods(true));
    render(<SignIn onSignedIn={vi.fn()} onForgot={vi.fn()} />);
    const link = await screen.findByRole("link", { name: /sign in with sap/i });
    expect(link).toHaveAttribute("href", "/api/auth/sso/login");
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/employee number or email/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /forgot/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /staff sign in/i })).toHaveAttribute("href", "/admin/");
  });

  it("with SAP off, employees use their password and there is no SAP button", async () => {
    mockApi(methods(false));
    render(<SignIn onSignedIn={vi.fn()} />);
    await screen.findByLabelText(/password/i);
    expect(screen.queryByRole("link", { name: /sap/i })).not.toBeInTheDocument();
  });

  it("hides SAP sign-in for staff, who always use password and code", async () => {
    mockApi(methods(true));
    render(<SignIn onSignedIn={vi.fn()} staff />);
    await screen.findByLabelText(/email/i);
    expect(screen.queryByRole("link", { name: /sap/i })).not.toBeInTheDocument();
  });
});
