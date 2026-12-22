import { Link } from "react-router-dom";
import { day, money } from "../../shared/format";
import { Status } from "../ui/Status";
import { TableFrame } from "../ui/TableFrame";
import { TwoLines } from "../ui/TwoLines";
import { NO_NUMBER, per } from "./history";
import type { PolicyRow } from "./history";

/** Policies in rows. `whose` is left out where they all belong to the employee whose page this is. */
export function PolicyTable({ label, rows, query = "", whose = true }: { label: string; rows: PolicyRow[]; query?: string; whose?: boolean }) {
  return (
    <TableFrame label={label}>
      <thead><tr><th>Policy</th>{whose && <th>Employee</th>}<th>Cover</th><th>Status</th><th>Covered</th><th className="r">Premium</th></tr></thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.id}>
            <td className="nowrap"><Link to={`/policies/${p.id}${query}`}>{p.policy_number ?? NO_NUMBER}</Link></td>
            {whose && <td><TwoLines under={`${p.employee_no}, ${p.company}`}>{p.employee_name}</TwoLines></td>}
            <td><TwoLines under={p.plan}>{p.product}</TwoLines></td>
            <td className="nowrap">{p.cancellation_requested ? <Status value="submitted" label="Asked to cancel" /> : <Status value={p.status} />}</td>
            <td className="nowrap">{p.start_date ? <TwoLines under={`to ${day(p.end_date)}`}>{day(p.start_date)}</TwoLines> : "Not started"}</td>
            <td className="r nowrap"><TwoLines under={per(p.premium_period)}>{money(p.premium_net)}</TwoLines></td>
          </tr>
        ))}
      </tbody>
    </TableFrame>
  );
}
