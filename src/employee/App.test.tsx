import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { App } from "./App";
import { mockApi } from "../shared/testing";
import { getToken, setToken } from "../shared/session";

const me = { id: "u", username: "E1001", email: "e@x.pk", kind: "employee", must_change_password: false, privileges: [] };

describe("employee portal", () => {
  it("signed-in employees land on their home", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }) });
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: /insurance lounge/i })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /main/i })).toBeInTheDocument();
  });

  it("shows the employee number in the account menu, not the sign-in name", async () => {
    setToken("T");
    mockApi({
      "GET /api/me": () => ({ body: { ...me, username: "taha" } }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }),
      "GET /api/me/employments": () => ({ body: [{ employee_no: "E1001", status: "active" }, { employee_no: "E2001", status: "left" }] }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /taha/i }));
    expect(await screen.findByRole("menu")).toHaveTextContent("Employee number E1001");
    expect(screen.getByRole("menu")).not.toHaveTextContent("E2001");        // only a job they still hold
  });

  const prod = (id: string, name: string, provider: string, category: string, extra = {}) => ({ id, code: id, name, category, category_label: category[0].toUpperCase() + category.slice(1), category_chip: category[0].toUpperCase() + category.slice(1), category_order: 10, icon: null, description: null, provider, discount_percent: "0.00", plans: [], ...extra });
  const catalogue = [prod("p1", "Motor Comprehensive (Car)", "igi-general", "vehicle"), prod("p2", "Term Life", "igi-life", "life"), prod("p3", "Family Health (Takaful)", "igi-life", "health")];

  it("keeps IGI General, IGI Life and IGI Securities products apart, and hides Securities when filtering to one cover type", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: catalogue }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }) });
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    const general = await screen.findByRole("group", { name: "IGI General" });
    const life = screen.getByRole("group", { name: "IGI Life" });
    const securities = screen.getByRole("group", { name: "IGI Securities" });
    expect(within(general).getByRole("button", { name: "Motor Comprehensive (Car)" })).toBeInTheDocument();
    expect(within(general).queryByRole("button", { name: "Term Life" })).not.toBeInTheDocument();
    expect(within(life).getAllByRole("button")).toHaveLength(2);
    expect(within(securities).getByRole("button", { name: "IGI Securities" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Health" }));
    expect(screen.queryByRole("group", { name: "IGI Securities" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "IGI General" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All products" }));
    expect(screen.getByRole("group", { name: "IGI Securities" })).toBeInTheDocument();
  });

  it("shows a product staff added in the Catalogue by its own category, chip and description, not its name", async () => {
    setToken("T");
    const added = prod("p9", "Pet Shield", "igi-general", "pets", { icon: "paw", description: "Vet bills and boarding for your pet.", category_label: "Pet care", category_chip: "Pets and more", category_order: 80 });
    mockApi({
      "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [...catalogue, added] }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }),
      "GET /api/catalogue/icons": () => ({ body: { paw: "M4 4 L20 20" } }),
    });
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    const card = await screen.findByRole("button", { name: "Pet Shield" });
    expect(within(card).getByText("Vet bills and boarding for your pet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pets and more" }));
    expect(screen.getByRole("button", { name: "Pet Shield" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Motor Comprehensive (Car)" })).not.toBeInTheDocument();
    expect(await screen.findByText("Pet care")).toBeInTheDocument();      // listed among the cover areas
  });

  it("shows one company at a time when it is chosen", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: catalogue }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }) });
    const user = userEvent.setup();
    render(<MemoryRouter><App /></MemoryRouter>);
    await screen.findByRole("group", { name: "IGI General" });
    const picker = screen.getByRole("group", { name: "Filter by company" });
    await user.click(within(picker).getByRole("button", { name: "IGI Life" }));
    const types = screen.getByRole("group", { name: "Filter products" });
    expect(within(types).getAllByRole("button").map((b) => b.textContent)).toEqual(["All products", "Health", "Life"]);
    await user.click(within(picker).getByRole("button", { name: "IGI General" }));
    expect(within(screen.getByRole("group", { name: "Filter products" })).queryByRole("button", { name: "Health" })).not.toBeInTheDocument();
    await user.click(within(picker).getByRole("button", { name: "IGI Life" }));
    expect(screen.getByRole("group", { name: "IGI Life" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "IGI General" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "IGI Securities" })).not.toBeInTheDocument();
    await user.click(within(picker).getByRole("button", { name: "IGI Securities" }));
    expect(screen.getByRole("group", { name: "IGI Securities" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter products" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "IGI Life" })).not.toBeInTheDocument();
  });

  it("has a footer with portal links, company sites, contact details and the app buttons", async () => {
    setToken("T");
    mockApi({ "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }) });
    render(<MemoryRouter><App /></MemoryRouter>);
    const foot = await screen.findByRole("contentinfo");
    const links = within(foot).getAllByRole("link").map((a) => a.getAttribute("href"));
    for (const href of ["/policies", "/claims", "/applications", "/family", "/securities", "/#settings", "tel:+9221111308308", "mailto:contact.center@igi.com.pk"]) expect(links).toContain(href);
    for (const name of [/^igi general \(opens/i, /^igi life \(opens/i, /^igi securities \(opens/i]) {
      const a = within(foot).getByRole("link", { name });
      expect(a).toHaveAttribute("target", "_blank");
      expect(a).toHaveAttribute("rel", expect.stringContaining("noopener"));
    }
    expect(within(foot).getByRole("link", { name: /google play/i })).toBeInTheDocument();
    expect(within(foot).getByText(/head office and registered office/i)).toBeInTheDocument();
  });

  it("opens on the home page for the next account after someone signs out from another page", async () => {
    setToken("T");
    mockApi({
      "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }),
      "POST /api/auth/logout": () => ({ status: 204 }), "GET /api/auth/methods": () => ({ body: { sso: false, password: true } }),
      "POST /api/auth/login": () => ({ body: { challenge_id: "c1", message: "Code sent" } }),
      "POST /api/auth/otp/verify": () => ({ body: { access_token: "T2", token_type: "bearer", must_change_password: false } }),
    });
    const user = userEvent.setup();
    const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
    render(<MemoryRouter initialEntries={["/policies"]}><Where /><App /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: /account menu/i }));
    await user.click(screen.getByRole("menuitem", { name: /sign out/i }));
    await user.type(await screen.findByLabelText(/employee number or email/i), "E2002");
    await user.type(screen.getByLabelText(/^password$/i), "Correct-horse-9");
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), "123456");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("heading", { name: /insurance lounge/i })).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/$/);
  });

  it("finishes an SAP sign-in on /sso/callback without needing a token first", async () => {
    mockApi({
      "POST /api/auth/sso/exchange": () => ({ body: { access_token: "SSO", token_type: "bearer", must_change_password: false } }),
      "GET /api/me": () => ({ body: me }), "GET /api/catalogue/products": () => ({ body: [] }), "GET /api/policies": () => ({ body: [] }), "GET /api/me/employments": () => ({ body: [] }),
    });
    render(<MemoryRouter initialEntries={["/sso/callback"]}><App ssoHash="#code=xyz" /></MemoryRouter>);
    expect(await screen.findByText(/welcome back/i)).toBeInTheDocument();
    expect(getToken()).toBe("SSO");
  });
});
