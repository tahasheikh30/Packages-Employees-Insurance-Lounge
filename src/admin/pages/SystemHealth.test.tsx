import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SystemHealth } from "./SystemHealth";
import { all, openAt } from "./testkit";

describe("System health", () => {
  it("names each part's state in words and can check again", async () => {
    let state = "failing";
    openAt("/system-health", [all("error.read")], {
      "GET /api/admin/health": () => ({ body: { checked_at: "2026-12-26T10:00:00Z", checks: [{ key: "email", label: "Email", state, detail: "d" }] } }),
    }, { "/system-health": <SystemHealth /> });
    expect(await screen.findByText("Not working")).toBeInTheDocument();
    state = "ok";
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByText("Working")).toBeInTheDocument();
  });
});
