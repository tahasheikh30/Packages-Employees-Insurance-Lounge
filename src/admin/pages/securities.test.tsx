import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter } from "react-router-dom";
import { AuthGate } from "../../shared/auth/AuthGate";
import { SecuritiesDesk } from "./SecuritiesDesk";
import { mockApi } from "../../shared/testing";
import { setToken } from "../../shared/session";

type Grant = { permission: string; all: boolean; targets: string[] };
const g = (permission: string): Grant => ({ permission, all: true, targets: [] });
const q = "GET /api/securities-desk/requests?limit=50&offset=0";

const req = (extra = {}) => ({
  id: "r1", status: "submitted", review_note: null, version: 1, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z",
  employee: { full_name: "Amna Khan", employee_no: "E1001", company_name: "Packages Ltd", work_email: "amna@packages.example", mobile: "0300", cnic_last4: "4321" },
  documents: [
    { kind: "cnic_front", filename: "front.jpg", mime_type: "image/jpeg", size_bytes: 100 },
    { kind: "cnic_back", filename: "back.jpg", mime_type: "image/jpeg", size_bytes: 100 },
    { kind: "cheque_leaf", filename: "cheque.png", mime_type: "image/png", size_bytes: 100 },
  ], ...extra,
});

function open(privileges: Grant[], routes: Parameters<typeof mockApi>[0], onDownload?: (p: string, n: string) => void) {
  setToken("T");
  const calls = mockApi({
    "GET /api/me": () => ({ body: { id: "u", username: "desk", email: "d@x.pk", kind: "staff", must_change_password: false, privileges } }),
    ...routes,
  });
  const view = render(<MemoryRouter><AuthGate staff><SecuritiesDesk onDownload={onDownload} /></AuthGate></MemoryRouter>);
  return { calls, ...view };
}

describe("SecuritiesDesk", () => {
  it("lists open requests with who asked and the three pictures", async () => {
    const { container } = open([g("securities.read")], { [q]: () => ({ body: { total: 1, items: [req()] } }) });
    const card = await screen.findByRole("article", { name: /Amna Khan/ });
    expect(within(card).getByText(/CNIC ending 4321/)).toBeInTheDocument();
    expect(within(card).getByText("Received")).toBeInTheDocument();
    for (const n of ["Open CNIC front", "Open CNIC back", "Open Cheque leaf"]) expect(within(card).getByRole("button", { name: n })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("opens a picture through the signed-in download", async () => {
    const got: string[][] = [];
    open([g("securities.read")], { [q]: () => ({ body: { total: 1, items: [req()] } }) }, (p, n) => { got.push([p, n]); });
    await userEvent.setup().click(await screen.findByRole("button", { name: "Open Cheque leaf" }));
    expect(got).toEqual([["/api/securities-desk/requests/r1/pictures/cheque_leaf", "cheque.png"]]);
  });

  it("offers no moves to someone who can only read", async () => {
    open([g("securities.read")], { [q]: () => ({ body: { total: 1, items: [req()] } }) });
    await screen.findByRole("article");
    expect(screen.queryByRole("button", { name: /start working/i })).not.toBeInTheDocument();
  });

  it("starts work without a note and offers only the next moves", async () => {
    const { calls } = open([g("securities.read"), g("securities.process")], {
      [q]: () => ({ body: { total: 1, items: [req()] } }), "POST /api/securities-desk/requests/r1/status": () => ({ body: {} }),
    });
    await userEvent.setup().click(await screen.findByRole("button", { name: /start working on it/i }));
    expect(calls.find((c) => c.key.endsWith("/status"))?.body).toEqual({ status: "in_progress" });
    expect(screen.queryByRole("button", { name: /mark account opened/i })).not.toBeInTheDocument();
  });

  it("offers to mark opened once in progress", async () => {
    open([g("securities.read"), g("securities.process")], { [q]: () => ({ body: { total: 1, items: [req({ status: "in_progress" })] } }) });
    expect(await screen.findByRole("button", { name: /mark account opened/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /start working/i })).not.toBeInTheDocument();
  });

  it("requires a reason to refuse, then sends it", async () => {
    const { calls } = open([g("securities.read"), g("securities.process")], {
      [q]: () => ({ body: { total: 1, items: [req()] } }), "POST /api/securities-desk/requests/r1/status": () => ({ body: {} }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /do not accept/i }));
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/write the reason/i);
    await user.type(screen.getByLabelText(/reason for the employee/i), "Cheque leaf is blurry");
    await user.click(screen.getByRole("button", { name: /confirm/i }));
    expect(calls.find((c) => c.key.endsWith("/status"))?.body).toEqual({ status: "rejected", note: "Cheque leaf is blurry" });
  });

  it("shows the server's reason when a move is refused", async () => {
    open([g("securities.read"), g("securities.process")], {
      [q]: () => ({ body: { total: 1, items: [req()] } }),
      "POST /api/securities-desk/requests/r1/status": () => ({ status: 409, body: { detail: "The request was changed by someone else; reload and try again" } }),
    });
    await userEvent.setup().click(await screen.findByRole("button", { name: /start working on it/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/changed by someone else/i);
  });

  it("can show finished requests with the note that was sent", async () => {
    open([g("securities.read")], {
      [q]: () => ({ body: { total: 0, items: [] } }),
      "GET /api/securities-desk/requests?limit=50&offset=0&status=rejected": () => ({ body: { total: 1, items: [req({ status: "rejected", review_note: "Cheque leaf is blurry" })] } }),
    });
    expect(await screen.findByText(/no requests are waiting/i)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Not accepted" }));
    expect(await screen.findByText(/Note to the employee: Cheque leaf is blurry/)).toBeInTheDocument();
    expect(screen.getByText("Not accepted", { selector: ".status" })).toBeInTheDocument();
  });
});
