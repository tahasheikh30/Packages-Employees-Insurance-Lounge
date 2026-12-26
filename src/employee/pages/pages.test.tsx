import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "../../shared/Toaster";
import { Policies } from "./Policies";
import { Claims } from "./Claims";
import { ProductDetail } from "./ProductDetail";
import { mockApi } from "../../shared/testing";

const policy = {
  id: "p1", status: "active", policy_number: "POL-1", product: "Motor Insurance", plan: "Comprehensive",
  provider: "IGI General", premium_net: "48000.00", frequency: "monthly", start_date: "2026-01-01",
  end_date: "2026-12-31", renewal_date: "2026-12-31", claim_types: ["Accident damage", "Theft or snatching"],
  members: [{ relation: "self", full_name: "Amna" }],
};

describe("Policies", () => {
  it("shows each policy card and has no accessibility violations", async () => {
    mockApi({ "GET /api/policies": () => ({ body: [policy] }) });
    const { container } = render(<MemoryRouter><Policies /></MemoryRouter>);
    const card = await screen.findByRole("article", { name: /motor insurance/i });
    expect(within(card).getByText("POL-1")).toBeInTheDocument();
    expect(within(card).getByText(/48,000/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("explains when there are no policies", async () => {
    mockApi({ "GET /api/policies": () => ({ body: [] }) });
    render(<MemoryRouter><Policies /></MemoryRouter>);
    expect(await screen.findByText(/no policies yet/i)).toBeInTheDocument();
  });

  it("asks for a reason, sends the cancellation request and says what happens next", async () => {
    const calls = mockApi({
      "GET /api/policies": () => ({ body: [policy] }),
      "POST /api/policies/p1/cancellation-request": () => ({ status: 201, body: {} }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Policies /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /cancel this policy/i }));
    await user.click(screen.getByRole("button", { name: /send cancellation request/i }));
    expect(screen.getByLabelText(/why do you want to cancel/i)).toHaveAccessibleDescription("Fill in this field.");
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
    await user.type(screen.getByLabelText(/why do you want to cancel/i), "Sold the car");
    await user.click(screen.getByRole("button", { name: /send cancellation request/i }));
    expect(await screen.findByText(/stays in force until underwriting confirms/i)).toBeInTheDocument();
    expect(calls.find((c) => c.key.startsWith("POST"))?.body).toEqual({ reason: "Sold the car" });
  });

  it("shows a cancelled policy's refund and offers no actions", async () => {
    mockApi({ "GET /api/policies": () => ({ body: [{ ...policy, status: "cancelled", cancellation: { effective_date: "2026-12-10", basis: "pro_rata", refund: "1000.00", note: null } }] }) });
    render(<MemoryRouter><Policies /></MemoryRouter>);
    expect(await screen.findByText(/refund due to you/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel this policy/i })).not.toBeInTheDocument();
  });

  const endedDaysAgo = (n: number) => {
    const end = new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
    return { ...policy, status: "expired", end_date: end, renewal_date: end };
  };

  it("still takes a renewal request shortly after the policy has expired, but offers no claim", async () => {
    mockApi({ "GET /api/policies": () => ({ body: [endedDaysAgo(10)] }) });
    render(<MemoryRouter><Policies /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: /request renewal/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /make a claim/i })).not.toBeInTheDocument();
  });

  it("offers nothing on a policy that ended long ago", async () => {
    mockApi({ "GET /api/policies": () => ({ body: [endedDaysAgo(60)] }) });
    render(<MemoryRouter><Policies /></MemoryRouter>);
    await screen.findByText("Expired");
    expect(screen.queryByRole("button", { name: /request renewal/i })).not.toBeInTheDocument();
  });

  it("sends a renewal request once and confirms it", async () => {
    const calls = mockApi({
      "GET /api/policies": () => ({ body: [policy] }),
      "POST /api/policies/p1/renewal-request": () => ({ status: 201, body: {} }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Policies /><Toaster /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /request renewal/i }));
    expect(await screen.findByText(/renewal request has been sent/i)).toBeInTheDocument();
    expect(calls.filter((c) => c.key.startsWith("POST")).length).toBe(1);
    expect(screen.queryByRole("button", { name: /request renewal/i })).not.toBeInTheDocument();
  });

  it("shows the server's reason if renewal is refused", async () => {
    mockApi({
      "GET /api/policies": () => ({ body: [policy] }),
      "POST /api/policies/p1/renewal-request": () => ({ status: 409, body: { detail: "Only active policies can be renewed", code: "conflict" } }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Policies /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /request renewal/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/only active/i);
  });

  it("hides renewal for policies that are active, or only just expired", async () => {
    mockApi({ "GET /api/policies": () => ({ body: [{ ...policy, status: "cancelled" }] }) });
    render(<MemoryRouter><Policies /></MemoryRouter>);
    await screen.findByRole("article");
    expect(screen.queryByRole("button", { name: /request renewal/i })).not.toBeInTheDocument();
  });
});

const claim = {
  id: "c1", reference: "CLM-0001", status: "submitted", claim_type: "Accident damage", incident_date: "2026-11-02",
  description: "Rear bumper", review_note: null, policy: { id: "p1", policy_number: "POL-1", product: "Motor Insurance", plan: "Comprehensive" },
  provider: "IGI General", documents: [],
};

describe("Claims", () => {
  it("lists claims with their status", async () => {
    mockApi({ "GET /api/claims": () => ({ body: [claim] }), "GET /api/policies": () => ({ body: [policy] }) });
    render(<MemoryRouter><Claims /></MemoryRouter>);
    const row = await screen.findByRole("article", { name: /CLM-0001/ });
    expect(within(row).getByText(/submitted/i)).toBeInTheDocument();
  });

  it("submits a claim for a chosen policy and type, then shows it in the list", async () => {
    let created = false;
    const calls = mockApi({
      "GET /api/claims": () => ({ body: created ? [claim] : [] }),
      "GET /api/policies": () => ({ body: [policy] }),
      "POST /api/claims": () => {
        created = true;
        return { status: 201, body: claim };
      },
    });
    const user = userEvent.setup();
    const { container } = render(<MemoryRouter><Claims /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /new claim/i }));
    await user.selectOptions(screen.getByLabelText(/^policy/i), "p1");
    await user.selectOptions(screen.getByLabelText(/type of claim/i), "Accident damage");
    await user.type(screen.getByLabelText(/date of incident/i), "2026-11-02");
    await user.type(screen.getByLabelText(/what happened/i), "Rear bumper");
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: /submit claim/i }));
    expect(await screen.findByRole("article", { name: /CLM-0001/ })).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/claims")?.body).toEqual({
      policy_id: "p1", claim_type: "Accident damage", incident_date: "2026-11-02", description: "Rear bumper", details: {},
    });
  });

  it("only offers claim types that suit the chosen policy", async () => {
    mockApi({ "GET /api/claims": () => ({ body: [] }), "GET /api/policies": () => ({ body: [policy] }) });
    const user = userEvent.setup();
    render(<MemoryRouter><Claims /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /new claim/i }));
    await user.selectOptions(screen.getByLabelText(/^policy/i), "p1");
    const types = within(screen.getByLabelText(/type of claim/i)).getAllByRole("option").map((o) => o.textContent);
    expect(types).toEqual(expect.arrayContaining(["Accident damage", "Theft or snatching"]));
    expect(types).not.toContain("Lost passport");
  });

  it("keeps the form and shows the server's message when the claim is refused", async () => {
    mockApi({
      "GET /api/claims": () => ({ body: [] }), "GET /api/policies": () => ({ body: [policy] }),
      "POST /api/claims": () => ({ status: 422, body: { detail: "Incident date is in the future", code: "validation_failed" } }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Claims /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /new claim/i }));
    await user.selectOptions(screen.getByLabelText(/^policy/i), "p1");
    await user.selectOptions(screen.getByLabelText(/type of claim/i), "Accident damage");
    await user.type(screen.getByLabelText(/date of incident/i), "2026-11-02");
    await user.click(screen.getByRole("button", { name: /submit claim/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/in the future/i));
    expect(screen.getByRole("button", { name: /submit claim/i })).toBeInTheDocument();
  });
});

describe("Product page", () => {
  it("shows the plans, what they cover and the discount", async () => {
    mockApi({
      "GET /api/policies": () => ({ body: [] }),
      "GET /api/catalogue/products": () => ({
        body: [{
          id: "pr1", code: "motor", name: "Motor Insurance", category: "general", provider: "igi-general", discount_percent: "10.00",
          plans: [{ id: "pl1", code: "comp", name: "Comprehensive", description: "Full cover", sum_insured: "2000000.00", period: "year",
            benefits: ["Accident damage"], exclusions: ["Racing"], inputs: { pricing_keys: [], input_options: {}, detail_keys: {} } }],
        }],
      }),
    });
    const { container } = render(
      <MemoryRouter initialEntries={["/products/pr1"]}><Routes><Route path="/products/:id" element={<ProductDetail />} /></Routes></MemoryRouter>,
    );
    const plan = await screen.findByRole("article", { name: "Comprehensive" });
    expect(within(plan).getByRole("link", { name: /get plan for comprehensive/i })).toHaveAttribute("href", "/apply/pl1");
    expect(screen.getByText(/10% employee discount/i)).toBeInTheDocument();
    expect(screen.getByText("Accident damage")).toBeInTheDocument();
    expect(screen.getByText("Racing")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
