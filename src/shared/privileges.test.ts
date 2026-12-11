import { describe, expect, it } from "vitest";
import { can } from "./privileges";
import type { Privilege } from "./privileges";

const p = (permission: string, all: boolean, targets: string[] = []): Privilege => ({ permission, all, targets });

describe("can", () => {
  it("is false without the permission", () => expect(can([], "claim.review")).toBe(false));
  it("is true for any scope when no target is asked about", () => expect(can([p("claim.review", false, ["A"])], "claim.review")).toBe(true));
  it("honours a specific target", () => {
    const grants = [p("deduction.approve", false, ["A"])];
    expect(can(grants, "deduction.approve", "A")).toBe(true);
    expect(can(grants, "deduction.approve", "B")).toBe(false);
  });
  it("treats an all-targets grant as covering every target", () => expect(can([p("payroll.export", true)], "payroll.export", "Z")).toBe(true));
});
