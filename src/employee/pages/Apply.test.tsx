import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Apply } from "./Apply";
import { Applications } from "./Applications";
import { Dependents } from "./Dependents";
import { mockApi } from "../../shared/testing";

const travel = {
  id: "pr1", code: "travel", name: "Travel Insurance", category: "general", provider: "igi-general", discount_percent: "10.00",
  plans: [{
    id: "pl1", code: "t1", name: "Europe Plus", description: null, sum_insured: null, period: "trip", benefits: [], exclusions: [],
    inputs: { pricing_keys: ["trip", "duration_days"], input_options: { trip: ["single", "annual"] }, detail_keys: { destination: "text" } },
    family_cover: true,
  }],
};
const quoteReply = {
  plan_id: "pl1", plan: "Europe Plus", product: "Travel Insurance", period: "trip", gross: "5000.00", discount_percent: "10.00", net: "4500.00",
  lines: [{ label: "Premium", amount: "5000.00" }], consent_text_version: "2026-12-v1",
  payroll_options: [{ frequency: "annual", count: 1, first_amount: "4500.00", total: "4500.00" }],
};
type Dep = { id: string; relation: string; full_name: string; date_of_birth: string; id_number_masked: string | null };
const deps: Dep[] = [{ id: "d1", relation: "spouse", full_name: "Sana", date_of_birth: "1990-01-01", id_number_masked: "*****1234" }];

