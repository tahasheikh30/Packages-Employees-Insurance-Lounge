import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactElement } from "react";
import { AuthGate } from "../../shared/auth/AuthGate";
import { mockApi } from "../../shared/testing";
import { setToken } from "../../shared/session";

export type Grant = { permission: string; all: boolean; targets: string[] };
export const all = (permission: string): Grant => ({ permission, all: true, targets: [] });

/** Signs in as staff holding `privileges`, serves `routes`, and renders `pages` at `path`. */
export function openAt(path: string, privileges: Grant[], routes: Parameters<typeof mockApi>[0], pages: Record<string, ReactElement>) {
  setToken("T");
  const calls = mockApi({
    "GET /api/me": () => ({ body: { id: "me", username: "admin", email: "a@x.pk", kind: "staff", must_change_password: false, privileges } }),
    ...routes,
  });
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AuthGate staff>
        <Routes>{Object.entries(pages).map(([p, el]) => <Route key={p} path={p} element={el} />)}</Routes>
      </AuthGate>
    </MemoryRouter>,
  );
  return { calls, ...view };
}
