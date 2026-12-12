import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useSession } from "../shared/auth/AuthGate";
import { Logos, initials } from "../shared/chrome";
import { Icon } from "../shared/Icon";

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
          <div className="emp">
            <span className="av" aria-hidden="true">{initials(name)}</span>
            <div>{name}<small>Employee ID {me.username}</small></div>
            <Link to="/settings" className="gear" aria-label="Settings" title="Settings"><Icon name="gear" size={18} /></Link>
            <button type="button" className="btn sec sm" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="page">{children}</main>
    </>
  );
}
