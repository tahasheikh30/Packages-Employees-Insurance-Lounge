import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { ApiError, errorText } from "./api";
import { Form } from "./Form";
import { toast } from "./toast";
import { Toaster } from "./Toaster";
import { CheckField, Field, SelectField, TextAreaField } from "./ui";

const sample = (onValid: () => void) => (
  <>
    <Form onValid={onValid} aria-label="Sample">
      <Field label="Name" required />
      <Field label="Email" type="email" />
      <Field label="Days" type="number" min={1} max={30} />
      <SelectField label="City" required><option value="">Choose</option><option value="khi">Karachi</option></SelectField>
      <TextAreaField label="Notes" />
      <CheckField required>I agree</CheckField>
      <button>Send</button>
    </Form>
    <Toaster />
  </>
);

describe("Form", () => {
  it("marks every wrong field with what to do, goes to the first and sends nothing", async () => {
    const send = vi.fn();
    const user = userEvent.setup();
    const { container } = render(sample(send));
    await user.type(screen.getByLabelText("Email"), "taha@");
    await user.type(screen.getByLabelText("Days"), "45");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Fill in this field.");
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a full email address, such as name@company.com.");
    expect(screen.getByLabelText("Days")).toHaveAccessibleDescription("Enter 30 or less.");
    expect(screen.getByLabelText("City")).toHaveAccessibleDescription("Choose an option.");
    expect(screen.getByLabelText("I agree")).toHaveAccessibleDescription("Tick this box to continue.");
    expect(screen.getByLabelText("Notes")).not.toBeInvalid();
    expect(screen.getByText("Please fix the 5 fields marked in red.")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("drops a field's mark as soon as it is changed, and sends once all are right", async () => {
    const send = vi.fn();
    const user = userEvent.setup();
    render(sample(send));
    await user.click(screen.getByRole("button", { name: "Send" }));
    await user.type(screen.getByLabelText("Name"), "Taha");
    expect(screen.getByLabelText("Name")).not.toBeInvalid();
    await user.selectOptions(screen.getByLabelText("City"), "khi");
    await user.click(screen.getByLabelText("I agree"));
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/marked in red/)).not.toBeInTheDocument();
  });

  it("does not take a box holding only spaces as filled in", async () => {
    const send = vi.fn();
    const user = userEvent.setup();
    render(sample(send));
    await user.type(screen.getByLabelText("Name"), "   ");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Fill in this field.");
    expect(send).not.toHaveBeenCalled();
  });
});

describe("toasts", () => {
  afterEach(() => vi.useRealTimers());

  it("shows a message once, lets it be closed and removes it by itself", async () => {
    vi.useFakeTimers();
    render(<Toaster />);
    act(() => { toast.success("Saved."); toast.success("Saved."); toast.error("Not saved."); });
    expect(screen.getAllByText("Saved.")).toHaveLength(1);
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByText("Saved.")).not.toBeInTheDocument();
    expect(screen.getByText("Not saved.")).toBeInTheDocument();       // a failure stays longer
    act(() => screen.getByRole("button", { name: "Dismiss message" }).click());
    expect(screen.queryByText("Not saved.")).not.toBeInTheDocument();
  });
});

describe("errorText", () => {
  it("names the fields the server refused instead of saying only that validation failed", () => {
    const refused = new ApiError(422, "Validation failed", "validation_failed", { "inputs.vehicle_value": "Input should be greater than 0" });
    expect(errorText(refused)).toBe("Please check Vehicle value, then try again.");
    expect(errorText(new ApiError(409, "You already have this plan.", "conflict", {}))).toBe("You already have this plan.");
    expect(errorText(new Error("boom"))).toBe("Something went wrong. Please try again.");
  });
});
