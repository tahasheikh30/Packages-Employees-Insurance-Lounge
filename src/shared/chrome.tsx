import type { ReactNode } from "react";
import igi from "./assets/igi-logo.png";
import packages from "./assets/packages-logo.png";

export function Logos({ onClick }: { onClick?: () => void }) {
  return (
    <div className="logos" onClick={onClick} role={onClick ? "link" : undefined} aria-label={onClick ? "Packages Insurance Lounge home" : undefined}>
      <img src={igi} alt="IGI" /><i /><img src={packages} alt="Packages" />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="foot-site">
      <div className="in">
        <div className="cols">
          <div><b>Head Office and Registered Office</b>Karachi Branch<br />7th Floor, The Forum, Suite 701-713, G-20, Block 9,<br />Khayaban-e-Jami, Clifton, Karachi 75600, Pakistan<br />+92-21-35301729</div>
          <div><b>Call Centre and Customer Service</b><a href="tel:+9221111308308">+92-21-111-308-308</a><br />Motor claims 021-111-567-567<br />Health approvals 042-345-03333</div>
          <div><b>Email</b><a href="mailto:contact.center@igi.com.pk">contact.center@igi.com.pk</a><br />Life claims: 021-35369600 ext 624 / 638</div>
        </div>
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
        <p className="lgy-f">Powered by IGI</p>
      </div>
    </main>
  );
}