function renderApply() {
  return render(
    <MemoryRouter initialEntries={["/apply/pl1"]}>
      <Routes>
        <Route path="/apply/:planId" element={<Apply />} />
        <Route path="/applications" element={<h1>My requests</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

const job = {
  id: "e1", company_id: "c1", company_name: "Packages Ltd", employee_no: "9001", department: "Finance", grade: "M3", status: "active",
  full_name: "Amna Khan", work_email: "amna@packages.example", mobile: "0300-1112223", cnic_last4: "4567",
};

describe("Apply", () => {
  it("shows the employee's own details from their record and does not let them be edited or sent", async () => {
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: [] }),
      "GET /api/me/employments": () => ({ body: [job] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    const { container } = renderApply();
    const group = await screen.findByRole("group", { name: /your details/i });
    for (const [label, value] of [["Full name", "Amna Khan"], ["Employee number", "9001"], ["Company", "Packages Ltd"], ["Department", "Finance"],
      ["Grade", "M3"], ["Work email", "amna@packages.example"], ["Mobile", "0300-1112223"], ["CNIC", "Ending in 4567"]]) {
      const box = within(group).getByLabelText(label);
      expect(box).toHaveValue(value);
      expect(box).toBeDisabled();
    }
    expect(within(group).queryByText(/4567/, { selector: "label" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.selectOptions(screen.getByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText(/duration days/i), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    await screen.findByText(/you pay/i);
    // nothing about the employee travels with the request: the server uses the signed-in person
    expect(calls.find((c) => c.key === "POST /api/quotes")?.body).toEqual({
      plan_id: "pl1", inputs: { trip: "single", duration_days: 10, destination: "Paris" }, member_ids: [],
    });
  });

  it("asks which company to buy through only when the employee has more than one", async () => {
    const other = { ...job, id: "e2", company_name: "Packages Lanka", employee_no: "77" };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: [] }),
      "GET /api/me/employments": () => ({ body: [job, other] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
      "POST /api/applications": () => ({ status: 201, body: { id: "a1" } }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/buying through/i), "e2");
    expect(screen.getByLabelText("Employee number")).toHaveValue("77");
    await user.selectOptions(screen.getByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText(/duration days/i), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    await screen.findByText(/you pay/i);
    await user.click(screen.getByRole("checkbox", { name: /i have read/i }));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/applications")).toBe(true));
    expect(calls.find((c) => c.key === "POST /api/applications")?.body).toMatchObject({ employment_id: "e2" });
  });

  it("prices a plan from the plan's own questions and members", async () => {
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: deps }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    const { container } = renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText(/duration days/i), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    await user.click(screen.getByRole("checkbox", { name: /sana/i }));
    expect(await axe(container)).toHaveNoViolations();
    expect(screen.getAllByRole("listitem").filter((li) => li.closest("ol.stepper"))).toHaveLength(1);
    // the form and the payment details are one page with one button, and no separate quote or send step
    expect(screen.getByRole("heading", { name: "Payment details" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /get plan/i })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /send request/i })).not.toBeInTheDocument();
    expect(await screen.findByText(/you pay/i)).toBeInTheDocument();
    expect(screen.queryByText("Your quote")).not.toBeInTheDocument();
    expect(screen.getByText(/you pay/i).nextElementSibling).toHaveTextContent(/4,500/);
    expect(calls.find((c) => c.key === "POST /api/quotes")?.body).toEqual({
      plan_id: "pl1", inputs: { trip: "single", duration_days: 10, destination: "Paris" }, member_ids: ["d1"],
    });
  });

  it("hides who else is covered when the plan does not allow family members", async () => {
    mockApi({
      "GET /api/catalogue/products": () => ({ body: [{ ...travel, plans: [{ ...travel.plans[0], family_cover: false }] }] }),
      "GET /api/dependents": () => ({ body: deps }),
    });
    renderApply();
    await screen.findByLabelText(/^trip/i);
    expect(screen.queryByRole("group", { name: /who else is covered/i })).not.toBeInTheDocument();
  });

  it("asks a phone plan for the device IMEI", async () => {
    const handset = { ...travel, plans: [{ ...travel.plans[0], family_cover: false,
      inputs: { pricing_keys: [], input_options: {}, detail_keys: { imei: "imei", device_model: "text", device_value: "money" } } }] };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [handset] }),
      "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.type(await screen.findByLabelText("Device IMEI"), "490154203237518");
    await user.type(screen.getByLabelText(/device model/i), "Galaxy A55");
    await user.type(screen.getByLabelText(/device value/i), "90000");
    await screen.findByText(/you pay/i);
    expect(calls.find((c) => c.key === "POST /api/quotes")?.body).toMatchObject({ inputs: { imei: "490154203237518" } });
  });

  it("submits the request with the chosen payroll frequency and goes to my requests", async () => {
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
      "POST /api/applications": () => ({ status: 201, body: { id: "a1" } }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "annual");
    await user.type(screen.getByLabelText(/duration days/i), "365");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    await user.click(await screen.findByRole("radio", { name: /1 payment/i }));
    // nothing is sent until the payroll consent under the payment details is ticked
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    expect(calls.some((c) => c.key === "POST /api/applications")).toBe(false);
    await user.click(screen.getByRole("checkbox", { name: /i have read/i }));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    expect(await screen.findByRole("heading", { name: /my requests/i })).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/applications")?.body).toMatchObject({ plan_id: "pl1", frequency: "annual", consent_text_version: "2026-12-v1" });
  });

  it("shows the server's reason when no price can be given", async () => {
    mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }), "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ status: 422, body: { detail: "No rate is set for these details", code: "validation_failed" } }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText(/duration days/i), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    expect(await screen.findByRole("alert")).toHaveTextContent(/no rate is set/i);
  });

  it("sends choices in the type the server published, and leaves optional questions out when blank (motor)", async () => {
    const motor = {
      id: "pr2", code: "motor", name: "Motor", category: "vehicle", provider: "igi-general", discount_percent: "0.00",
      plans: [{
        id: "pl1", code: "c", name: "Comprehensive", description: null, sum_insured: null, period: "year", benefits: [], exclusions: [],
        inputs: {
          pricing_keys: ["tracker", "cover_days"], input_options: { tracker: [true, false], cover_days: [5, 10] },
          detail_keys: { vehicle_value: "money", accessories_value: "money", registration_no: "text" },
          optional_keys: ["accessories_value", "registration_no"],
        },
      }],
    };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [motor] }), "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^tracker/i), "Yes");
    await user.selectOptions(screen.getByLabelText(/cover days/i), "10");
    await user.type(screen.getByLabelText(/vehicle value/i), "3200000");
    expect(screen.getByLabelText(/accessories value/i)).not.toBeRequired();
    await screen.findByText(/you pay/i);
    expect(calls.find((c) => c.key === "POST /api/quotes")?.body).toEqual({
      plan_id: "pl1", inputs: { tracker: true, cover_days: 10, vehicle_value: "3200000" }, member_ids: [],
    });
  });

  it("offers a list of car companies, and an Other choice that opens a box to type one", async () => {
    const motor = {
      id: "pr2", code: "motor", name: "Motor", category: "vehicle", provider: "igi-general", discount_percent: "0.00",
      plans: [{
        id: "pl1", code: "c", name: "Comprehensive", description: null, sum_insured: null, period: "year", benefits: [], exclusions: [],
        inputs: { pricing_keys: [], input_options: {}, detail_keys: { vehicle_value: "money", car_company: "car_make" }, optional_keys: ["car_company"] },
      }],
    };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [motor] }), "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    renderApply();
    const list = await screen.findByLabelText("Car company");
    expect(within(list).getByRole("option", { name: "Toyota" })).toBeInTheDocument();
    expect(within(list).getByRole("option", { name: "Suzuki" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Car company name")).not.toBeInTheDocument();
    await user.selectOptions(list, "Other");
    await user.type(await screen.findByLabelText("Car company name"), "Dongfeng");
    await user.type(screen.getByLabelText(/vehicle value/i), "3200000");
    await screen.findByText(/you pay/i);
    expect(calls.find((c) => c.key === "POST /api/quotes")?.body).toMatchObject({ inputs: { vehicle_value: "3200000", car_company: "Dongfeng" } });
    await user.selectOptions(list, "Honda");
    expect(screen.queryByLabelText("Car company name")).not.toBeInTheDocument();
  });

  it("does not ask for a price, or allow the request, until every required question is answered", async () => {
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }), "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    expect(screen.getByText(/your price and payment options will appear here/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /get plan/i })).toBeDisabled();
    expect(calls.some((c) => c.key === "POST /api/quotes")).toBe(false);
  });

  it("says so when the plan does not exist", async () => {
    mockApi({ "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/dependents": () => ({ body: [] }) });
    renderApply();
    expect(await screen.findByText(/plan is not available/i)).toBeInTheDocument();
  });
});

