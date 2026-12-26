import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Errors } from "./Errors";
import { all, openAt } from "./testkit";

const fault = { id: "f1", source: "server", kind: "KeyError", message: "", location: "GET /api/me", stack: "services/auth.py:10 in profile", occurrences: 3, first_seen: "2026-12-26T09:00:00Z", last_seen: "2026-12-26T10:00:00Z" };

describe("Errors", () => {
  it("lists open faults and marks one as fixed", async () => {
    let open = [fault];
    const { calls } = openAt("/errors", [all("error.read"), all("error.manage")], {
      "GET /api/admin/errors?fixed=false": () => ({ body: open }),
      "POST /api/admin/errors/f1/resolve": () => { open = []; return { status: 204, body: null }; },
    }, { "/errors": <Errors /> });
    expect(await screen.findByText("KeyError")).toBeInTheDocument();
    expect(screen.getByText("services/auth.py:10 in profile")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mark as fixed" }));
    expect(await screen.findByText("No open errors.")).toBeInTheDocument();
    expect(calls.some((c) => c.key === "POST /api/admin/errors/f1/resolve")).toBe(true);
  });

  it("offers no button to someone who may only read", async () => {
    openAt("/errors", [all("error.read")], { "GET /api/admin/errors?fixed=false": () => ({ body: [fault] }) }, { "/errors": <Errors /> });
    expect(await screen.findByText("KeyError")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark as fixed" })).not.toBeInTheDocument();
  });
});
