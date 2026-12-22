import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import { TableFrame } from "../ui/TableFrame";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";

type User = { id: string; username: string; email: string; kind: string; is_active: boolean; must_change_password: boolean };
type Catalogue = { presets: { preset: string; needs: "companies" | "providers" | null }[] };
type Named = { id: string; name: string };

const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

function Create({ onDone }: { onDone: (message: string) => void }) {
  const { can } = useSession();
  const catalogue = useLoad<Catalogue>(can("privilege.read") ? "/api/admin/permissions" : null);
  const [preset, setPreset] = useState("");
  const needs = catalogue.data?.presets.find((p) => p.preset === preset)?.needs ?? null;
  const companies = useLoad<Named[]>(needs === "companies" && can("company.read") ? "/api/admin/companies" : null);
  const providers = useLoad<Named[]>(needs === "providers" && can("provider.read") ? "/api/admin/providers" : null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const body: Record<string, unknown> = { username: username.trim(), email: email.trim() };
    if (!preset) body.privileges = [];
    else {
      body.preset = preset;
      if (needs === "companies") body.company_ids = ids;
      if (needs === "providers") body.provider_ids = ids;
    }
    try {
      await api("/api/admin/users", { method: "POST", body });
      setUsername(""); setEmail(""); setPreset(""); setIds([]);
      onDone("Account created. A welcome email with a temporary password has been sent.");
    } catch (err) { setError(say(err)); }
  }
  const pool = needs === "companies" ? companies.data : providers.data;

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h2>New staff account</h2>
      <ErrorBox>{error}</ErrorBox>
      <Field label="Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
      <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <div className="field">
        <label htmlFor="tpl">Starting template</label>
        <select id="tpl" value={preset} onChange={(e) => { setPreset(e.target.value); setIds([]); }}>
          <option value="">Nothing (set privileges afterwards)</option>
          {catalogue.data?.presets.map((p) => <option key={p.preset} value={p.preset}>{words(p.preset)}</option>)}
        </select>
        <span className="hint">A template is only a starting point. You can change every privilege afterwards.</span>
      </div>
      {needs && (
        <fieldset>
          <legend>{needs === "companies" ? "Companies" : "Providers"}</legend>
          {pool?.map((c) => (
            <label key={c.id} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
              <input type="checkbox" checked={ids.includes(c.id)} onChange={() => setIds(ids.includes(c.id) ? ids.filter((i) => i !== c.id) : [...ids, c.id])} />
              {c.name}
            </label>
          ))}
        </fieldset>
      )}
      <button className="btn pri">Create account</button>
    </form>
  );
}

export function Accounts() {
  const { can } = useSession();
  const { data, error, reload } = useLoad<User[]>("/api/admin/users?limit=50&offset=0");
  const [pending, setPending] = useState<{ id: string; what: "toggle" | "reset" } | null>(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const manage = can("user.manage");

  async function run(job: () => Promise<unknown>, message: string) {
    setPending(null); setProblem(""); setNote("");
    try { await job(); setNote(message); reload(); } catch (e) { setProblem(say(e)); }
  }

  return (
    <>
      <PageHead title="Staff accounts" />
      <ErrorBox>{error || problem}</ErrorBox>
      <Notice>{note}</Notice>
      <TableFrame>
        <thead><tr><th>Username</th><th>Email</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {data?.map((u) => (
            <tr key={u.id}>
              <td>{u.username}</td><td>{u.email}</td><td><Status value={u.is_active ? "active" : "off"} label={u.is_active ? "Active" : "Inactive"} /></td>
              <td>
                {pending?.id === u.id ? (
                  <span className="row">
                    {pending.what === "reset" ? (
                      <button className="btn pri" onClick={() => void run(() => api(`/api/admin/users/${u.id}/reset-password`, { method: "POST" }), `A new password was emailed to ${u.username}.`)}>Yes, reset</button>
                    ) : (
                      <button className="btn pri" onClick={() => void run(() => api(`/api/admin/users/${u.id}`, { method: "PATCH", body: { is_active: !u.is_active } }), `${u.username} is now ${u.is_active ? "inactive" : "active"}.`)}>
                        {u.is_active ? "Yes, deactivate" : "Yes, activate"}
                      </button>
                    )}
                    <button className="linkish" onClick={() => setPending(null)}>Cancel</button>
                  </span>
                ) : (
                  <span className="row" style={{ justifyContent: "flex-start" }}>
                    {can("privilege.read") && u.kind === "staff" && <Link to={`/accounts/${u.id}`}>Privileges</Link>}
                    {manage && <button className="linkish" aria-label={`${u.is_active ? "Deactivate" : "Activate"} ${u.username}`} onClick={() => setPending({ id: u.id, what: "toggle" })}>{u.is_active ? "Deactivate" : "Activate"}</button>}
                    {manage && <button className="linkish" aria-label={`Reset password for ${u.username}`} onClick={() => setPending({ id: u.id, what: "reset" })}>Reset password</button>}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
      {manage && <Create onDone={(m) => { setNote(m); reload(); }} />}
    </>
  );
}
