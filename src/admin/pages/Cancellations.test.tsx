import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Cancellations } from "./Cancellations";
import { mockApi } from "../../shared/testing";

const request = {
  id: "p1", version: 3, policy_number: "POL-1", product: "Motor Insurance", plan: "Comprehensive", employee_name: "Amna Khan",
  employee_no: "E1001", company: "Packages Ltd", start_date: "2026-01-01", end_date: "2026-12-31",
  requested_at: "2026-12-10T09:00:00Z", reason: "Sold the car",
};
const preview = {
  effective_date: "2026-12-10", basis: "pro_rata", term_premium: "12000.00", collected: "11000.00", earned: "10000.00",
  refund: "1000.00", shortfall: "0.00", in_flight: false,
};
const list = "GET /api/underwriting/cancellation-requests?limit=50";

describe("Cancellations", () => {
  it("shows the reason, works out the refund from the date and cancels with the policy version", async () => {
    const calls = mockApi({
      [list]: () => ({ body: [request] }),
      "GET /api/underwriting/policies/p1/cancel-preview?effective_date=2026-12-10": () => ({ body: preview }),
      "POST /api/underwriting/policies/p1/cancel": () => ({ body: { status: "cancelled" } }),
    });
    const user = userEvent.setup();
    render(<Cancellations />);
    expect(await screen.findByText("Reason: Sold the car")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /work out the refund/i }));
    expect(await screen.findByText(/Pro rata/)).toBeInTheDocument();
    expect(screen.getByText("Refund to the employee").nextElementSibling).toHaveTextContent(/1,000/);
    await user.click(screen.getByRole("button", { name: /cancel the policy/i }));
    const post = calls.find((c) => c.key.startsWith("POST"));
    expect(post?.body).toMatchObject({ version: 3, effective_date: "2026-12-10" });
  });

  it("will not cancel while a payroll deduction is in flight", async () => {
    mockApi({
      [list]: () => ({ body: [request] }),
      "GET /api/underwriting/policies/p1/cancel-preview?effective_date=2026-12-10": () => ({ body: { ...preview, in_flight: true } }),
    });
    const user = userEvent.setup();
    render(<Cancellations />);
    await user.click(await screen.findByRole("button", { name: /work out the refund/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/being processed/);
    expect(screen.getByRole("button", { name: /cancel the policy/i })).toBeDisabled();
  });

  it("says when nobody is waiting", async () => {
    mockApi({ [list]: () => ({ body: [] }) });
    render(<Cancellations />);
    expect(await screen.findByText(/no cancellation requests/i)).toBeInTheDocument();
  });
});
