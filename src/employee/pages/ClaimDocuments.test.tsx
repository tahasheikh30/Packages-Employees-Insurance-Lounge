import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter } from "react-router-dom";
import { Claims } from "./Claims";
import { mockApi } from "../../shared/testing";

const claim = (extra = {}) => ({
  id: "c1", reference: "CLM-0001", status: "documents_requested", claim_type: "Accident damage", incident_date: "2026-11-02", description: null,
  review_note: "Send the police report", policy: { id: "p1", policy_number: "POL-1", product: "Motor Insurance", plan: "Comprehensive" },
  provider: "IGI General", documents: [{ id: "d1", filename: "bill.pdf", mime_type: "application/pdf", size_bytes: 1000 }], ...extra,
});
const base = (c: unknown) => ({ "GET /api/claims": () => ({ body: [c] }), "GET /api/policies": () => ({ body: [] }) });
const pdf = (name = "report.pdf", type = "application/pdf", size = 1000) => new File([new Uint8Array(size)], name, { type });

describe("claim documents", () => {
  it("lists the documents already attached and has no accessibility violations", async () => {
    mockApi(base(claim()));
    const { container } = render(<MemoryRouter><Claims /></MemoryRouter>);
    expect(await screen.findByText("bill.pdf")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("uploads a PDF and refreshes the list", async () => {
    let docs = claim().documents;
    const calls = mockApi({
      "GET /api/claims": () => ({ body: [claim({ documents: docs })] }), "GET /api/policies": () => ({ body: [] }),
      "POST /api/claims/c1/documents": () => { docs = [...docs, { id: "d2", filename: "report.pdf", mime_type: "application/pdf", size_bytes: 1000 }]; return { status: 201, body: {} }; },
    });
    const user = userEvent.setup();
    render(<MemoryRouter><Claims /></MemoryRouter>);
    await user.upload(await screen.findByLabelText(/add a document to CLM-0001/i), pdf());
    expect(await screen.findByText("report.pdf")).toBeInTheDocument();
    expect(calls.find((c) => c.key === "POST /api/claims/c1/documents")?.body).toEqual({ file: "report.pdf" });
  });

  it("refuses the wrong type or an oversize file before sending anything", async () => {
    const calls = mockApi(base(claim()));
    const user = userEvent.setup({ applyAccept: false });
    render(<MemoryRouter><Claims /></MemoryRouter>);
    const input = await screen.findByLabelText(/add a document to CLM-0001/i);
    await user.upload(input, pdf("notes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/pdf, jpeg or png/i);
    await user.upload(input, pdf("huge.pdf", "application/pdf", 10 * 1024 * 1024 + 1));
    expect(await screen.findByRole("alert")).toHaveTextContent(/10 MB/i);
    expect(calls.some((c) => c.key.startsWith("POST"))).toBe(false);
  });

  it("shows the server's reason, such as the ten document limit", async () => {
    mockApi({ ...base(claim()), "POST /api/claims/c1/documents": () => ({ status: 409, body: { detail: "A claim can hold at most 10 documents", code: "conflict" } }) });
    const user = userEvent.setup();
    render(<MemoryRouter><Claims /></MemoryRouter>);
    await user.upload(await screen.findByLabelText(/add a document to CLM-0001/i), pdf());
    expect(await screen.findByRole("alert")).toHaveTextContent(/at most 10/i);
  });

  it("does not offer upload on a closed claim", async () => {
    mockApi(base(claim({ status: "closed" })));
    render(<MemoryRouter><Claims /></MemoryRouter>);
    await screen.findByText("bill.pdf");
    expect(screen.queryByLabelText(/add a document/i)).not.toBeInTheDocument();
  });
});
