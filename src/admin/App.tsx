import { NavLink, Route, Routes } from "react-router-dom";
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
import "../shell.css";

function Shell() {
  const { can, signOut } = useSession();
  const links = NAV.filter((n) => n.needs.some((p) => can(p)));
  return (
    <div className="shell">
      <header>
        <strong>Staff Portal</strong>
        <nav aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to}>{l.label}</NavLink>
          ))}
        </nav>
        <button className="linkish" onClick={signOut}>Sign out</button>
      </header>
      <main>
        {links.length === 0 ? (
          <>
            <h1>No access yet</h1>
            <p>This account has no access to anything. Ask an administrator to grant it.</p>
          </>
        ) : (
          <Routes>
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
      </main>
    </div>
  );
}

export function App() {
  return <AuthGate staff><Shell /></AuthGate>;
}
