import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";

type Provider = { id: string; name: string; underwriting_email: string; claims_email: string };

function Row({ p }: { p: Provider }) {
  const { can } = useSession();
  const [uw, setUw] = useState(p.underwriting_email);
  const [cl, setCl] = useState(p.claims_email);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const manage = can("provider.manage", p.id);

  async function save() {
    setError(""); setMsg("");
    try {
      await api(`/api/admin/providers/${p.id}`, { method: "PATCH", body: { underwriting_email: uw.trim(), claims_email: cl.trim() } });
      setMsg("Saved.");
    } catch (e) { setError(e instanceof ApiError ? e.message : "Something went wrong."); }
  }
  return (
    <fieldset className="card prov">
      <legend>{p.name}</legend>
      <ErrorBox>{error}</ErrorBox>
      <div className="field"><label htmlFor={`u-${p.id}`}>Underwriting email</label>
        <input id={`u-${p.id}`} type="email" disabled={!manage} value={uw} onChange={(e) => setUw(e.target.value)} />
        <span className="hint">New purchase and renewal requests are sent here.</span></div>
      <div className="field"><label htmlFor={`c-${p.id}`}>Claims email</label>
        <input id={`c-${p.id}`} type="email" disabled={!manage} value={cl} onChange={(e) => setCl(e.target.value)} />
        <span className="hint">New claims are sent here.</span></div>
      {manage && <button className="btn pri" onClick={() => void save()}>Save</button>}
      {msg && <p role="status" className="hint">{msg}</p>}
    </fieldset>
  );
}

type Shared = { default_underwriting_email: string; default_claims_email: string; securities_email: string; errors_email: string };
const SHARED: { key: keyof Shared; label: string; hint: string }[] = [
  { key: "default_underwriting_email", label: "Default underwriting email", hint: "New purchase and renewal requests go here when the provider has no address of its own." },
  { key: "default_claims_email", label: "Default claims email", hint: "New claims go here when the provider has no address of its own." },
  { key: "securities_email", label: "IGI Securities contact", hint: "Told when an employee asks to open a securities account." },
  { key: "errors_email", label: "Error alerts", hint: "Told once when a new kind of error appears in the website or the server." },
];

function SharedMailboxes() {
  const { can } = useSession();
  const { data, error, reload } = useLoad<Shared>("/api/admin/mailboxes");
  const [edits, setEdits] = useState<Partial<Shared>>({});
  const [msg, setMsg] = useState("");
  const [problem, setProblem] = useState("");
  const manage = can("integration.manage");
  const value = (k: keyof Shared) => edits[k] ?? data?.[k] ?? "";

  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem(""); setMsg("");
    const body: Partial<Shared> = {};
    for (const [k, v] of Object.entries(edits)) body[k as keyof Shared] = (v as string).trim();
    try {
      await api("/api/admin/mailboxes", { method: "PATCH", body });
      setEdits({}); reload(); setMsg("Saved.");
    } catch (err) { setProblem(err instanceof ApiError ? err.message : "Something went wrong."); }
  }
  return (
    <form className="card" onSubmit={(e) => void save(e)} aria-label="Shared mailboxes">
      <h2>Shared mailboxes</h2>
      <p className="hint">Leave an address empty to switch that alert off. These are saved here, so nothing needs changing on the server.</p>
      <ErrorBox>{problem || error}</ErrorBox>
      {data && SHARED.map((f) => (
        <div className="field" key={f.key}>
          <label htmlFor={`sm-${f.key}`}>{f.label}</label>
          <input id={`sm-${f.key}`} type="email" disabled={!manage} value={value(f.key)} onChange={(e) => { setMsg(""); setEdits({ ...edits, [f.key]: e.target.value }); }} />
          <span className="hint">{f.hint}</span>
        </div>
      ))}
      {manage && data && <button className="btn pri" disabled={Object.keys(edits).length === 0}>Save</button>}
      {msg && <p role="status" className="hint">{msg}</p>}
    </form>
  );
}

export function Providers() {
  const { can } = useSession();
  const { data, error } = useLoad<Provider[]>("/api/admin/providers");
  return (
    <>
      <PageHead title="Providers" />
      {can("integration.read") && <SharedMailboxes />}
      <p className="hint">Leave a provider's address empty to fall back to the default mailbox above, if one is set.</p>
      <ErrorBox>{error}</ErrorBox>
      {data?.map((p) => <Row key={p.id} p={p} />)}
    </>
  );
}
