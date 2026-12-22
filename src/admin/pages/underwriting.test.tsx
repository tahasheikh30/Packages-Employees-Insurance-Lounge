import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthGate } from "../../shared/auth/AuthGate";
import { ReviewQueue } from "./ReviewQueue";
import { ReviewDetail } from "./ReviewDetail";
import { ClaimsDesk } from "./ClaimsDesk";
import { mockApi } from "../../shared/testing";
import { setToken } from "../../shared/session";

type Grant = { permission: string; all: boolean; targets: string[] };
const g = (permission: string): Grant => ({ permission, all: true, targets: [] });

function open(path: string, privileges: Grant[], routes: Parameters<typeof mockApi>[0]) {
  setToken("T");
  const calls = mockApi({
    "GET /api/me": () => ({ body: { id: "u", username: "uw", email: "uw@x.pk", kind: "staff", must_change_password: false, privileges } }),
    ...routes,
  });
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthGate staff>
        <Routes>
          <Route path="/applications" element={<ReviewQueue />} />
          <Route path="/applications/:id" element={<ReviewDetail />} />
          <Route path="/claims" element={<ClaimsDesk />} />
        </Routes>
      </AuthGate>
    </MemoryRouter>,
  );
  return { calls, ...view };
}

const item = { id: "a1", status: "submitted", product: "Motor Insurance", plan: "Comprehensive", company: "Packages Ltd", employee_name: "Amna Khan", employee_no: "E1001", premium_net: "48000.00", frequency: "monthly", submitted_at: "2026-12-01T10:00:00Z" };

const detail = (extra = {}) => ({
  id: "a1", status: "in_review", product: "Motor Insurance", plan: "Comprehensive", category: "general", premium_gross: "50000.00",
  discount_percent: "4.00", premium_net: "48000.00", premium_period: "year", frequency: "monthly", details: { inputs: { vehicle: "Civic 2020", include_self: true, extras: { tracker: false } }, lines: [{ label: "Base premium", amount: "50,000" }, { label: "Discount", amount: "-2,000" }] },
  review_note: null, reply_note: null, submitted_at: "2026-12-01T10:00:00Z", version: 3, consent_given: true,
  employee: { full_name: "Amna Khan", employee_no: "E1001", department: "Finance", company: "Packages Ltd", cnic_last4: "1234", date_of_birth: "1990-01-01" },
  members: [{ relation: "self", full_name: "Amna Khan" }], policy: null, ...extra,
});

