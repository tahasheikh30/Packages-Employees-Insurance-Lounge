import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { MemoryRouter } from "react-router-dom";
import { AccountMenu } from "./AccountMenu";

const setup = (signOut = vi.fn()) => {
  const r = render(<MemoryRouter><AccountMenu name="amna" detail="Employee ID amna" signOut={signOut} /><p>page text</p></MemoryRouter>);
  return { ...r, signOut, user: userEvent.setup() };
};

describe("AccountMenu", () => {
  it("is closed until opened, and then offers Settings and Sign out", async () => {
    const { user, container } = setup();
    const trigger = screen.getByRole("button", { name: /account menu/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitem", { name: /settings/i })).toHaveAttribute("href", "/#settings");
    expect(screen.getByRole("menuitem", { name: /sign out/i })).toBeInTheDocument();
    expect(screen.getByRole("menu")).toHaveTextContent("Employee ID amna");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("signs out from the menu", async () => {
    const { user, signOut } = setup();
    await user.click(screen.getByRole("button", { name: /account menu/i }));
    await user.click(screen.getByRole("menuitem", { name: /sign out/i }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("closes with Escape and puts focus back on the button", async () => {
    const { user } = setup();
    const trigger = screen.getByRole("button", { name: /account menu/i });
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes when you click elsewhere", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /account menu/i }));
    await user.click(screen.getByText("page text"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("moves between items with the arrow keys", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /account menu/i }));
    expect(screen.getByRole("menuitem", { name: /settings/i })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: /sign out/i })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: /settings/i })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: /sign out/i })).toHaveFocus();
  });

  it("closes after choosing Settings", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /account menu/i }));
    await user.click(screen.getByRole("menuitem", { name: /settings/i }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
