import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { Toaster } from "./Toaster";
import { Settings } from "./Settings";
import { mockApi } from "./testing";
import type { Me } from "./auth/AuthGate";

const me: Me = {
  id: "u1", username: "amna", email: "amna@packages.com.pk", kind: "employee", must_change_password: false, privileges: [],
  preferences: { theme: "light", density: "comfortable", text_size: "normal", animations: true },
};

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.motion;
  localStorage.clear();
});

describe("Settings", () => {
  it("shows the saved choices and has no accessibility violations", async () => {
    mockApi({});
    const { container } = render(<Settings me={me} />);
    await userEvent.click(screen.getByRole("tab", { name: /display/i }));
    expect(screen.getByRole("radio", { name: /light/i })).toBeChecked();
    expect(screen.getByRole("switch", { name: /animations/i })).toHaveAttribute("aria-checked", "true");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("applies a choice at once and saves it to the account", async () => {
    const calls = mockApi({ "PATCH /api/me/preferences": () => ({ body: { ...me.preferences, theme: "dark" } }) });
    render(<Settings me={me} />);
    await userEvent.click(screen.getByRole("tab", { name: /display/i }));
    await userEvent.click(screen.getByRole("radio", { name: /dark/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await screen.findByText("Saved to your account.");
    expect(calls.find((c) => c.key === "PATCH /api/me/preferences")?.body).toEqual({ theme: "dark" });
  });

  it("turns animations off and sends only that change", async () => {
    const calls = mockApi({ "PATCH /api/me/preferences": () => ({ body: { ...me.preferences, animations: false } }) });
    render(<Settings me={me} />);
    await userEvent.click(screen.getByRole("tab", { name: /display/i }));
    await userEvent.click(screen.getByRole("switch", { name: /animations/i }));
    expect(document.documentElement.dataset.motion).toBe("off");
    await waitFor(() => expect(calls.find((c) => c.key === "PATCH /api/me/preferences")?.body).toEqual({ animations: false }));
  });

  it("keeps the choice on this device when saving fails, and says so", async () => {
    mockApi({ "PATCH /api/me/preferences": () => ({ status: 500, body: {} }) });
    render(<Settings me={me} />);
    await userEvent.click(screen.getByRole("tab", { name: /display/i }));
    await userEvent.click(screen.getByRole("radio", { name: /dark/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(await screen.findByText(/could not be saved to your account/i)).toBeInTheDocument();
  });

  it("shows who is signed in and changes the password", async () => {
    const calls = mockApi({ "POST /api/auth/password/change": () => ({ body: { access_token: "t2", token_type: "bearer", must_change_password: false } }) });
    render(<><Settings me={me} /><Toaster /></>);
    expect(screen.getByText("amna@packages.com.pk")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Current password"), "Old-pass-123!");
    await userEvent.type(screen.getByLabelText("New password"), "New-pass-456!");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "New-pass-456!");
    await userEvent.click(screen.getByRole("button", { name: /change password/i }));
    expect(await screen.findByText(/password has been changed/i)).toBeInTheDocument();
    expect(calls[0].body).toEqual({ current_password: "Old-pass-123!", new_password: "New-pass-456!" });
  });

  it("does not send a password change when the two new passwords differ", async () => {
    const calls = mockApi({});
    render(<Settings me={me} />);
    await userEvent.type(screen.getByLabelText("Current password"), "Old-pass-123!");
    await userEvent.type(screen.getByLabelText("New password"), "New-pass-456!");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "Different-789!");
    await userEvent.click(screen.getByRole("button", { name: /change password/i }));
    expect(await screen.findByText(/do not match/i)).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});
