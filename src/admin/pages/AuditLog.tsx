import { useState } from "react";
import type { FormEvent } from "react";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";

type Entry = { id: number; ts: string; actor_id: string | null; company_id: string | null; action: string; entity_type: string | null; entity_id: string | null; details: unknown };
const PAGE = 50;

export function AuditLog() {
  const [offset, setOffset] = useState(0);
  const [typed, setTyped] = useState("");
  const [action, setAction] = useState("");
  const { data, error } = useLoad<{ chain_ok: boolean; first_bad_id: number | null; entries: Entry[] }>(
    `/api/admin/audit?limit=${PAGE}&offset=${offset}${action ? `&action=${encodeURIComponent(action)}` : ""}`,
  );
  const filter = (e: FormEvent) => { e.preventDefault(); setOffset(0); setAction(typed.trim()); };

  return (
    <>
      <h1>Audit log</h1>
      <ErrorBox>{error}</ErrorBox>
      {data && (data.chain_ok
        ? <p role="status" className="notice">Audit chain intact: no entry has been altered.</p>
        : <p role="alert" className="alert">Audit chain broken at entry {data.first_bad_id}. Treat this as a security incident.</p>)}
      <form className="row" onSubmit={filter} style={{ justifyContent: "flex-start", alignItems: "flex-end" }}>
        <div className="field" style={{ margin: 0 }}><label htmlFor="act">Action</label><input id="act" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
        <button className="btn">Filter</button>
      </form>
      <div className="tw" tabIndex={0} role="region" aria-label="Table, scrolls sideways when narrow">
        <table>
          <thead><tr><th>#</th><th>When</th><th>Action</th><th>On</th><th>Details</th></tr></thead>
          <tbody>
            {data?.entries.map((e) => (
              <tr key={e.id}>
                <td>{e.id}</td><td>{new Date(e.ts).toLocaleString("en-GB")}</td><td>{e.action}</td>
                <td>{e.entity_type} {e.entity_id?.slice(0, 8)}</td>
                <td><code>{JSON.stringify(e.details)}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ marginTop: 12, justifyContent: "flex-start" }}>
        {offset > 0 && <button className="btn ghost" onClick={() => setOffset(Math.max(0, offset - PAGE))}>Newer</button>}
        {(data?.entries.length ?? 0) === PAGE && <button className="btn ghost" onClick={() => setOffset(offset + PAGE)}>Older</button>}
      </div>
    </>
  );
}
