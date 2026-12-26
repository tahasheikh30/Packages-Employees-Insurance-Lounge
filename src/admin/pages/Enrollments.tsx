import { useState } from "react";
import { listPath } from "../../shared/api";
import { money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { useCompany } from "./CompanyGate";
import { TableFrame } from "../ui/TableFrame";
import { PageHead } from "../ui/PageHead";
import { Pager } from "../ui/Pager";
import { SearchForm } from "../ui/SearchForm";
import { Status } from "../ui/Status";
import { TwoLines } from "../ui/TwoLines";

type Item = {
  application_id: string; employee_name: string; employee_no: string; department: string | null; product: string; plan: string;
  application_status: string; policy_number: string | null; policy_status: string | null; premium_net: string; frequency: string;
  instalment_amount: string; members_count: number;
};
const PAGE = 50;

export function Enrollments() {
  const company = useCompany();
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const path = listPath(`/api/companies/${company.id}/enrollments`, { limit: PAGE, offset, q });
  const { data, error } = useLoad<{ total: number; items: Item[] }>(path);

  return (
    <>
      <PageHead title="Enrollments" intro="Who has enrolled in which cover, and what it costs through payroll. Medical details are never shown here." />
      <SearchForm label="Search by name, employee number or policy number" onSearch={(text) => { setOffset(0); setQ(text); }} />
      <ErrorBox>{error}</ErrorBox>
      {data && (
        <>
          {data.items.length > 0 && (
            <TableFrame>
              <thead><tr><th>Employee</th><th>Department</th><th>Cover</th><th>Policy</th><th>Status</th><th className="r">People</th><th className="r">Premium</th><th className="r">Per deduction</th></tr></thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.application_id}>
                    <td><TwoLines under={r.employee_no}>{r.employee_name}</TwoLines></td><td>{r.department}</td>
                    <td><TwoLines under={r.plan}>{r.product}</TwoLines></td><td>{r.policy_number ?? "Not issued yet"}</td>
                    <td><Status value={r.policy_status ?? r.application_status} /></td>
                    <td className="r num">{r.members_count}</td><td className="r num">{money(r.premium_net)}</td>
                  <td className="r nowrap"><TwoLines under={words(r.frequency).toLowerCase()}>{money(r.instalment_amount)}</TwoLines></td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          )}
          <Pager total={data.total} offset={offset} size={PAGE} none="No enrollments match." onMove={setOffset} />
        </>
      )}
    </>
  );
}
