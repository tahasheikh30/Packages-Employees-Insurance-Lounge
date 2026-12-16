import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { MemoryRouter } from "react-router-dom";
import { Securities, SECURITIES_PORTAL_URL } from "./Securities";

const page = () => render(<MemoryRouter><Securities /></MemoryRouter>);

describe("IGI Securities page", () => {
  it("sends people to the registered account opening portal in a new tab, from the top and the bottom of the page", () => {
    page();
    const links = screen.getAllByRole("link", { name: /open an account/i });
    expect(links).toHaveLength(2);
    for (const a of links) {
      expect(a).toHaveAttribute("href", "https://aof.i-trade-pk.com/register");
      expect(a).toHaveAttribute("target", "_blank");
      expect(a.getAttribute("rel")).toContain("noopener");
    }
    expect(SECURITIES_PORTAL_URL).toBe("https://aof.i-trade-pk.com/register");
  });

  it("is a full page: what to have ready, the steps, good to know, questions and a risk note", () => {
    page();
    expect(screen.getByRole("heading", { level: 1, name: /open a securities account/i })).toBeInTheDocument();
    const ready = screen.getByRole("heading", { name: /have these ready/i }).closest("section")!;
    expect(within(ready).getAllByRole("listitem").length).toBeGreaterThanOrEqual(3);
    const how = screen.getByRole("heading", { name: /how it works/i }).closest("section")!;
    expect(within(how).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByRole("region", { name: /good to know/i })).toBeInTheDocument();
    expect(screen.getByText(/subject to market risk/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+92-21-111-308-308" })).toHaveAttribute("href", "tel:+9221111308308");
  });

  it("no longer asks for documents here", () => {
    page();
    expect(screen.queryByLabelText(/cnic front/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /send my request/i })).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const { container } = page();
    expect(await axe(container)).toHaveNoViolations();
  });
});
