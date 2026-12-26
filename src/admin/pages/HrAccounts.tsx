import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";
import { TableFrame } from "../ui/TableFrame";
import { PayrollSchedule } from "./PayrollSchedule";

type Account = { id: string; username: string; email: string; is_active: boolean };
type Company = { id: string; name: string; is_active: boolean; last_sent: string | null; accounts: Account[] };

const month = (period: string) => new Date(`${period}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
/** People sign in with their email; the username is only the same address made safe for the username rules. */
const usernameFor = (email: string) => email.toLowerCase().replace(/[^a-z0-9._@-]/g, "_").slice(0, 80);

function AddAccount({ companies, onAdded }: { companies: Company[]; onAdded: (message: string) => void }) {
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(""); setBusy(true);
    const address = email.trim();
    try {
      await api("/api/admin/users", { method: "POST", body: { username: usernameFor(address), email: address, preset: "company_hr", company_ids: [company] } });
      setEmail(""); setCompany("");
      onAdded(`Account added. A temporary password was emailed to ${address}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form-grid" aria-label="New HR account" onSubmit={submit}>
      <h2>New HR account</h2>
      <ErrorBox>{error}</ErrorBox>
      <div className="field">
        <label htmlFor="hr-company">Company</label>
        <select id="hr-company" value={company} onChange={(e) => setCompany(e.target.value)} required>
          <option value="">Choose a company</option>
          {companies.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <Field label="HR email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
        hint="They sign in with this address, and the company's payroll file is sent to it." />
      <button className="btn pri" disabled={busy}>Add account</button>
    </form>
  );
}

export function HrAccounts() {
  const { can } = useSession();
  const { data, error, reload } = useLoad<Company[]>("/api/admin/hr-accounts");
  const [note, setNote] = useState("");
  const missing = (data ?? []).filter((c) => c.is_active && !c.accounts.some((a) => a.is_active)).map((c) => c.name);

  return (
    <>
      <PageHead title="HR accounts" intro="Each company's HR signs in with their email and receives that company's payroll file." />
      <ErrorBox>{error}</ErrorBox>
      <Notice>{note}</Notice>
      {!data && !error && <p role="status" className="hint">Loading…</p>}
      {data && (
        <>
          {missing.length > 0 && <p className="hint">No HR account yet, so no file will be sent: {missing.join(", ")}.</p>}
          <TableFrame label="Companies and their HR accounts">
            <thead><tr><th>Company</th><th>HR accounts</th><th>Last file emailed</th></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td>{c.name} {!c.is_active && <Status value="off" label="Switched off" />}</td>
                  <td>
                    {c.accounts.length === 0 ? "None" : c.accounts.map((a) => (
                      <div key={a.id}>{a.email} {!a.is_active && <Status value="off" label="Inactive" />}</div>
                    ))}
                  </td>
                  <td>{c.last_sent ? month(c.last_sent) : "Never"}</td>
                </tr>
              ))}
            </tbody>
          </TableFrame>
          {can("user.manage") && <AddAccount companies={data} onAdded={(m) => { setNote(m); reload(); }} />}
          {can("integration.read") && <PayrollSchedule editable={can("integration.manage")} />}
        </>
      )}
    </>
  );
}
