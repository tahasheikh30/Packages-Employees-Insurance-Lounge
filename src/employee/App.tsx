import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AuthGate } from "../shared/auth/AuthGate";
import { SsoCallback } from "../shared/auth/SsoCallback";
import { setToken } from "../shared/session";
import { Home } from "./pages/Home";
import { Footer } from "../shared/chrome";
import { useLoadCustomIcons } from "../shared/customIcons";
import { lazy, useCallback } from "react";
import type { ReactNode } from "react";
import { Shell } from "./Shell";
import { ScrollToTop } from "../shared/ScrollToTop";
import { PageLoader } from "../shared/PageLoader";

// Home is where everyone lands, so it is downloaded with the portal.
const Apply = lazy(() => import("./pages/Apply").then((m) => ({ default: m.Apply })));
const Applications = lazy(() => import("./pages/Applications").then((m) => ({ default: m.Applications })));
const Dependents = lazy(() => import("./pages/Dependents").then((m) => ({ default: m.Dependents })));
const ProductDetail = lazy(() => import("./pages/ProductDetail").then((m) => ({ default: m.ProductDetail })));
const SettingsPage = lazy(() => import("../shared/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const Claims = lazy(() => import("./pages/Claims").then((m) => ({ default: m.Claims })));
const Policies = lazy(() => import("./pages/Policies").then((m) => ({ default: m.Policies })));
const Securities = lazy(() => import("./pages/Securities").then((m) => ({ default: m.Securities })));

function Boxed({ children }: { children: ReactNode }) {
  return <><div className="in" style={{ paddingBottom: 40 }}>{children}</div><Footer /></>;
}

function Routed() {
  useLoadCustomIcons();
  return (
    <Shell>
      <ScrollToTop />
      <PageLoader>
        <Routes>
          <Route path="/catalogue" element={<Navigate to="/#catalogue" replace />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/apply/:planId" element={<Apply />} />
          <Route path="/applications" element={<Boxed><Applications /></Boxed>} />
          <Route path="/family" element={<Boxed><Dependents /></Boxed>} />
          <Route path="/policies" element={<Policies />} />
          <Route path="/claims" element={<Claims />} />
          <Route path="/securities" element={<Boxed><Securities /></Boxed>} />
          <Route path="*" element={<Home />} />
        </Routes>
      </PageLoader>
    </Shell>
  );
}

export function App({ ssoHash }: { ssoHash?: string } = {}) {
  const navigate = useNavigate();
  const home = useCallback(() => navigate("/", { replace: true }), [navigate]);
  return (
    <Routes>
      <Route
        path="/sso/callback"
        element={
          <SsoCallback
            hash={ssoHash}
            onSignedIn={(token) => {
              setToken(token);
              navigate("/", { replace: true });
            }}
          />
        }
      />
      <Route path="*" element={<AuthGate onHome={home}><Routed /></AuthGate>} />
    </Routes>
  );
}

