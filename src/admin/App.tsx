import { useCallback, useState } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { ScrollToTop } from "../shared/ScrollToTop";
import { AccountMenu } from "../shared/AccountMenu";
import { SettingsPage } from "../shared/SettingsPage";
import { AuthGate, useSession } from "../shared/auth/AuthGate";
import { Cancellations } from "./pages/Cancellations";
import { ClaimsDesk } from "./pages/ClaimsDesk";
import { SecuritiesDesk } from "./pages/SecuritiesDesk";
import { ReviewDetail } from "./pages/ReviewDetail";
import { ReviewQueue } from "./pages/ReviewQueue";
import { Accounts } from "./pages/Accounts";
import { AuditLog } from "./pages/AuditLog";
import { Companies } from "./pages/Companies";
import { PrivilegeEditor } from "./pages/PrivilegeEditor";
import { Providers } from "./pages/Providers";
import { CompanyGate } from "./pages/CompanyGate";
import { Deductions } from "./pages/Deductions";
import { Employees } from "./pages/Employees";
import { Payroll } from "./pages/Payroll";
import { Enrollments } from "./pages/Enrollments";
import { Reconcile } from "./pages/Reconcile";
import { Integrations } from "./pages/Integrations";
import { Catalogue } from "./pages/Catalogue";
import { ProductPage } from "./pages/ProductPage";
import { PlanEditor } from "./pages/PlanEditor";
import { CatalogueSettings } from "./pages/CatalogueSettings";
import { useLoadCustomIcons } from "../shared/customIcons";
import { NAV, navGroups } from "./nav";
import { Icon } from "../shared/Icon";
import { Footer, Logos } from "../shared/chrome";

function Shell() {
  const { me, can, signOut } = useSession();
  useLoadCustomIcons();
  const links = NAV.filter((n) => n.needs.some((p) => can(p)));
  const [open, setOpen] = useState(false);
  return (
    <>
      <header className="top staffbar">
        <div className="in">
          <Logos />
          <div className="brand">Staff Portal<small>IGI and Packages Group</small></div>
          {links.length > 0 && (
            <button type="button" className="sbar-toggle" aria-expanded={open} aria-controls="staff-menu" onClick={() => setOpen(!open)}>
              <Icon name="menu" size={18} /> Menu
            </button>
          )}
          <div className="emp"><AccountMenu name={me.username} detail={me.email} signOut={signOut} /></div>
        </div>
      </header>
      <div className={links.length > 0 ? "in staffwrap" : "in"}>
        {links.length > 0 && (
          <aside className={open ? "sbar open" : "sbar"} id="staff-menu">
            <nav aria-label="Main">
              {navGroups(links).map((g) => (
                <div className="sbar-group" key={g.group}>
                  <h2 className="sbar-h">{g.group}</h2>
                  {g.items.map((l) => <NavLink key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</NavLink>)}
                </div>
              ))}
            </nav>
          </aside>
        )}
        <main className="page">
          <ScrollToTop />
          <div className="in">
            {links.length === 0 ? (
              <Routes>
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<><h1>No access yet</h1><p>This account has no access to anything. Ask an administrator to grant it.</p></>} />
              </Routes>
            ) : (
              <Routes>
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/applications" element={<ReviewQueue />} />
                <Route path="/applications/:id" element={<ReviewDetail />} />
                <Route path="/cancellations" element={<Cancellations />} />
                <Route path="/claims" element={<ClaimsDesk />} />
                <Route path="/catalogue" element={<Catalogue />} />
                <Route path="/catalogue/:id" element={<ProductPage />} />
                <Route path="/catalogue/:productId/plans/:planId" element={<PlanEditor />} />
                <Route path="/catalogue-settings" element={<CatalogueSettings />} />
                <Route path="/securities" element={<SecuritiesDesk />} />
                <Route path="/accounts" element={<Accounts />} />
                <Route path="/accounts/:id" element={<PrivilegeEditor />} />
                <Route path="/companies" element={<Companies />} />
                <Route path="/providers" element={<Providers />} />
                <Route path="/audit" element={<AuditLog />} />
                <Route path="/employees" element={<CompanyGate><Employees /></CompanyGate>} />
                <Route path="/deductions" element={<CompanyGate><Deductions /></CompanyGate>} />
                <Route path="/enrollments" element={<CompanyGate><Enrollments /></CompanyGate>} />
                <Route path="/reconcile" element={<CompanyGate><Reconcile /></CompanyGate>} />
                <Route path="/integrations" element={<Integrations />} />
                <Route path="/payroll" element={<CompanyGate><Payroll /></CompanyGate>} />
                <Route path="*" element={<h1>Welcome</h1>} />
              </Routes>
            )}
          </div>
        </main>
      </div>
      <Footer />
    </>
  );
}

export function App() {
  const navigate = useNavigate();
  const home = useCallback(() => navigate("/", { replace: true }), [navigate]);
  return <AuthGate staff onHome={home}><Shell /></AuthGate>;
}
