import { Route, Routes, useNavigate } from "react-router-dom";
import { AuthGate } from "../shared/auth/AuthGate";
import { SsoCallback } from "../shared/auth/SsoCallback";
import { setToken } from "../shared/session";
import { Apply } from "./pages/Apply";
import { Applications } from "./pages/Applications";
import { Dependents } from "./pages/Dependents";
import { Catalogue } from "./pages/Catalogue";
import { Claims } from "./pages/Claims";
import { Policies } from "./pages/Policies";
import { Shell } from "./Shell";

function Home() {
  return (
    <>
      <h1>Your insurance</h1>
      <p className="hint">Your policies, claims and cover options will appear here.</p>
    </>
  );
}

function Routed() {
  return (
    <Shell>
      <Routes>
        <Route path="/catalogue" element={<Catalogue />} />
        <Route path="/apply/:planId" element={<Apply />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/family" element={<Dependents />} />
        <Route path="/policies" element={<Policies />} />
        <Route path="/claims" element={<Claims />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Shell>
  );
}

export function App({ ssoHash }: { ssoHash?: string } = {}) {
  const navigate = useNavigate();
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
      <Route path="*" element={<AuthGate><Routed /></AuthGate>} />
    </Routes>
  );
}

