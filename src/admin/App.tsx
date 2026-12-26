import { lazy, useCallback, useState } from "react";
import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { ScrollToTop } from "../shared/ScrollToTop";
import { AccountMenu } from "../shared/AccountMenu";
import { SettingsModal } from "../shared/settings/SettingsModal";
import { AuthGate, useSession } from "../shared/auth/AuthGate";
import { CompanyGate } from "./pages/CompanyGate";
import { useLoadCustomIcons } from "../shared/customIcons";
import { linksFor, navGroups } from "./nav";
import { Icon } from "../shared/Icon";
import { Logos } from "../shared/chrome";
import { Dashboard } from "./dashboard/Dashboard";
import { PageLoader } from "../shared/PageLoader";

// The dashboard is where everyone lands, so it is downloaded with the portal.
const Cancellations = lazy(() => import("./pages/Cancellations").then((m) => ({ default: m.Cancellations })));
const ClaimsDesk = lazy(() => import("./pages/ClaimsDesk").then((m) => ({ default: m.ClaimsDesk })));
const SecuritiesDesk = lazy(() => import("./pages/SecuritiesDesk").then((m) => ({ default: m.SecuritiesDesk })));
const ReviewDetail = lazy(() => import("./pages/ReviewDetail").then((m) => ({ default: m.ReviewDetail })));
const ReviewQueue = lazy(() => import("./pages/ReviewQueue").then((m) => ({ default: m.ReviewQueue })));
const Accounts = lazy(() => import("./pages/Accounts").then((m) => ({ default: m.Accounts })));
const Errors = lazy(() => import("./pages/Errors").then((m) => ({ default: m.Errors })));
const SystemHealth = lazy(() => import("./pages/SystemHealth").then((m) => ({ default: m.SystemHealth })));
const AuditLog = lazy(() => import("./pages/AuditLog").then((m) => ({ default: m.AuditLog })));
const Companies = lazy(() => import("./pages/Companies").then((m) => ({ default: m.Companies })));
const PrivilegeEditor = lazy(() => import("./pages/PrivilegeEditor").then((m) => ({ default: m.PrivilegeEditor })));
const Providers = lazy(() => import("./pages/Providers").then((m) => ({ default: m.Providers })));
const Deductions = lazy(() => import("./pages/Deductions").then((m) => ({ default: m.Deductions })));
const Employees = lazy(() => import("./pages/Employees").then((m) => ({ default: m.Employees })));
const Payroll = lazy(() => import("./pages/Payroll").then((m) => ({ default: m.Payroll })));
const Enrollments = lazy(() => import("./pages/Enrollments").then((m) => ({ default: m.Enrollments })));
const Reconcile = lazy(() => import("./pages/Reconcile").then((m) => ({ default: m.Reconcile })));
const Integrations = lazy(() => import("./pages/Integrations").then((m) => ({ default: m.Integrations })));
const Catalogue = lazy(() => import("./pages/Catalogue").then((m) => ({ default: m.Catalogue })));
const ProductPage = lazy(() => import("./pages/ProductPage").then((m) => ({ default: m.ProductPage })));
const PlanEditor = lazy(() => import("./pages/PlanEditor").then((m) => ({ default: m.PlanEditor })));
const CatalogueSettings = lazy(() => import("./pages/CatalogueSettings").then((m) => ({ default: m.CatalogueSettings })));
const Policies = lazy(() => import("./policies/Policies").then((m) => ({ default: m.Policies })));
const HrAccounts = lazy(() => import("./pages/HrAccounts").then((m) => ({ default: m.HrAccounts })));
const SignInCodes = lazy(() => import("./pages/SignInCodes").then((m) => ({ default: m.SignInCodes })));
const PolicyPage = lazy(() => import("./policies/PolicyPage").then((m) => ({ default: m.PolicyPage })));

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
          <PageLoader>
            <Routes>
              <Route path="/settings" element={<Navigate to="/#settings" replace />} />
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
                  <Route path="/hr-accounts" element={<HrAccounts />} />
                  <Route path="/companies" element={<Companies />} />
                  <Route path="/providers" element={<Providers />} />
                  <Route path="/sign-in-codes" element={<SignInCodes />} />
                  <Route path="/system-health" element={<SystemHealth />} />
                  <Route path="/errors" element={<Errors />} />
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
          </PageLoader>
          <footer className="staff-foot">© {new Date().getFullYear()} IGI. For authorised staff of IGI and Packages Group.</footer>
        </main>
      </div>
      <SettingsModal me={me} />
    </div>
  );
}

export function App() {
  const navigate = useNavigate();
  const home = useCallback(() => navigate("/", { replace: true }), [navigate]);
  return <AuthGate staff onHome={home}><Shell /></AuthGate>;
}
