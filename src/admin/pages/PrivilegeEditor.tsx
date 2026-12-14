import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";

type Perm = { permission: string; label: string; scope: "company" | "provider" | "none" | "self"; implies: string[] };
type Held = { permission: string; everything: boolean; ids: string[] };
type Named = { id: string; name: string };
type Choice = { mode: "none" | "all" | "some"; ids: string[] };

function Editor({ userId, perms, held, companies, providers }: { userId: string; perms: Perm[]; held: Held[]; companies: Named[]; providers: Named[] }) {
  const { can } = useSession();
  const editable = can("privilege.manage");
  const [choice, setChoice] = useState<Record<string, Choice>>(() =>
    Object.fromEntries(held.map((h) => [h.permission, { mode: h.everything ? "all" : "some", ids: h.ids } as Choice])));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const get = (p: string): Choice => choice[p] ?? { mode: "none", ids: [] };
  const set = (p: string, c: Choice) => { setChoice({ ...choice, [p]: c }); setSaved(""); };

  async function save() {
    setError(""); setSaved("");
    const privileges = [];
    for (const p of [...perms].sort((a, b) => a.permission.localeCompare(b.permission))) {
      const c = get(p.permission);
      if (c.mode === "none") continue;
      if (c.mode === "some" && c.ids.length === 0) return setError(`Choose at least one ${p.scope} for ${p.label}, or set it to Not granted.`);
      privileges.push({ permission: p.permission, everything: c.mode === "all", ids: c.mode === "all" ? [] : c.ids });
    }
    try {
      await api(`/api/admin/users/${userId}/privileges`, { method: "PUT", body: { privileges } });
      setSaved("Privileges saved.");
    } catch (e) { setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again."); }
  }

  return (
    <>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{saved}</Notice>
      {perms.map((p) => {
        const c = get(p.permission);
        const pool = p.scope === "company" ? companies : providers;
        const id = `sc-${p.permission}`;
        return (
          <fieldset key={p.permission} className="card prov" style={{ marginBottom: 12 }}>
            <legend>{p.label}</legend>
            {p.implies.length > 0 && <p className="hint">Includes {p.implies.join(", ")}</p>}
            <div className="field">
              <label htmlFor={id}>Scope</label>
              <select id={id} disabled={!editable} value={c.mode} onChange={(e) => set(p.permission, { mode: e.target.value as Choice["mode"], ids: c.ids })}>
                <option value="none">Not granted</option>
                <option value="all">{p.scope === "none" ? "Granted" : `All ${p.scope === "company" ? "companies" : "providers"}`}</option>
                {(p.scope === "company" || p.scope === "provider") && <option value="some">Only selected</option>}
              </select>
            </div>
            {c.mode === "some" && pool.map((n) => (
              <label key={n.id} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
                <input type="checkbox" disabled={!editable} checked={c.ids.includes(n.id)}
                  onChange={() => set(p.permission, { mode: "some", ids: c.ids.includes(n.id) ? c.ids.filter((i) => i !== n.id) : [...c.ids, n.id] })} />
                {n.name}
              </label>
            ))}
          </fieldset>
        );
      })}
      {editable && <button className="btn" onClick={() => void save()}>Save privileges</button>}
    </>
  );
}

export function PrivilegeEditor() {
  const { id } = useParams();
  const { can } = useSession();
  const catalogue = useLoad<{ permissions: Perm[] }>("/api/admin/permissions");
  const held = useLoad<{ privileges: Held[] }>(`/api/admin/users/${id}/privileges`);
  const companies = useLoad<Named[]>(can("company.read") ? "/api/admin/companies" : null);
  const providers = useLoad<Named[]>(can("provider.read") ? "/api/admin/providers" : null);
  const ready = catalogue.data && held.data;

  return (
    <>
      <p><Link to="/accounts">Back to accounts</Link></p>
      <h1>Privileges</h1>
      <p className="hint">Each privilege has its own scope. Write access includes read access for the same scope. You can only hand out what you hold yourself.</p>
      <ErrorBox>{catalogue.error || held.error}</ErrorBox>
      {ready && <Editor userId={id!} perms={catalogue.data!.permissions} held={held.data!.privileges} companies={companies.data ?? []} providers={providers.data ?? []} />}
    </>
  );
}
