import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import { TableFrame } from "../ui/TableFrame";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";

type Company = { id: string; code: string; name: string; is_active: boolean };
const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.");

function Row({ c, manage, onDone, onError }: { c: Company; manage: boolean; onDone: (message: string) => void; onError: (message: string) => void }) {
  const [name, setName] = useState(c.name);
  const [confirm, setConfirm] = useState(false);
  async function patch(body: { name?: string; is_active?: boolean }, message: string) {
    setConfirm(false);
    onError("");
    try { await api(`/api/admin/companies/${c.id}`, { method: "PATCH", body }); onDone(message); } catch (err) { onError(say(err)); }
  }
  return (
    <tr>
      <td>
        {manage ? <input type="text" aria-label={`Name of ${c.code}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /> : c.name}
      </td>
      <td>{c.code}</td>
      <td><Status value={c.is_active ? "active" : "off"} label={c.is_active ? "Active" : "Switched off"} /></td>
      {manage && (
        <td>
          <span className="row" style={{ justifyContent: "flex-start" }}>
            <button className="btn ghost" disabled={!name.trim() || name.trim() === c.name} onClick={() => void patch({ name: name.trim() }, `${name.trim()} saved.`)}>Save name of {c.code}</button>
            {c.is_active ? (
              confirm ? (
                <>
                  <button className="btn pri" onClick={() => void patch({ is_active: false }, `${c.name} is switched off.`)}>Yes, switch off {c.code}</button>
                  <button className="linkish" onClick={() => setConfirm(false)}>Keep it on</button>
                </>
              ) : (
                <button className="linkish" onClick={() => setConfirm(true)}>Switch off {c.code}</button>
              )
            ) : (
              <button className="linkish" onClick={() => void patch({ is_active: true }, `${c.name} is switched on.`)}>Switch on {c.code}</button>
            )}
          </span>
        </td>
      )}
    </tr>
  );
}

export function Companies() {
  const { can } = useSession();
  const { data, error, reload } = useLoad<Company[]>("/api/admin/companies");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const manage = can("company.manage");

  async function add(e: FormEvent) {
    e.preventDefault();
    setProblem(""); setNote("");
    try {
      await api("/api/admin/companies", { method: "POST", body: { code: code.trim().toLowerCase(), name: name.trim() } });
      setCode(""); setName(""); reload();
    } catch (err) { setProblem(say(err)); }
  }
  return (
    <>
      <PageHead title="Companies" intro={manage && "Switching a company off stops its employees from starting new applications or requests. Existing policies, claims and HR records stay as they are. The code cannot be changed."} />
      <ErrorBox>{error || problem}</ErrorBox>
      <Notice>{note}</Notice>
      <TableFrame>
        <thead><tr><th>Name</th><th>Code</th><th>Status</th>{manage && <th><span className="sr-only">Actions</span></th>}</tr></thead>
        <tbody>
          {data?.map((c) => <Row key={`${c.id}-${c.name}-${c.is_active}`} c={c} manage={manage} onDone={(m) => { setNote(m); reload(); }} onError={setProblem} />)}
        </tbody>
      </TableFrame>
      {manage && (
        <form className="card form-grid" onSubmit={add}>
          <h2>Add a company</h2>
          <Field label="Code" value={code} onChange={(e) => setCode(e.target.value)} hint="Lowercase letters, digits and dashes" required />
          <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <button className="btn pri">Add company</button>
        </form>
      )}
    </>
  );
}
