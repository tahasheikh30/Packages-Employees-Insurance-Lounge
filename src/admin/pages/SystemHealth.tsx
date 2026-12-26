import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";
import { TableFrame } from "../ui/TableFrame";

type Check = { key: string; label: string; state: "ok" | "warning" | "failing"; detail: string };
type Report = { checked_at: string; checks: Check[] };

const STATE: Record<Check["state"], { value: string; label: string }> = {
  ok: { value: "active", label: "Working" },
  warning: { value: "scheduled", label: "Needs a look" },
  failing: { value: "failed", label: "Not working" },
};

export function SystemHealth() {
  const { data, error, reload } = useLoad<Report>("/api/admin/health");
  return (
    <>
      <PageHead title="System health" intro="Whether the database, email and scheduled jobs are doing their work.">
        <button type="button" className="btn sec sm" onClick={reload}>Check again</button>
      </PageHead>
      <ErrorBox>{error}</ErrorBox>
      {!data && !error && <p role="status" className="hint">Checking…</p>}
      {data && (
        <>
          <TableFrame label="Health checks">
            <thead><tr><th>Part</th><th>State</th><th>Details</th></tr></thead>
            <tbody>
              {data.checks.map((c) => (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td><Status {...STATE[c.state]} /></td>
                  <td>{c.detail}</td>
                </tr>
              ))}
            </tbody>
          </TableFrame>
          <p className="hint">Checked at {new Date(data.checked_at).toLocaleTimeString("en-GB")}.</p>
        </>
      )}
    </>
  );
}
