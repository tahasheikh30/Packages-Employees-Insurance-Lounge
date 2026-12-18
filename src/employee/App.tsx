import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AuthGate } from "../shared/auth/AuthGate";
import { SsoCallback } from "../shared/auth/SsoCallback";
import { setToken } from "../shared/session";
import { Apply } from "./pages/Apply";
import { Applications } from "./pages/Applications";
import { Dependents } from "./pages/Dependents";
import { Home } from "./pages/Home";
import { ProductDetail } from "./pages/ProductDetail";
import { Footer } from "../shared/chrome";
import { useLoadCustomIcons } from "../shared/customIcons";
import { SettingsPage } from "../shared/SettingsPage";
import { useCallback } from "react";
import type { ReactNode } from "react";
import { Claims } from "./pages/Claims";
import { Policies } from "./pages/Policies";
import { Securities } from "./pages/Securities";
import { Shell } from "./Shell";
import { ScrollToTop } from "../shared/ScrollToTop";

function Boxed({ children }: { children: ReactNode }) {
  return <><div className="in" style={{ paddingBottom: 40 }}>{children}</div><Footer /></>;
}

function Routed() {
  useLoadCustomIcons();
  return (
    <Shell>
      <ScrollToTop />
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

