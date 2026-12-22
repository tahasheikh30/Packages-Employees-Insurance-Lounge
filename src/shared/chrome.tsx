import type { ReactNode } from "react";
import igi from "./assets/igi-logo.png";
import packages from "./assets/packages-logo.png";
import { Link } from "react-router-dom";
import { useOptionalSession } from "./auth/AuthGate";
import { StoreButtons } from "./StoreButtons";

export function Logos({ onClick }: { onClick?: () => void }) {
  return (
    <div className="logos" onClick={onClick} role={onClick ? "link" : undefined} aria-label={onClick ? "Packages Insurance Lounge home" : undefined}>
      <img src={igi} alt="IGI" /><i /><img src={packages} alt="Packages" />
    </div>
  );
}

/** Company websites. Kept in one place so a changed address is a one-line fix. */
const COMPANY_SITES: [string, string][] = [
  ["IGI General", "https://www.igi.com.pk"],
  ["IGI Life", "https://www.igilife.com.pk"],
  ["IGI Securities", "https://www.igisecurities.com.pk"],
];
const PORTAL_LINKS: [string, string][] = [
  ["Products", "/"], ["My policies", "/policies"], ["Claims", "/claims"], ["My requests", "/applications"],
  ["My family", "/family"], ["Securities account", "/securities"], ["Settings", "/settings"],
];

export function Footer() {
  // The portal links only make sense for employees; the staff portal shows the company and contact details alone.
  const employee = useOptionalSession()?.me.kind === "employee";
  return (
    <footer className="foot-site">
      <div className="in">
        <div className="cols">
          <div className="about">
            <Logos />
            <p>Insurance Lounge is the employee benefits portal for Packages Group. Cover from IGI General and IGI Life, and investments through IGI Securities, at employee rates and paid from your salary.</p>
            {employee && <StoreButtons />}
          </div>
          {employee && (
            <nav aria-label="Footer">
              <b>Your lounge</b>
              <ul>{PORTAL_LINKS.map(([t, to]) => <li key={to}><Link to={to}>{t}</Link></li>)}</ul>
            </nav>
          )}
          <div>
            <b>IGI companies</b>
            <ul>{COMPANY_SITES.map(([t, href]) => <li key={t}><a href={href} target="_blank" rel="noopener noreferrer">{t}{" "}<span className="sr-only">(opens in a new tab)</span></a></li>)}</ul>
          </div>
          <div className="contact">
            <b>Contact us</b>
            <dl>
              <dt>Call centre</dt><dd><a href="tel:+9221111308308">+92-21-111-308-308</a></dd>
              <dt>Motor claims</dt><dd><a href="tel:+9221111567567">021-111-567-567</a></dd>
              <dt>Health approvals</dt><dd><a href="tel:+924234503333">042-345-03333</a></dd>
              <dt>Life claims</dt><dd>021-35369600 ext 624 / 638</dd>
              <dt>Email</dt><dd><a href="mailto:contact.center@igi.com.pk">contact.center@igi.com.pk</a></dd>
              <dt>Health claims</dt><dd><a href="mailto:claims@igi.com.pk">claims@igi.com.pk</a></dd>
              <dt>Life</dt><dd><a href="mailto:services.life@igi.com.pk">services.life@igi.com.pk</a></dd>
            </dl>
          </div>
          <div>
            <b>Head office and registered office</b>
            <address>
              Karachi Branch<br />7th Floor, The Forum, Suite 701-713, G-20, Block 9, Khayaban-e-Jami, Clifton, Karachi 75600, Pakistan<br />
              <a href="tel:+922135301729">+92-21-35301729</a>
            </address>
          </div>
        </div>
        <p className="legal">© {new Date().getFullYear()} IGI. All rights reserved. Insurance Lounge is for Packages Group employees. Cover is subject to underwriting approval and the terms of each policy.</p>
      </div>
    </footer>
  );
}

export function PageHeading({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="page-h">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {children && <p className="muted" style={{ marginTop: 6 }}>{children}</p>}
    </div>
  );
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

export function AuthPage({ title, staff = false, children }: { title: string; staff?: boolean; children: ReactNode }) {
  return (
    <main className="lgy">
      <div className="lgy-bg" aria-hidden="true"><i className="o1" /><i className="o2" /><i className="o3" /></div>
      <div className="lgy-c">
        <Logos />
        <h1>
          <span className="login-audience">{staff ? "IGI and Packages Group" : "Packages Employees"}</span>
          {staff ? "Staff Portal" : "Insurance Lounge"}
        </h1>
        <p className="tag">Employee protection. Employee benefits. One Stop Solution.</p>
        <div className="lgc">
          <h2 style={{ fontSize: 20, marginBottom: 14 }}>{title}</h2>
          {children}
        </div>
        <ul className="lgy-chips" aria-label="What you can cover">
          {["Motor", "Health", "Travel", "Life", "Handset", "Home"].map((x) => <li key={x}>{x}</li>)}
        </ul>
        <p className="lgy-f">Powered by IGI</p>
      </div>
    </main>
  );
}
