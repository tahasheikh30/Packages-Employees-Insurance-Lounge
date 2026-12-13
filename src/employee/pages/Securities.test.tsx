import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter } from "react-router-dom";
import { Securities } from "./Securities";
import { mockApi } from "../../shared/testing";

const job = (extra = {}) => ({
  id: "j1", company_name: "Packages Limited", employee_no: "E100", department: "Finance", grade: "M2", status: "active",
  full_name: "Amna Khan", work_email: "amna@packages.example", mobile: "03001234567", cnic_last4: "4321", ...extra,
});
const req = (status = "submitted") => ({
  id: "r1", status, created_at: "2026-12-01T10:00:00Z", company_name: "Packages Limited",
  documents: [{ kind: "cnic_front", filename: "f.jpg" }, { kind: "cnic_back", filename: "b.jpg" }, { kind: "cheque_leaf", filename: "c.png" }],
});
const pic = (name: string, type = "image/jpeg", size = 500) => new File([new Uint8Array(size)], name, { type });
const page = () => render(<MemoryRouter><Securities /></MemoryRouter>);

async function pickAll(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(await screen.findByLabelText("CNIC front"), pic("front.jpg"));
  await user.upload(screen.getByLabelText("CNIC back"), pic("back.jpg"));
  await user.upload(screen.getByLabelText("Cheque leaf"), pic("cheque.png", "image/png"));
}

describe("open a securities account", () => {
  it("shows the employee's details read-only and asks only for three pictures", async () => {
    mockApi({ "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: [] }) });
    const { container } = page();
    const name = await screen.findByLabelText("Full name");
    expect(name).toBeDisabled();
    expect(name).toHaveValue("Amna Khan");
    expect(screen.getByLabelText("CNIC")).toHaveValue("Ending in 4321");
    expect(screen.getByLabelText("CNIC front")).toBeInTheDocument();
    expect(screen.getByLabelText("CNIC back")).toBeInTheDocument();
    expect(screen.getByLabelText("Cheque leaf")).toBeInTheDocument();
    expect(screen.queryByLabelText(/iban/i)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("cannot be sent until all three pictures are chosen", async () => {
    mockApi({ "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: [] }) });
    const user = userEvent.setup();
    page();
    await user.upload(await screen.findByLabelText("CNIC front"), pic("front.jpg"));
    expect(screen.getByRole("button", { name: /send my request/i })).toBeDisabled();
  });

  it("sends the three pictures and then shows the request", async () => {
    let list: unknown[] = [];
    const calls = mockApi({
      "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: list }),
      "POST /api/securities-requests": () => { list = [req()]; return { status: 201, body: req() }; },
    });
    const user = userEvent.setup();
    page();
    await pickAll(user);
    await user.click(screen.getByRole("button", { name: /send my request/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/we have your request/i);
    expect(calls.find((c) => c.key === "POST /api/securities-requests")?.body).toEqual({ cnic_front: "front.jpg", cnic_back: "back.jpg", cheque_leaf: "cheque.png" });
    expect(await screen.findByText(/Received/)).toBeInTheDocument();
    expect(screen.getByText(/sent 1 Dec 2026/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/invalid date/i);
    expect(screen.queryByRole("button", { name: /send my request/i })).toBeNull();
  });

  it("refuses a PDF or an oversize picture before sending anything", async () => {
    const calls = mockApi({ "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: [] }) });
    const user = userEvent.setup({ applyAccept: false });
    page();
    const front = await screen.findByLabelText("CNIC front");
    await user.upload(front, pic("scan.pdf", "application/pdf"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/JPEG or PNG/i);
    await user.upload(front, pic("huge.jpg", "image/jpeg", 10 * 1024 * 1024 + 1));
    expect(await screen.findByRole("alert")).toHaveTextContent(/10 MB/i);
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });

  it("shows the server's reason", async () => {
    mockApi({
      "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: [] }),
      "POST /api/securities-requests": () => ({ status: 422, body: { detail: "The CNIC front, the CNIC back and the cheque leaf must be three different pictures" } }),
    });
    const user = userEvent.setup();
    page();
    await pickAll(user);
    await user.click(screen.getByRole("button", { name: /send my request/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/three different pictures/i);
  });

  it("blocks a second request while one is open, but allows another after a rejection", async () => {
    mockApi({ "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: [req("in_progress")] }) });
    const { unmount } = page();
    expect(await screen.findByText(/still being handled/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("CNIC front")).toBeNull();
    unmount();
    mockApi({ "GET /api/me/employments": () => ({ body: [job()] }), "GET /api/securities-requests": () => ({ body: [req("rejected")] }) });
    page();
    expect(await screen.findByLabelText("CNIC front")).toBeInTheDocument();
    expect(screen.getByText(/Not accepted/)).toBeInTheDocument();
  });

  it("asks which company when the employee works for more than one", async () => {
    const calls = mockApi({
      "GET /api/me/employments": () => ({ body: [job(), job({ id: "j2", company_name: "Tri-Pack", employee_no: "T9" })] }),
      "GET /api/securities-requests": () => ({ body: [] }), "POST /api/securities-requests": () => ({ status: 201, body: req() }),
    });
    const user = userEvent.setup();
    page();
    await user.selectOptions(await screen.findByLabelText("Opening through"), "j2");
    await pickAll(user);
    await user.click(screen.getByRole("button", { name: /send my request/i }));
    await screen.findByRole("status");
    expect(calls.find((c) => c.key === "POST /api/securities-requests")?.body).toMatchObject({ employment_id: "j2" });
  });
});
