import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { Link, MemoryRouter } from "react-router-dom";
import { getToken, setToken } from "../session";
import { mockApi } from "../testing";
import type { Me } from "../auth/AuthGate";
import { SettingsModal } from "./SettingsModal";

const me: Me = {
  id: "u1", username: "amna", email: "amna@packages.com.pk", kind: "employee", must_change_password: false, privileges: [],
  preferences: { theme: "light", density: "comfortable", text_size: "normal", animations: true, email_claim_updates: false },
};
const signIns = { "GET /api/me/sign-ins": () => ({ body: [{ at: "2026-12-26T09:30:00Z", method: "code" }] }) };

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.motion;
  localStorage.clear();
});

async function open(section?: string, who: Me = me) {
  const user = userEvent.setup();
  const view = render(
    <MemoryRouter initialEntries={["/policies"]}>
      <Link to="#settings">Open settings</Link>
      <SettingsModal me={who} />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole("link", { name: "Open settings" }));
  const dialog = await screen.findByRole("dialog", { name: "Settings" });
  if (section) await user.click(within(dialog).getByRole("tab", { name: section }));
  return { user, dialog, ...view };
}

describe("Settings window", () => {
  it("opens over the page, shows who is signed in, and closes again", async () => {
    mockApi({});
    const { user, dialog, container } = await open();
    expect(within(dialog).getAllByText("amna@packages.com.pk")).not.toHaveLength(0);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Close settings" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("moves between sections with the arrow keys", async () => {
    mockApi({});
    const { user } = await open();
    screen.getByRole("tab", { name: "Account" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: "Display" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Display" })).toHaveAttribute("aria-selected", "true");
  });

  it("applies a choice at once, saves it, and still shows it after closing and opening again", async () => {
    const calls = mockApi({ "PATCH /api/me/preferences": () => ({ body: {} }) });
    const { user } = await open("Display");
    await user.click(screen.getByRole("radio", { name: /dark/i }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await screen.findByText("Saved to your account.");
    expect(calls[0].body).toEqual({ theme: "dark" });
    await user.click(screen.getByRole("button", { name: "Close settings" }));
    await user.click(screen.getByRole("link", { name: "Open settings" }));
    await user.click(await screen.findByRole("tab", { name: "Display" }));
    expect(screen.getByRole("radio", { name: /dark/i })).toBeChecked();
  });

  it("keeps the choice on this device when saving fails, and says so", async () => {
    mockApi({ "PATCH /api/me/preferences": () => ({ status: 500, body: {} }) });
    const { user } = await open("Display");
    await user.click(screen.getByRole("switch", { name: "Animations" }));
    expect(document.documentElement.dataset.motion).toBe("off");
    expect(await screen.findByText(/could not be saved to your account/i)).toBeInTheDocument();
  });

  it("lets an employee switch an optional email off and on", async () => {
    const calls = mockApi({ "PATCH /api/me/preferences": () => ({ body: {} }) });
    const { user, container } = await open("Notifications");
    expect(screen.getByRole("switch", { name: "Claim updates" })).toHaveAttribute("aria-checked", "false");
    await user.click(screen.getByRole("switch", { name: "Renewal reminders" }));
    await waitFor(() => expect(calls[0]?.body).toEqual({ email_renewal_reminders: false }));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("offers staff no notification choices", async () => {
    mockApi({});
    await open(undefined, { ...me, kind: "staff" });
    expect(screen.queryByRole("tab", { name: "Notifications" })).not.toBeInTheDocument();
  });

  it("lists recent sign-ins and signs the other devices out after asking", async () => {
    const calls = mockApi({
      ...signIns,
      "POST /api/auth/sessions/revoke-others": () => ({ body: { access_token: "t2", token_type: "bearer", must_change_password: false } }),
    });
    const { user, container } = await open("Security");
    expect(await screen.findByText("Password and emailed code")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Sign out other devices" }));
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
    await user.click(screen.getByRole("button", { name: "Yes, sign them out" }));
    expect((await screen.findAllByText("Your other devices have been signed out.")).length).toBeGreaterThan(0);
    expect(getToken()).toBe("t2");
  });

  it("changes the password", async () => {
    const calls = mockApi({ ...signIns, "POST /api/auth/password/change": () => ({ body: { access_token: "t3", token_type: "bearer", must_change_password: false } }) });
    const { user } = await open("Security");
    await user.type(screen.getByLabelText("Current password"), "Old-pass-123!");
    await user.type(screen.getByLabelText("New password"), "New-pass-456!");
    await user.type(screen.getByLabelText("Confirm new password"), "New-pass-456!");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect((await screen.findAllByText("Your password has been changed.")).length).toBeGreaterThan(0);
    expect(calls.find((c) => c.key.startsWith("POST"))?.body).toEqual({ current_password: "Old-pass-123!", new_password: "New-pass-456!" });
  });

  it.each([
    [422, "validation_failed", "The current password is incorrect"],
    [429, "rate_limited", "Too many wrong passwords. Try again in 15 minutes"],
  ])("keeps you signed in and says why when the server answers %i", async (status, code, detail) => {
    setToken("t1");
    mockApi({ ...signIns, "POST /api/auth/password/change": () => ({ status, body: { detail, code } }) });
    const { user } = await open("Security");
    await user.type(screen.getByLabelText("Current password"), "Wrong-pass-1");
    await user.type(screen.getByLabelText("New password"), "New-pass-456!");
    await user.type(screen.getByLabelText("Confirm new password"), "New-pass-456!");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(detail);
    expect(getToken()).toBe("t1");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("does not send a password change when the two new passwords differ", async () => {
    const calls = mockApi(signIns);
    const { user } = await open("Security");
    await user.type(screen.getByLabelText("Current password"), "Old-pass-123!");
    await user.type(screen.getByLabelText("New password"), "New-pass-456!");
    await user.type(screen.getByLabelText("Confirm new password"), "Different-789!");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByLabelText("Confirm new password")).toHaveAccessibleDescription("The new passwords do not match.");
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });
});