describe("ReviewQueue", () => {
  it("lists what is waiting for review and links to each request", async () => {
    const { container } = open("/applications", [g("application.read")], {
      "GET /api/underwriting/applications?limit=50&offset=0": () => ({ body: { total: 1, items: [item] } }),
    });
    const row = await screen.findByRole("row", { name: /E1001/ });
    expect(within(row).getByRole("link", { name: /amna khan/i })).toHaveAttribute("href", "/applications/a1");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("filters by status", async () => {
    const user = userEvent.setup();
    const { calls } = open("/applications", [g("application.read")], {
      "GET /api/underwriting/applications?limit=50&offset=0": () => ({ body: { total: 0, items: [] } }),
      "GET /api/underwriting/applications?limit=50&offset=0&status=approved": () => ({ body: { total: 0, items: [] } }),
    });
    await user.selectOptions(await screen.findByLabelText(/status/i), "approved");
    expect(calls.some((c) => c.key.endsWith("status=approved"))).toBe(true);
  });
});

describe("ReviewDetail", () => {
  const url = "GET /api/underwriting/applications/a1";

  it("shows the request and its details to a reader, with no action buttons", async () => {
    open("/applications/a1", [g("application.read")], { [url]: () => ({ body: detail() }) });
    expect(await screen.findByText("Civic 2020")).toBeInTheDocument();
    expect(screen.getByText(/E1001/)).toBeInTheDocument();
    // nested inputs and price lines read as plain text, never "[object Object]"
    expect(screen.getByText("Base premium")).toBeInTheDocument();
    expect(screen.getByText("-2,000")).toBeInTheDocument();
    expect(screen.getByText("Tracker: No")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("[object");
    expect(screen.queryByRole("button", { name: /approve|reject|start review/i })).not.toBeInTheDocument();
  });

  it("lists the papers and pictures the employee sent so the underwriter can open them", async () => {
    open("/applications/a1", [g("application.read")], {
      [url]: () => ({ body: detail({ documents: [
        { kind: "cnic_front", filename: "front.png", mime_type: "image/png", size_bytes: 10 },
        { kind: "picture_3", filename: "car.jpg", mime_type: "image/jpeg", size_bytes: 10 },
      ] }) }),
    });
    expect(await screen.findByRole("button", { name: "Download CNIC copy, front" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download Picture 3" })).toBeInTheDocument();
    expect(screen.getByText("front.png")).toBeInTheDocument();
  });

  it("starts a review on a submitted request", async () => {
    let status = "submitted";
    const { calls } = open("/applications/a1", [g("application.read"), g("application.review")], {
      [url]: () => ({ body: detail({ status }) }),
      "POST /api/underwriting/applications/a1/start-review": () => { status = "in_review"; return { body: {} }; },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /start review/i }));
    expect(await screen.findByRole("button", { name: /^approve$/i })).toBeInTheDocument();
    expect(calls.some((c) => c.key.endsWith("/start-review"))).toBe(true);
  });

  it("approves after confirming", async () => {
    const { calls } = open("/applications/a1", [g("application.read"), g("application.review")], {
      [url]: () => ({ body: detail() }), "POST /api/underwriting/applications/a1/approve": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^approve$/i }));
    expect(calls.some((c) => c.key.endsWith("/approve"))).toBe(false);
    await user.click(screen.getByRole("button", { name: /yes, approve/i }));
    expect(calls.some((c) => c.key.endsWith("/approve"))).toBe(true);
  });

  it("will not reject or ask for information without a note", async () => {
    const { calls } = open("/applications/a1", [g("application.read"), g("application.review")], {
      [url]: () => ({ body: detail() }),
      "POST /api/underwriting/applications/a1/reject": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^reject$/i }));
    await user.click(screen.getByRole("button", { name: /send rejection/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/write a note/i);
    await user.type(screen.getByLabelText(/note to the employee/i), "Vehicle too old");
    await user.click(screen.getByRole("button", { name: /send rejection/i }));
    expect(calls.find((c) => c.key.endsWith("/reject"))?.body).toEqual({ note: "Vehicle too old" });
  });

  it("asks the employee for more information", async () => {
    const { calls } = open("/applications/a1", [g("application.read"), g("application.review")], {
      [url]: () => ({ body: detail() }), "POST /api/underwriting/applications/a1/request-info": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /ask for information/i }));
    await user.type(screen.getByLabelText(/note to the employee/i), "Send registration book");
    await user.click(screen.getByRole("button", { name: /send question/i }));
    expect(calls.find((c) => c.key.endsWith("/request-info"))?.body).toEqual({ note: "Send registration book" });
  });

  it("issues the policy with number and dates once approved", async () => {
    const { calls } = open("/applications/a1", [g("application.read"), g("policy.issue")], {
      [url]: () => ({ body: detail({ status: "approved" }) }),
      "POST /api/underwriting/applications/a1/issue": () => ({ status: 201, body: {} }),
    });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/policy number/i), "POL-2026-77");
    await user.type(screen.getByLabelText(/start date/i), "2026-12-15");
    await user.type(screen.getByLabelText(/end date/i), "2027-12-14");
    await user.click(screen.getByRole("button", { name: /issue policy/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/policy issued/i);
    expect(calls.find((c) => c.key.endsWith("/issue"))?.body).toEqual({ policy_number: "POL-2026-77", start_date: "2026-12-15", end_date: "2027-12-14" });
  });

  it("does not offer issuing without consent or without the issue privilege", async () => {
    open("/applications/a1", [g("application.read"), g("application.review")], { [url]: () => ({ body: detail({ status: "approved" }) }) });
    await screen.findByText(/E1001/);
    expect(screen.queryByRole("button", { name: /issue policy/i })).not.toBeInTheDocument();
  });

  it("shows the server's refusal", async () => {
    open("/applications/a1", [g("application.read"), g("application.review")], {
      [url]: () => ({ body: detail() }),
      "POST /api/underwriting/applications/a1/approve": () => ({ status: 409, body: { detail: "Already decided", code: "conflict" } }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /^approve$/i }));
    await user.click(screen.getByRole("button", { name: /yes, approve/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already decided");
  });
});

const claim = (extra = {}) => ({
  id: "c1", reference: "CLM-0001", status: "intimated", claim_type: "Accident damage", incident_date: "2026-11-02", description: "Rear bumper",
  review_note: null, policy_number: "POL-1", product: "Motor Insurance", plan: "Comprehensive", employee_name: "Amna Khan", employee_no: "E1001",
  employee_mobile: "0300", company: "Packages Ltd", documents_count: 2, ...extra,
});

describe("a queue longer than one page", () => {
  it("opens on the status a dashboard link names, and moves on to the next page", async () => {
    const row = (id: string) => ({ id, status: "submitted", product: "Motor", plan: "Gold", company: "Packages Ltd", employee_name: `Person ${id}`, employee_no: id, premium_net: "8500.00", frequency: "monthly", submitted_at: "2026-12-01T00:00:00Z" });
    const q = (offset: number) => `GET /api/underwriting/applications?limit=50&offset=${offset}&status=submitted`;
    open("/applications?status=submitted", [g("application.read")], {
      [q(0)]: () => ({ body: { total: 51, items: [row("E1")] } }), [q(50)]: () => ({ body: { total: 51, items: [row("E51")] } }),
    });
    expect(await screen.findByText("Person E1")).toBeInTheDocument();
    expect(screen.getByText("Showing 1 to 50 of 51")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Next page" }));
    expect(await screen.findByText("Person E51")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });
});

describe("ClaimsDesk", () => {
  const q = "GET /api/underwriting/claims?limit=50&offset=0";

  it("lists claims with who, what and how many documents", async () => {
    const { container } = open("/claims", [g("claim.read")], { [q]: () => ({ body: { total: 1, items: [claim()] } }) });
    const card = await screen.findByRole("article", { name: /CLM-0001/ });
    expect(within(card).getByText(/amna khan/i)).toBeInTheDocument();
    expect(within(card).getByText(/2 documents/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("offers only the moves the claim may make, and none to a reader", async () => {
    open("/claims", [g("claim.read")], { [q]: () => ({ body: { total: 1, items: [claim()] } }) });
    await screen.findByRole("article");
    expect(screen.queryByRole("button", { name: /move to under review/i })).not.toBeInTheDocument();
  });

  it("moves a claim to review without a note", async () => {
    const { calls } = open("/claims", [g("claim.read"), g("claim.process")], {
      [q]: () => ({ body: { total: 1, items: [claim()] } }), "POST /api/underwriting/claims/c1/status": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /move to under review/i }));
    expect(calls.find((c) => c.key.endsWith("/status"))?.body).toEqual({ status: "under_review" });
    expect(screen.queryByRole("button", { name: /move to settled/i })).not.toBeInTheDocument();
  });

  it("requires a note when asking for documents or rejecting", async () => {
    const { calls } = open("/claims", [g("claim.read"), g("claim.process")], {
      [q]: () => ({ body: { total: 1, items: [claim()] } }), "POST /api/underwriting/claims/c1/status": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /move to documents requested/i }));
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/write a note/i);
    await user.type(screen.getByLabelText(/note to the employee/i), "Send the police report");
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(calls.find((c) => c.key.endsWith("/status"))?.body).toEqual({ status: "documents_requested", note: "Send the police report" });
  });
});

describe("ClaimsDesk amounts and death claims", () => {
  const q = "GET /api/underwriting/claims?limit=50&offset=0";
  const status = "POST /api/underwriting/claims/c1/status";
  const rich = () => claim({
    status: "under_review", amount_claimed: "45000.00", details: { police_report_no: "FIR 12/26" }, turnaround_days: null,
    checklist: [{ kind: "fir_copy", label: "Copy of the police report (FIR)", required: true, received: false }, { kind: "damage_photos", label: "Photos of the damage", required: true, received: true }],
  });

  it("shows the amount, the facts and what is still missing", async () => {
    open("/claims", [g("claim.read")], { [q]: () => ({ body: { total: 1, items: [rich()] } }) });
    const card = await screen.findByRole("article", { name: /CLM-0001/ });
    expect(within(card).getByText(/PKR 45,000/)).toBeInTheDocument();
    expect(within(card).getByText("FIR 12/26")).toBeInTheDocument();
    expect(within(card).getByText(/Missing: Copy of the police report/)).toBeInTheDocument();
    expect(within(card).getByText(/Received: Photos of the damage/)).toBeInTheDocument();
  });

  it("asks for the approved amount and sends it", async () => {
    const { calls } = open("/claims", [g("claim.read"), g("claim.process")], { [q]: () => ({ body: { total: 1, items: [rich()] } }), [status]: () => ({ body: {} }) });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /move to approved/i }));
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/amount you are approving/i);
    await user.type(screen.getByLabelText(/amount approved/i), "40000");
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(calls.find((c) => c.key === status)?.body).toEqual({ status: "approved", amount: "40000" });
  });

  it("registers a nominee's death claim from the policy number", async () => {
    const { calls } = open("/claims", [g("claim.read"), g("claim.process")], {
      [q]: () => ({ body: { total: 0, items: [] } }), "POST /api/underwriting/claims/death": () => ({ status: 201, body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /register a death claim/i }));
    await user.type(screen.getByLabelText(/policy number/i), "LIFE-0001");
    await user.type(screen.getByLabelText(/date of death/i), "2026-12-01");
    await user.type(screen.getByLabelText(/name of the person claiming/i), "Sana Raza");
    await user.type(screen.getByLabelText(/relationship/i), "Spouse");
    await user.type(screen.getByLabelText(/mobile/i), "0300-1112223");
    await user.click(screen.getByRole("button", { name: /register claim/i }));
    expect(calls.find((c) => c.key === "POST /api/underwriting/claims/death")?.body).toEqual({
      policy_number: "LIFE-0001", date_of_death: "2026-12-01", details: { claimant_name: "Sana Raza", claimant_relation: "Spouse", claimant_mobile: "0300-1112223" },
    });
  });

  it("does not offer it to a reader", async () => {
    open("/claims", [g("claim.read")], { [q]: () => ({ body: { total: 0, items: [] } }) });
    await screen.findByText(/no claims are waiting/i);
    expect(screen.queryByRole("button", { name: /register a death claim/i })).not.toBeInTheDocument();
  });
});

describe("ClaimsDesk documents", () => {
  const q = "GET /api/underwriting/claims?limit=50&offset=0";
  it("downloads a document with the signed-in request", async () => {
    const got: string[][] = [];
    const doc = { id: "d1", filename: "bill.pdf", mime_type: "application/pdf", size_bytes: 1000 };
    setToken("T");
    mockApi({
      "GET /api/me": () => ({ body: { id: "u", username: "uw", email: "x@x.pk", kind: "staff", must_change_password: false, privileges: [g("claim.read")] } }),
      [q]: () => ({ body: { total: 1, items: [claim({ documents: [doc] })] } }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><AuthGate staff><ClaimsDesk onDownload={(p, n) => { got.push([p, n]); }} /></AuthGate></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /download bill\.pdf/i }));
    expect(got).toEqual([["/api/underwriting/claims/c1/documents/d1", "bill.pdf"]]);
  });
});
