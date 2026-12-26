import { Link, useSearchParams } from "react-router-dom";
import { listPath } from "../../shared/api";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Pager } from "../ui/Pager";
import { Status } from "../ui/Status";
import { TableFrame } from "../ui/TableFrame";
import { TwoLines } from "../ui/TwoLines";

type Item = { id: string; status: string; product: string; plan: string; company: string; employee_name: string; employee_no: string; premium_net: string; frequency: string; submitted_at: string };
const STATUSES = ["submitted", "in_review", "info_requested", "approved", "issued", "rejected", "withdrawn"];
const PAGE = 50;

export function ReviewQueue() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const offset = Number(params.get("offset")) || 0;
  const { data, error } = useLoad<{ total: number; items: Item[] }>(
    listPath("/api/underwriting/applications", { limit: PAGE, offset, status }),
  );
  return (
    <>
      <PageHead title="Requests" intro="Cover that employees have asked for, the longest waiting first." />
      <div className="field" style={{ maxWidth: 260 }}>
        <label htmlFor="st">Status</label>
        <select id="st" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {}, { replace: true })}>
          <option value="">Waiting for action</option>
          {STATUSES.map((s) => <option key={s} value={s}>{words(s)}</option>)}
        </select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {data && (
        <>
          {data.items.length > 0 && (
            <TableFrame label="Requests">
              <thead><tr><th>Employee</th><th>Cover</th><th>Status</th><th>Sent</th><th className="r">Premium</th></tr></thead>
              <tbody>
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td><TwoLines under={`${a.employee_no}, ${a.company}`}><Link to={`/applications/${a.id}`}>{a.employee_name}</Link></TwoLines></td>
                    <td><TwoLines under={a.plan}>{a.product}</TwoLines></td>
                    <td className="nowrap"><Status value={a.status} /></td>
                    <td className="nowrap">{day(a.submitted_at.slice(0, 10))}</td>
                    <td className="r nowrap"><TwoLines under={words(a.frequency).toLowerCase()}>{money(a.premium_net)}</TwoLines></td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          )}
          <Pager total={data.total} offset={offset} size={PAGE} none="No requests here." onMove={(to) => setParams({ ...(status && { status }), offset: String(to) })} />
        </>
      )}
    </>
  );
}
