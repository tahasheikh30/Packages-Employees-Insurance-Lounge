import { useCallback, useState } from "react";
import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { ScrollToTop } from "../shared/ScrollToTop";
import { AccountMenu } from "../shared/AccountMenu";
import { Settings } from "../shared/Settings";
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
import { linksFor, navGroups } from "./nav";
import { Icon } from "../shared/Icon";
import { Logos } from "../shared/chrome";
import { Dashboard } from "./dashboard/Dashboard";
import { Policies } from "./policies/Policies";
import { PolicyPage } from "./policies/PolicyPage";

function Shell() {
  const { me, can, signOut } = useSession();
  useLoadCustomIcons();
  const links = linksFor(can);
  const [open, setOpen] = useState(false);
  return (
    <div className="staff">
      <header className="top staffbar">
        <div className="in">
          <Logos />
          <div className="brand">Staff Portal</div>
          {links.length > 0 && (
            <button type="button" className="sbar-toggle" aria-expanded={open} aria-controls="staff-menu" onClick={() => setOpen(!open)}>
              <Icon name="menu" size={18} /> Menu
            </button>
          )}
          <div className="emp"><AccountMenu name={me.username} detail={me.email} signOut={signOut} /></div>
        </div>
      </header>
      <div className={links.length > 0 ? "staff-body" : "staff-body alone"}>
        {links.length > 0 && (
          <aside className={open ? "sbar open" : "sbar"} id="staff-menu">
            <nav aria-label="Main">
              {navGroups(links).map((g) => (
                <div className="sbar-group" key={g.group}>
                  {g.group && <h2 className="sbar-h">{g.group}</h2>}
                  {g.items.map((l) => <NavLink key={l.to} to={l.to} end={l.to === "/"} onClick={() => setOpen(false)}><Icon name={l.icon} size={17} />{l.label}</NavLink>)}
                </div>
              ))}
            </nav>
          </aside>
        )}
        <main className="staff-main">
          <ScrollToTop />
          <Routes>
            <Route path="/settings" element={<Settings me={me} />} />
            {links.length === 0 ? (
              <Route path="*" element={<><h1>No access yet</h1><p>This account has no access to anything. Ask an administrator to grant it.</p></>} />
            ) : (
              <>
                <Route path="/" element={<Dashboard />} />
                <Route path="/policies" element={<Policies />} />
                <Route path="/policies/:id" element={<PolicyPage />} />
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
                <Route path="*" element={<Navigate to="/" replace />} />
              </>
            )}
          </Routes>
          <footer className="staff-foot">© {new Date().getFullYear()} IGI. For authorised staff of IGI and Packages Group.</footer>
        </main>
      </div>
    </div>
  );
}

export function App() {
  const navigate = useNavigate();
  const home = useCallback(() => navigate("/", { replace: true }), [navigate]);
  return <AuthGate staff onHome={home}><Shell /></AuthGate>;
}
