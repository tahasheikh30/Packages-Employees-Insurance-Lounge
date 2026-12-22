import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useCompanyPicker } from "../pages/CompanyGate";

/** The top of every staff page: where it leads back to, its name, one line about it, and what can be done from here.
    On a page about one company, the company picker stands on the right. */
export function PageHead({ title, back, intro, children }: { title: ReactNode; back?: { to: string; label: string }; intro?: ReactNode; children?: ReactNode }) {
  const picker = useCompanyPicker();
  return (
    <div className="phead">
      <div className="phead-text">
        {back && <Link className="phead-back" to={back.to}>{back.label}</Link>}
        <h1>{title}</h1>
        {intro && <p className="phead-intro">{intro}</p>}
      </div>
      {(picker || children) && <div className="phead-side">{children}{picker}</div>}
    </div>
  );
}
