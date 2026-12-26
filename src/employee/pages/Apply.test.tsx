import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "../../shared/Toaster";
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
    await screen.findByLabelText("Full name");
    const group = screen.getByRole("region", { name: /your details/i });
    for (const [label, value] of [["Full name", "Amna Khan"], ["Employee number", "9001"], ["Company", "Packages Ltd"], ["Department", "Finance"],
      ["Grade", "M3"], ["Work email", "amna@packages.example"], ["Mobile", "0300-1112223"], ["CNIC", "Ending in 4567"]]) {
      const box = within(group).getByLabelText(label);
      expect(box).toHaveValue(value);
      expect(box).toBeDisabled();
    }
    expect(within(group).queryByText(/4567/, { selector: "label" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.selectOptions(screen.getByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText("Days"), "10");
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
    await user.type(screen.getByLabelText("Days"), "10");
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
    await user.type(screen.getByLabelText("Days"), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    await user.click(screen.getByRole("checkbox", { name: /sana/i }));
    expect(await axe(container)).toHaveNoViolations();
    expect(container.querySelector(".stepper")).toBeNull();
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

  it("lists each tax and fee and what the employee pays in total", async () => {
    mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: deps }),
      "POST /api/quotes": () => ({ body: { ...quoteReply, charges: [{ label: "Sales tax", amount: "720.00" }], payable: "5220.00" } }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText("Days"), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    expect(await screen.findByText("Sales tax")).toBeInTheDocument();
    expect(screen.getByText(/you pay/i).nextElementSibling).toHaveTextContent(/5,220/);
  });

  it("calls a takaful price a contribution and shows the wakala fee as included", async () => {
    mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: deps }),
      "POST /api/quotes": () => ({ body: { ...quoteReply, takaful: true, wakala_fee: "900.00", lines: [{ label: "Contribution", amount: "5000.00" }], charges: [{ label: "Stamp duty", amount: "10.00" }], payable: "4510.00" } }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText("Days"), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    expect((await screen.findAllByText("Contribution")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Premium")).not.toBeInTheDocument();
    expect(screen.getByText("Wakala fee (included)").nextElementSibling).toHaveTextContent(/900/);
  });

  it("lets the employee buy for a family member they pay for, and sends only that member", async () => {
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }),
      "GET /api/dependents": () => ({ body: deps }),
      "GET /api/me/employments": () => ({ body: [job] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    renderApply();
    const buying = await screen.findByLabelText("Buying for");
    expect(buying).toHaveValue("self");
    expect(screen.queryByLabelText("Family member")).not.toBeInTheDocument();
    await user.selectOptions(buying, "family");
    await user.selectOptions(await screen.findByLabelText("Family member"), "d1");
    expect(screen.queryByRole("checkbox", { name: /^sana/i })).not.toBeInTheDocument();   // family cover is a different question
    expect(screen.getByLabelText("Full name")).toHaveValue("Amna Khan");                  // the employee's details stay as they are
    await user.click(screen.getByLabelText(/knows about this cover and agrees/));         // the insurer needs the declaration
    await user.selectOptions(screen.getByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText("Days"), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    await screen.findByText(/you pay/i);
    expect(calls.filter((c) => c.key === "POST /api/quotes").pop()?.body).toEqual({
      plan_id: "pl1", inputs: { trip: "single", duration_days: 10, destination: "Paris" }, member_ids: [], insured_dependent_id: "d1",
    });
  });

  it("asks the plan's own questions, waits for the required ones, and sends the answers", async () => {
    const form = [
      { key: "hospital", label: "Preferred hospital", type: "text", required: true, options: [], help: "Where you would like treatment" },
      { key: "smoker", label: "Do you smoke?", type: "yes_no", required: true, options: [], help: "" },
      { key: "room", label: "Room type", type: "choice", required: false, options: ["Private", "Shared"], help: "" },
    ];
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [{ ...travel, plans: [{ ...travel.plans[0], form }] }] }),
      "GET /api/dependents": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [job] }),
      "POST /api/quotes": () => ({ body: quoteReply }), "POST /api/applications": () => ({ status: 201, body: { id: "app1" } }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText("Days"), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    expect(screen.getByText("Where you would like treatment")).toBeInTheDocument();
    expect(screen.getByLabelText(/room type \(optional\)/i)).toBeInTheDocument();
    expect(screen.getByText(/your price and payment options will appear here/i)).toBeInTheDocument();   // required answers missing
    await user.type(screen.getByLabelText("Preferred hospital"), "Aga Khan");
    await user.selectOptions(screen.getByLabelText("Do you smoke?"), "no");
    await screen.findByText(/you pay/i);
    await user.click(screen.getByLabelText(/i agree/i));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/applications")).toBe(true));
    expect(calls.find((c) => c.key === "POST /api/applications")?.body).toMatchObject({ answers: { hospital: "Aga Khan", smoker: false } });
  });

  it("asks for the papers the plan names, needs the required ones, and sends each under its own kind", async () => {
    const documents = [{ kind: "medical_report", label: "Latest medical report", required: true }];
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [{ ...travel, plans: [{ ...travel.plans[0], documents }] }] }),
      "GET /api/dependents": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [job] }),
      "POST /api/quotes": () => ({ body: quoteReply }), "POST /api/applications": () => ({ status: 201, body: { id: "app1" } }),
      "POST /api/applications/app1/documents/medical_report": () => ({ status: 201, body: {} }),
      "POST /api/applications/app1/documents-done": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    await user.type(screen.getByLabelText("Days"), "10");
    await user.type(screen.getByLabelText(/destination/i), "Paris");
    expect(screen.queryByLabelText(/passport/i)).not.toBeInTheDocument();         // the standard travel papers are replaced
    await screen.findByText(/you pay/i);
    await user.click(screen.getByLabelText(/i agree/i));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    expect(screen.getByLabelText(/latest medical report/i)).toHaveAccessibleDescription("Choose a file.");
    expect(calls.map((c) => c.key)).not.toContain("POST /api/applications");
    await user.upload(screen.getByLabelText(/latest medical report/i), new File([new Uint8Array(100)], "r.pdf", { type: "application/pdf" }));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/applications/app1/documents-done")).toBe(true));
    expect(calls.some((c) => c.key === "POST /api/applications/app1/documents/medical_report")).toBe(true);
  });

  it("does not offer buying for a family member when underwriting has turned it off", async () => {
    mockApi({
      "GET /api/catalogue/products": () => ({ body: [{ ...travel, plans: [{ ...travel.plans[0], buy_for_family: false }] }] }),
      "GET /api/dependents": () => ({ body: deps }),
      "GET /api/me/employments": () => ({ body: [job] }),
    });
    renderApply();
    await screen.findByLabelText("Full name");
    expect(screen.queryByLabelText("Buying for")).not.toBeInTheDocument();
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

  it("asks a life plan who the beneficiary is, needs the answer for a price, and sends it", async () => {
    const life = {
      id: "pr3", code: "term-life", name: "Term Life", category: "life", provider: "igi-life", discount_percent: "0.00",
      plans: [{
        id: "pl1", code: "a", name: "Term A", description: null, sum_insured: null, period: "year", benefits: [], exclusions: [], family_cover: false,
        inputs: { pricing_keys: [], input_options: {}, optional_keys: ["beneficiary_cnic"],
          detail_keys: { beneficiary_cnic: "text", beneficiary_name: "text", beneficiary_relationship: "text" } },
      }],
    };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [life] }),
      "GET /api/dependents": () => ({ body: [] }),
      "GET /api/me/employments": () => ({ body: [job] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    renderApply();
    const card = await screen.findByRole("region", { name: "Beneficiary details" });
    await userEvent.type(within(card).getByLabelText("Beneficiary name"), "Sana Khan");
    expect(screen.queryByText("You pay")).not.toBeInTheDocument();
    await userEvent.type(within(card).getByLabelText("Beneficiary relationship"), "Wife");
    expect(await screen.findByText("You pay")).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/quotes")!.body).toMatchObject({ inputs: { beneficiary_name: "Sana Khan", beneficiary_relationship: "Wife" } });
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
    await user.type(screen.getByLabelText("Days"), "365");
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
    await user.type(screen.getByLabelText("Days"), "10");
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
    await user.type(screen.getByLabelText(/invoice price/i), "3200000");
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
    await user.type(screen.getByLabelText(/invoice price/i), "3200000");
    await screen.findByText(/you pay/i);
    expect(calls.find((c) => c.key === "POST /api/quotes")?.body).toMatchObject({ inputs: { vehicle_value: "3200000", car_company: "Dongfeng" } });
    await user.selectOptions(list, "Honda");
    expect(screen.queryByLabelText("Car company name")).not.toBeInTheDocument();
  });

  it("asks the IGI motor questions, shows the SAP details read-only, and uploads the chosen documents after the request is made", async () => {
    const motor = {
      id: "pr2", code: "motor", name: "Motor", category: "vehicle", provider: "igi-general", discount_percent: "0.00",
      plans: [{
        id: "pl1", code: "c", name: "Comprehensive", description: null, sum_insured: null, period: "year", benefits: [], exclusions: [],
        inputs: {
          pricing_keys: ["tracker"],
          input_options: { tracker: [true, false], vehicle_color: ["White", "Black"], vehicle_use: ["Private", "Commercial"], filer: ["Filer", "Non-filer"],
            politically_exposed: ["Yes", "No"], related_to_pep: ["Yes", "No"] },
          detail_keys: { car_company: "car_make", model_year: "year", vehicle_color: "choice", vehicle_use: "choice", filer: "choice",
            tracker_vendor: "text", description: "long_text", vehicle_value: "money", engine_no: "text", chassis_no: "text", registration_no: "text",
            source_of_income: "text", customer_profile: "text", politically_exposed: "choice", related_to_pep: "choice" },
          optional_keys: ["vehicle_use", "tracker_vendor", "description", "engine_no", "chassis_no", "registration_no"],
        },
      }],
    };
    const sap = { ...job, date_of_birth: "1990-05-20", gender: "female", profile: { father_name: "Raza Khan", city: "Karachi", politically_exposed: "no" } };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [motor] }), "GET /api/dependents": () => ({ body: [] }),
      "GET /api/me/employments": () => ({ body: [sap] }), "POST /api/quotes": () => ({ body: quoteReply }),
      "POST /api/applications": () => ({ status: 201, body: { id: "app1" } }),
      "POST /api/applications/app1/documents/cnic_front": () => ({ status: 201, body: {} }),
      "POST /api/applications/app1/documents/picture_3": () => ({ status: 201, body: {} }),
      "POST /api/applications/app1/documents-done": () => ({ body: { notified: true } }),
    });
    const user = userEvent.setup();
    const { container } = renderApply();
    const group = await screen.findByRole("region", { name: /your details/i });
    await within(group).findByLabelText("Father / husband name");
    expect(within(group).getByLabelText("Father / husband name")).toHaveValue("Raza Khan");
    expect(within(group).getByLabelText("City")).toHaveValue("Karachi");
    expect(within(group).getByLabelText("NTN")).toHaveValue("Not on record");
    expect(screen.getByRole("region", { name: "Vehicle details" })).toBeInTheDocument();
    expect(within(group).getByLabelText("Politically exposed person (PEP)")).toBeRequired();   // asked, not read from SAP
    expect(within(group).getByLabelText("Politically exposed person (PEP)")).toBeEnabled();
    expect(within(group).getByLabelText("Date of birth")).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    expect(screen.queryByLabelText("Tracker vendor")).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Tracker device"), "true");
    expect(screen.getByLabelText("Tracker vendor")).toBeRequired();
    await user.selectOptions(screen.getByLabelText("Car company"), "Toyota");
    await user.selectOptions(screen.getByLabelText("Vehicle manufacture year"), String(new Date().getFullYear()));
    await user.selectOptions(screen.getByLabelText("Vehicle color"), "White");
    await user.selectOptions(screen.getByLabelText("Filer status"), "Filer");
    await user.type(screen.getByLabelText("Tracker vendor"), "Tracker Co");
    await user.type(screen.getByLabelText(/invoice price/i), "3200000");
    await user.type(screen.getByLabelText("Vehicle registration number"), "ABC-123");
    await user.type(screen.getByLabelText("Source of income"), "Salary");
    await user.type(screen.getByLabelText("Profile of customer"), "Salaried");
    await user.selectOptions(screen.getByLabelText("Politically exposed person (PEP)"), "No");
    await user.selectOptions(screen.getByLabelText("Related to a PEP"), "Yes");

    await user.upload(screen.getByLabelText("CNIC copy, front"), new File(["x"], "front.png", { type: "image/png" }));
    await user.upload(screen.getByLabelText("Picture 3"), new File(["x"], "car.jpg", { type: "image/jpeg" }));
    await screen.findByText(/you pay/i);
    await user.click(screen.getByLabelText(/I agree/i));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    await screen.findByRole("heading", { name: "My requests" });
    const keys = calls.map((c) => c.key);
    expect(keys.indexOf("POST /api/applications")).toBeLessThan(keys.indexOf("POST /api/applications/app1/documents/cnic_front"));
    expect(keys).toContain("POST /api/applications/app1/documents/picture_3");
    expect(keys.indexOf("POST /api/applications/app1/documents-done")).toBeGreaterThan(keys.indexOf("POST /api/applications/app1/documents/picture_3"));
    expect(calls.find((c) => c.key === "POST /api/applications")?.body).toMatchObject({
      inputs: { tracker: true, car_company: "Toyota", vehicle_color: "White", filer: "Filer", tracker_vendor: "Tracker Co", vehicle_value: "3200000", registration_no: "ABC-123",
        source_of_income: "Salary", customer_profile: "Salaried", politically_exposed: "No", related_to_pep: "Yes" },
    });
  });

  it("asks the IGI travel questions in four section cards, needs the declarations and the three papers, and sends them", async () => {
    const trip = {
      id: "pr3", code: "travel", name: "Travel Sure", category: "travel", provider: "igi-general", discount_percent: "0.00",
      plans: [{
        id: "pl1", code: "t", name: "Majestic", description: null, sum_insured: null, period: "trip", benefits: [], exclusions: [], family_cover: true,
        inputs: {
          pricing_keys: ["trip", "traveller", "duration_days"],
          input_options: { trip: ["single", "annual"], traveller: ["individual", "family"], duration_days: [7, 14] },
          detail_keys: { travel_from: "date", destination: "text", passport_no: "text", mother_name: "text", beneficiary_name: "text",
            beneficiary_cnic: "text", beneficiary_relationship: "text", beneficiary_address: "long_text",
            declaration_not_for_treatment: "declaration", declaration_good_health: "declaration", medical_history: "long_text" },
          optional_keys: ["beneficiary_cnic", "medical_history"],
        },
      }],
    };
    const sap = { ...job, date_of_birth: "1990-05-20", gender: "female", profile: { city: "Karachi", address: "House 1", telephone: "021-111", cnic_issue_date: "2019-03-04" } };
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [trip] }), "GET /api/dependents": () => ({ body: [] }),
      "GET /api/me/employments": () => ({ body: [sap] }), "POST /api/quotes": () => ({ body: quoteReply }),
      "POST /api/applications": () => ({ status: 201, body: { id: "app1" } }),
      "POST /api/applications/app1/documents/passport": () => ({ status: 201, body: {} }),
      "POST /api/applications/app1/documents/cnic_front": () => ({ status: 201, body: {} }),
      "POST /api/applications/app1/documents/cnic_back": () => ({ status: 201, body: {} }),
      "POST /api/applications/app1/documents-done": () => ({ body: { notified: true } }),
    });
    const user = userEvent.setup();
    const { container } = renderApply();
    const mine = await screen.findByRole("region", { name: /your details/i });
    await within(mine).findByLabelText("City");
    expect(within(mine).getByLabelText("Address")).toHaveValue("House 1");
    expect(within(mine).getByLabelText("Phone")).toHaveValue("021-111");
    expect(within(mine).queryByLabelText("NTN")).not.toBeInTheDocument();
    expect(within(mine).getByLabelText("Passport number")).toBeRequired();
    expect(within(mine).getByLabelText("Mother's name")).toBeEnabled();
    for (const name of ["Trip details", "Beneficiary details", "Declaration", "Documents"]) expect(screen.getByRole("region", { name })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    expect(screen.getByLabelText("Beneficiary CNIC")).not.toBeRequired();
    expect(screen.getByLabelText(/not travelling to receive medical treatment/i)).toBeRequired();

    await user.type(within(mine).getByLabelText("Passport number"), "AB1234567");
    await user.type(within(mine).getByLabelText("Mother's name"), "Nasreen Khan");
    await user.selectOptions(screen.getByLabelText("Trip type"), "single");
    await user.selectOptions(screen.getByLabelText("Travel type"), "individual");
    await user.selectOptions(screen.getByLabelText("Days"), "7");
    await user.type(screen.getByLabelText("Travelling from"), new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
    await user.type(screen.getByLabelText("Destination"), "Worldwide");
    await user.type(screen.getByLabelText("Beneficiary name"), "Sana Khan");
    await user.type(screen.getByLabelText("Beneficiary relationship"), "Spouse");
    await user.type(screen.getByLabelText("Beneficiary address"), "House 1, Karachi");
    await user.click(screen.getByLabelText(/not travelling to receive medical treatment/i));
    await user.click(screen.getByLabelText(/in good health/i));
    await screen.findByText(/you pay/i);
    await user.click(screen.getByLabelText(/I agree/i));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    for (const paper of ["Passport *", "CNIC front side *", "CNIC back side *"]) {
      expect(screen.getByLabelText(paper)).toHaveAccessibleDescription("Choose a file.");   // the three papers are needed
    }
    expect(calls.map((c) => c.key)).not.toContain("POST /api/applications");

    const png = (n: string) => new File(["x"], n, { type: "image/png" });
    await user.upload(screen.getByLabelText("Passport *"), png("pass.png"));
    await user.upload(screen.getByLabelText("CNIC front side *"), png("f.png"));
    await user.upload(screen.getByLabelText("CNIC back side *"), png("b.png"));
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    await screen.findByRole("heading", { name: "My requests" });
    const keys = calls.map((c) => c.key);
    expect(keys.indexOf("POST /api/applications/app1/documents-done")).toBeGreaterThan(keys.indexOf("POST /api/applications/app1/documents/cnic_back"));
    expect(calls.find((c) => c.key === "POST /api/applications")?.body).toMatchObject({
      inputs: { trip: "single", traveller: "individual", duration_days: 7, destination: "Worldwide", passport_no: "AB1234567", mother_name: "Nasreen Khan",
        beneficiary_name: "Sana Khan", declaration_not_for_treatment: "Yes", declaration_good_health: "Yes" },
    });
  });

  it("refuses a document of the wrong type before anything is sent", async () => {
    const motor = {
      id: "pr2", code: "motor", name: "Motor", category: "vehicle", provider: "igi-general", discount_percent: "0.00",
      plans: [{ id: "pl1", code: "c", name: "Comprehensive", description: null, sum_insured: null, period: "year", benefits: [], exclusions: [],
        inputs: { pricing_keys: [], input_options: {}, detail_keys: { model_year: "year", vehicle_value: "money" }, optional_keys: [] } }],
    };
    mockApi({ "GET /api/catalogue/products": () => ({ body: [motor] }), "GET /api/dependents": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [job] }) });
    const user = userEvent.setup({ applyAccept: false });
    renderApply();
    await user.upload(await screen.findByLabelText("Delivery order"), new File(["x"], "run.exe", { type: "application/x-msdownload" }));
    expect(await screen.findByText(/choose a pdf, jpeg or png/i)).toBeInTheDocument();
  });

  it("asks for no price until every required question is answered, and marks what is missing", async () => {
    const calls = mockApi({
      "GET /api/catalogue/products": () => ({ body: [travel] }), "GET /api/dependents": () => ({ body: [] }),
      "POST /api/quotes": () => ({ body: quoteReply }),
    });
    const user = userEvent.setup();
    renderApply();
    await user.selectOptions(await screen.findByLabelText(/^trip/i), "single");
    expect(screen.getByText(/your price and payment options will appear here/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /get plan/i }));
    expect(screen.getByLabelText("Days")).toHaveAccessibleDescription("Fill in this field.");
    expect(screen.getByLabelText("Days")).toBeInvalid();
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
    await user.type(screen.getByLabelText("Days"), "1");
    expect(screen.getByLabelText("Days")).not.toHaveAccessibleDescription();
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
    render(<MemoryRouter><Applications /><Toaster /></MemoryRouter>);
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
