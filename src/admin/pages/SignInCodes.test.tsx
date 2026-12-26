import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { all, openAt } from "./testkit";
import { SignInCodes } from "./SignInCodes";

const URL = "/api/admin/sign-in-codes";

function open(put: (body: unknown) => { status?: number; body?: unknown }) {
  return openAt("/sign-in-codes", [all("security.manage")],
    { [`GET ${URL}`]: () => ({ body: { employees: true, staff: true } }), [`PUT ${URL}`]: put }, { "/sign-in-codes": <SignInCodes /> });
}
const radios = (group: RegExp) => within(screen.getByRole("group", { name: group }));

describe("Sign-in codes", () => {
  it("switches the code off for one kind of account and saves both choices", async () => {
    const { calls, container } = open((body) => ({ body }));
    const save = await screen.findByRole("button", { name: /^save$/i });
    expect(save).toBeDisabled();
    expect(radios(/for employees/i).getByRole("radio", { name: /^on/i })).toBeChecked();
    expect(await axe(container)).toHaveNoViolations();

    const user = userEvent.setup();
    await user.click(radios(/for employees/i).getByRole("radio", { name: /^off/i }));
    expect(screen.getByText(/anyone who learns a password/i)).toBeInTheDocument();
    expect(calls.some((c) => c.key === `PUT ${URL}`)).toBe(false);                       // nothing changes until Save
    await user.click(save);
    expect(await screen.findByText(/saved\. it applies/i)).toBeInTheDocument();
    expect(calls.find((c) => c.key === `PUT ${URL}`)?.body).toEqual({ employees: false, staff: true });
    expect(save).toBeDisabled();
  });

  it("says so when the change is refused and keeps the choice to try again", async () => {
    open(() => ({ status: 403, body: { detail: "Not allowed", code: "forbidden" } }));
    const user = userEvent.setup();
    await screen.findByRole("button", { name: /^save$/i });
    await user.click(radios(/for staff/i).getByRole("radio", { name: /^off/i }));
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not allowed");
    expect(radios(/for staff/i).getByRole("radio", { name: /^off/i })).toBeChecked();
    expect(screen.getByRole("button", { name: /^save$/i })).toBeEnabled();
  });
});
