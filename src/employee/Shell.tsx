import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useSession } from "../shared/auth/AuthGate";
import { Logos } from "../shared/chrome";
import { AccountMenu } from "../shared/AccountMenu";
import { SettingsModal } from "../shared/settings/SettingsModal";
import { Icon } from "../shared/Icon";
import { useLoad } from "../shared/useLoad";

type Job = { employee_no: string; status: string };

const NAV = [
  ["/", "home", "Products", true],
  ["/policies", "wallet", "My policies", false],
  ["/claims", "clip", "Claims", false],
  ["/applications", "file", "My requests", false],
  ["/family", "users", "My family", false],
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { me, signOut } = useSession();
  const go = useNavigate();
  const name = me.username;
  const jobs = useLoad<Job[]>("/api/me/employments");
  const numbers = [...new Set((jobs.data ?? []).filter((j) => j.status === "active").map((j) => j.employee_no))];
  const detail = numbers.length ? `Employee number ${numbers.join(", ")}` : "Employee";   // the sign-in name is not an employee number
  return (
    <>
      <header className="top">
        <div className="in">
          <Logos onClick={() => go("/")} />
          <div className="brand">Insurance Lounge<small>Employee protection. Employee benefits.</small></div>
          <nav id="nav" aria-label="Main">
            {NAV.map(([to, icon, label, end]) => (
              <NavLink key={to} to={to} end={end}><Icon name={icon} size={17} />{label}</NavLink>
            ))}
          </nav>
          <div className="emp"><AccountMenu name={name} detail={detail} signOut={signOut} /></div>
        </div>
      </header>
      <main className="page">{children}</main>
      <SettingsModal me={me} />
    </>
  );
}
