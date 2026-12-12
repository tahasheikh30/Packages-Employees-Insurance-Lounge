import { Link, NavLink, Route, Routes } from "react-router-dom";
import { Icon } from "../shared/Icon";
import { SettingsPage } from "../shared/SettingsPage";
import { AuthGate, useSession } from "../shared/auth/AuthGate";
import { ClaimsDesk } from "./pages/ClaimsDesk";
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
import { NAV } from "./nav";
import { Footer, Logos, initials } from "../shared/chrome";

function Shell() {
  const { me, can, signOut } = useSession();
  const links = NAV.filter((n) => n.needs.some((p) => can(p)));
  return (
    <>
      <header className="top">
        <div className="in">
          <Logos />
          <div className="brand">Staff Portal<small>IGI and Packages Group</small></div>
          <nav id="nav" aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to}>{l.label}</NavLink>
            ))}
          </nav>
          <div className="emp">
            <span className="av" aria-hidden="true">{initials(me.username)}</span>
            <div>{me.username}<small>{me.email}</small></div>
            <Link to="/settings" className="gear" aria-label="Settings" title="Settings"><Icon name="gear" size={18} /></Link>
            <button type="button" className="btn sec sm" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="page">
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
              <Route path="/claims" element={<ClaimsDesk />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/accounts/:id" element={<PrivilegeEditor />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/providers" element={<Providers />} />
              <Route path="/audit" element={<AuditLog />} />
              <Route path="/employees" element={<CompanyGate><Employees /></CompanyGate>} />
              <Route path="/deductions" element={<CompanyGate><Deductions /></CompanyGate>} />
              <Route path="/payroll" element={<CompanyGate><Payroll /></CompanyGate>} />
              <Route path="*" element={<h1>Welcome</h1>} />
            </Routes>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

export function App() {
  return <AuthGate staff><Shell /></AuthGate>;
}
