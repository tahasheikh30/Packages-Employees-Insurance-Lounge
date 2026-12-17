import { useEffect, useState } from "react";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Notice } from "../../shared/ui";

type Run = {
  id: string; trigger: string; status: string; started_at: string; finished_at: string | null;
  fetched: number | null; created: number | null; updated: number | null; deactivated: number | null; rejected: number | null;
  error: string | null; rejected_detail?: unknown;
};
type List = { total: number; items: Run[] };
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "");
const n = (v: number | null) => (v === null ? "" : String(v));

function Detail({ id }: { id: string }) {
  const { data, error } = useLoad<Run>(`/api/integrations/directory/runs/${id}`);
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return <p role="status">Loading…</p>;
  const detail = Array.isArray(data.rejected_detail) ? (data.rejected_detail as Record<string, unknown>[]) : [];
  return (
    <div>
      {data.error && <ErrorBox>{data.error}</ErrorBox>}
      {detail.length === 0 && !data.error && <p className="hint">Nothing was rejected in this run.</p>}
      {detail.length > 0 && (
        <ul>{detail.map((d, i) => <li key={i}>{Object.values(d).map(String).join(": ")}</li>)}</ul>
      )}
    </div>
  );
}

export function Integrations() {
  const { can } = useSession();
  const { data, error, reload } = useLoad<List>("/api/integrations/directory/runs?limit=20&offset=0");
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const running = data?.items.some((r) => r.status === "running") ?? false;

  // A sync runs in the background, so keep checking until it has finished.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [running, reload]);

  async function start() {
    setProblem(""); setNote("");
    try {
      await api("/api/integrations/directory/sync", { method: "POST" });
      setNote("The sync has started. This page updates when it finishes.");
      reload();
    } catch (e) { setProblem(e instanceof ApiError ? e.message : "Something went wrong."); }
  }

  return (
    <>
      <h1>Integrations</h1>
      <h2>SAP employee directory</h2>
      <p className="hint" style={{ maxWidth: "62ch" }}>
        The employee list is pulled from SAP SuccessFactors. New people are added, changes are applied and people who have left are switched off.
        Anything the directory sends that cannot be used is rejected and listed under the run.
      </p>
      <ErrorBox>{error || problem}</ErrorBox>
      <Notice>{note}</Notice>
      {can("integration.manage") && <div><button className="btn" onClick={() => void start()} disabled={running}>{running ? "Sync in progress" : "Sync now"}</button></div>}
      {data && data.items.length === 0 && <p className="hint">No sync has run yet.</p>}
      {data && data.items.length > 0 && (
        <div className="tw" tabIndex={0} role="region" aria-label="Sync history, scrolls sideways when narrow" style={{ marginTop: 16 }}>
          <table>
            <thead><tr><th>Started</th><th>How</th><th>Result</th><th>Received</th><th>Added</th><th>Updated</th><th>Switched off</th><th>Rejected</th><th><span className="sr-only">Details</span></th></tr></thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td>{when(r.started_at)}</td><td>{r.trigger === "manual" ? "By hand" : "Scheduled"}</td>
                  <td>{r.status === "running" ? "Running" : r.status === "failed" ? "Failed" : "Finished"}</td>
                  <td>{n(r.fetched)}</td><td>{n(r.created)}</td><td>{n(r.updated)}</td><td>{n(r.deactivated)}</td><td>{n(r.rejected)}</td>
                  <td>
                    <button className="linkish" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                      {open === r.id ? "Hide" : "Details"}<span className="sr-only"> of the run started {when(r.started_at)}</span>
                    </button>
                    {open === r.id && <Detail id={r.id} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
