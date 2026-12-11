import { useState } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";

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
    <fieldset className="card" style={{ marginBottom: 12 }}>
      <legend>{p.name}</legend>
      <ErrorBox>{error}</ErrorBox>
      <div className="field"><label htmlFor={`u-${p.id}`}>Underwriting email</label>
        <input id={`u-${p.id}`} type="email" disabled={!manage} value={uw} onChange={(e) => setUw(e.target.value)} />
        <span className="hint">New purchase and renewal requests are sent here.</span></div>
      <div className="field"><label htmlFor={`c-${p.id}`}>Claims email</label>
        <input id={`c-${p.id}`} type="email" disabled={!manage} value={cl} onChange={(e) => setCl(e.target.value)} />
        <span className="hint">New claims are sent here.</span></div>
      {manage && <button className="btn" onClick={() => void save()}>Save</button>}
      {msg && <p role="status" className="hint">{msg}</p>}
    </fieldset>
  );
}

export function Providers() {
  const { data, error } = useLoad<Provider[]>("/api/admin/providers");
  return (
    <>
      <h1>Providers</h1>
      <p className="hint">Leave an address empty to fall back to the default mailbox, if one is set.</p>
      <ErrorBox>{error}</ErrorBox>
      {data?.map((p) => <Row key={p.id} p={p} />)}
    </>
  );
}