const app = (extra = {}) => ({
  id: "a1", status: "submitted", product: "Travel Insurance", plan: "Europe Plus", premium_net: "4500.00", premium_period: "trip",
  frequency: "annual", review_note: null, reply_note: null, consent_given: false, consent_text_version: "2026-12-v1",
  submitted_at: "2026-12-01T10:00:00Z", members: [{ relation: "self", full_name: "Amna" }], ...extra,
});

describe("Applications", () => {
  it("lists requests with their status", async () => {
    mockApi({ "GET /api/applications": () => ({ body: [app()] }) });
    const { container } = render(<MemoryRouter><Applications /></MemoryRouter>);
    const card = await screen.findByRole("article", { name: /travel insurance/i });
    expect(within(card).getByText(/submitted/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("shows requests without any payroll consent controls", async () => {
    mockApi({ "GET /api/applications": () => ({ body: [app({ consent_given: false }), app({ id: "a2", consent_given: true, product: "Motor" })] }) });
    render(<MemoryRouter><Applications /></MemoryRouter>);
    expect(await screen.findAllByRole("button", { name: /withdraw request/i })).toHaveLength(2);
    expect(screen.queryByText(/payroll consent/i)).not.toBeInTheDocument();
  });

  it("lets the employee answer an information request", async () => {
    const calls = mockApi({
      "GET /api/applications": () => ({ body: [app({ status: "info_requested", review_note: "Send the vehicle registration" })] }),
      "POST /api/applications/a1/reply": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Applications /></MemoryRouter>);
    expect(await screen.findByText(/send the vehicle registration/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/your reply/i), "Registration is LEA-123");
    await user.click(screen.getByRole("button", { name: /send reply/i }));
    expect(await screen.findByText(/reply sent/i)).toBeInTheDocument();
    expect(calls.find((c) => c.key.endsWith("/reply"))?.body).toEqual({ message: "Registration is LEA-123" });
  });

  it("withdraws a request after confirming", async () => {
    const calls = mockApi({
      "GET /api/applications": () => ({ body: [app()] }),
      "POST /api/applications/a1/withdraw": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Applications /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /withdraw request/i }));
    expect(calls.some((c) => c.key.endsWith("/withdraw"))).toBe(false);
    await user.click(screen.getByRole("button", { name: /yes, withdraw/i }));
    expect(calls.some((c) => c.key.endsWith("/withdraw"))).toBe(true);
  });
});

describe("Dependents", () => {
  it("lists, adds and removes people", async () => {
    let list: Dep[] = [...deps];
    const calls = mockApi({
      "GET /api/dependents": () => ({ body: list }),
      "POST /api/dependents": () => { list = [...list, { id: "d2", relation: "child", full_name: "Ali", date_of_birth: "2015-05-05", id_number_masked: null }]; return { status: 201, body: {} }; },
      "DELETE /api/dependents/d1": () => { list = list.filter((d) => d.id !== "d1"); return { status: 204 }; },
    });
    const user = userEvent.setup();
    const { container } = render(<MemoryRouter><Dependents /></MemoryRouter>);
    expect(await screen.findByText("Sana")).toBeInTheDocument();
    expect(screen.getByText(/\*{5}1234/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.selectOptions(screen.getByLabelText(/relation/i), "child");
    await user.type(screen.getByLabelText(/full name/i), "Ali");
    await user.type(screen.getByLabelText(/date of birth/i), "2015-05-05");
    await user.click(screen.getByRole("button", { name: /add person/i }));
    expect(await screen.findByText("Ali")).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/dependents")?.body).toEqual({ relation: "child", full_name: "Ali", date_of_birth: "2015-05-05" });
    await user.click(screen.getByRole("button", { name: /remove sana/i }));
    await user.click(screen.getByRole("button", { name: /yes, remove/i }));
    await screen.findByText("Ali");
    expect(screen.queryByText("Sana")).not.toBeInTheDocument();
  });

  it("offers parent as a relation", async () => {
    const calls = mockApi({
      "GET /api/dependents": () => ({ body: [] }),
      "POST /api/dependents": () => ({ status: 201, body: {} }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Dependents /></MemoryRouter>);
    await user.selectOptions(await screen.findByLabelText(/relation/i), "parent");
    await user.type(screen.getByLabelText(/full name/i), "Rashid Khan");
    await user.type(screen.getByLabelText(/date of birth/i), "1962-03-04");
    await user.click(screen.getByRole("button", { name: /add person/i }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/dependents")).toBe(true));
    expect(calls.find((c) => c.key === "POST /api/dependents")?.body).toEqual({ relation: "parent", full_name: "Rashid Khan", date_of_birth: "1962-03-04" });
  });
});
