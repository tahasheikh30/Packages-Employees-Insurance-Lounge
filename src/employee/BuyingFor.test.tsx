import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { BuyingFor } from "./BuyingFor";

const people = [{ id: "d1", full_name: "Sana Khan", relation: "spouse" }];
const show = (props: Partial<React.ComponentProps<typeof BuyingFor>> = {}) => {
  const onBuyFor = vi.fn();
  const onInsured = vi.fn();
  render(<MemoryRouter><BuyingFor buyFor="self" insured="" dependents={people} onBuyFor={onBuyFor} onInsured={onInsured} {...props} /></MemoryRouter>);
  return { onBuyFor, onInsured };
};

describe("BuyingFor", () => {
  it("offers only Myself until a family member is chosen", async () => {
    const { onBuyFor } = show();
    expect(screen.queryByLabelText("Family member")).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Buying for"), "family");
    expect(onBuyFor).toHaveBeenCalledWith("family");
  });

  it("lists the dependents the employee added and reports the choice", async () => {
    const { onInsured } = show({ buyFor: "family" });
    await userEvent.selectOptions(screen.getByLabelText("Family member"), "d1");
    expect(onInsured).toHaveBeenCalledWith("d1");
    expect(screen.getByRole("option", { name: "Sana Khan (Spouse)" })).toBeInTheDocument();
  });

  it("points to My family when nobody has been added, but not while the list is still loading", () => {
    show({ buyFor: "family", dependents: [] });
    expect(screen.getByRole("link", { name: "Add a family member" })).toHaveAttribute("href", "/family");
  });

  it("says nothing while the dependents are still loading", () => {
    show({ buyFor: "family", dependents: undefined });
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Family member")).not.toBeInTheDocument();
  });
});
