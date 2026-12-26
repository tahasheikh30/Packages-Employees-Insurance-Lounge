import { useState } from "react";
import { api, errorText } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Segments } from "../ui/Segments";
import { TableFrame } from "../ui/TableFrame";

type Fault = { id: string; source: "server" | "browser"; kind: string; message: string; location: string; stack: string; occurrences: number; first_seen: string; last_seen: string };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function Errors() {
  const { can } = useSession();
  const [view, setView] = useState<"open" | "fixed">("open");
  const { data, error, reload } = useLoad<Fault[]>(`/api/admin/errors?fixed=${view === "fixed"}`);
  const [problem, setProblem] = useState("");
  const canFix = view === "open" && can("error.manage");

  async function fix(id: string) {
    setProblem("");
    try {
      await api(`/api/admin/errors/${id}/resolve`, { method: "POST" });
      reload();
    } catch (e) {
      setProblem(errorText(e));
    }
  }

  return (
    <>
      <PageHead title="Errors" intro="Faults from the website and the server. Repeats are counted on one line, and a fixed one comes back if it happens again." />
      <Segments label="Which errors" value={view} onChange={setView} options={[{ value: "open", label: "Open" }, { value: "fixed", label: "Fixed" }]} />
      <ErrorBox>{problem || error}</ErrorBox>
      {!data && !error && <p role="status" className="hint">Loading…</p>}
      {data?.length === 0 && <p className="hint">{view === "open" ? "No open errors." : "Nothing has been marked as fixed."}</p>}
      {data && data.length > 0 && (
        <TableFrame label="Errors">
          <thead><tr><th>Error</th><th>Where</th><th>Times</th><th>Last seen</th>{canFix && <th><span className="sr-only">Action</span></th>}</tr></thead>
          <tbody>
            {data.map((f) => (
              <tr key={f.id}>
                <td>
                  <strong>{f.kind}</strong>
                  {f.message && <div>{f.message}</div>}
                  <details>
                    <summary>Details</summary>
                    <p className="hint">First seen {when(f.first_seen)}</p>
                    <pre className="trace">{f.stack || "No file and line information."}</pre>
                  </details>
                </td>
                <td>{f.location}<div className="hint">{f.source === "server" ? "Server" : "Website"}</div></td>
                <td>{f.occurrences.toLocaleString("en-PK")}</td>
                <td>{when(f.last_seen)}</td>
                {canFix && <td><button type="button" className="btn sec sm" onClick={() => void fix(f.id)}>Mark as fixed</button></td>}
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
    </>
  );
}
