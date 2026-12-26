import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";

export type Company = { id: string; code: string; name: string; is_active: boolean };
const Ctx = createContext<Company | null>(null);
const Picker = createContext<ReactNode>(null);
export const useCompany = (): Company => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCompany must be used inside CompanyGate");
  return c;
};
/** The control that names the company, or nothing on a page that is not about one company. */
export const useCompanyPicker = () => useContext(Picker);

/** Every HR page works on one company at a time. The page's heading shows which, and the way to another. */
export function CompanyGate({ children }: { children: ReactNode }) {
  const { data, error } = useLoad<Company[]>("/api/hr/companies");
  const [chosen, setChosen] = useState<string>("");
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return <p role="status">Loading…</p>;
  if (data.length === 0) return <p>No companies are available to this account.</p>;
  const company = data.find((c) => c.id === chosen) ?? data[0];
  const picker = data.length === 1 ? <p className="phead-company">{company.name}</p> : (
    <div className="phead-pick">
      <label htmlFor="company">Company</label>
      <select id="company" value={company.id} onChange={(e) => setChosen(e.target.value)}>
        {data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </div>
  );
  return <Picker.Provider value={picker}><Ctx.Provider value={company} key={company.id}>{children}</Ctx.Provider></Picker.Provider>;
}
