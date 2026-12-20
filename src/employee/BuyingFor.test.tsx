import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { BuyingFor } from "./BuyingFor";

const people = [{ id: "d1", full_name: "Sana Khan", relation: "spouse", id_number_masked: "*****-*******-3" }];
const show = (props: Partial<React.ComponentProps<typeof BuyingFor>> = {}) => {
  const onBuyFor = vi.fn();
  const onInsured = vi.fn();
  const onDeclared = vi.fn();
  render(<MemoryRouter><BuyingFor buyFor="self" insured="" dependents={people} declared={false} onBuyFor={onBuyFor} onInsured={onInsured} onDeclared={onDeclared} {...props} /></MemoryRouter>);
  return { onBuyFor, onInsured, onDeclared };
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

  it("asks for the declaration once a family member is chosen and reports it", async () => {
    const { onDeclared } = show({ buyFor: "family", insured: "d1" });
    await userEvent.click(screen.getByLabelText(/Sana Khan knows about this cover and agrees/));
    expect(onDeclared).toHaveBeenCalledWith(true);
  });

  it("warns when the chosen person has no ID number on file", () => {
    show({ buyFor: "family", insured: "d1", dependents: [{ ...people[0], id_number_masked: null }] });
    expect(screen.getByRole("alert")).toHaveTextContent("no CNIC or B-form number");
    expect(screen.getByRole("link", { name: "add it under My family" })).toHaveAttribute("href", "/family");
  });

  it("tells vehicle buyers to upload the insured person's papers", () => {
    show({ buyFor: "family", insured: "d1", ownerPapers: true });
    expect(screen.getByText(/registration documents must be in the name of the person being insured/)).toBeInTheDocument();
  });
});
