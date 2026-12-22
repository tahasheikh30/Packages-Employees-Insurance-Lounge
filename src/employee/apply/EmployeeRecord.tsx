import { Field } from "../../shared/ui";
import { words } from "../../shared/format";
import type { FormKind } from "./questions";
import type { Employment } from "./types";

type Row = [label: string, value: string | null | undefined];

/** What the insurer's form needs from the record. Vehicle and travel plans need more, under the names their forms use. */
function rowsFor(job: Employment, form: FormKind): Row[] {
  const common: Row[] = [
    ["Full name", job.full_name], ["Employee number", job.employee_no], ["Company", job.company_name], ["Department", job.department],
    ["Grade", job.grade], ["Work email", job.work_email], ["Mobile", job.mobile], ["CNIC", `Ending in ${job.cnic_last4}`],
  ];
  if (form === "general") return common;
  const p = job.profile;
  const personal: Row[] = [
    ["Gender", job.gender ? words(job.gender) : null], ["Date of birth", job.date_of_birth], ["CNIC issuance date", p?.cnic_issue_date],
  ];
  if (form === "travel") return [...common, ...personal, ["Phone", p?.telephone], ["City", p?.city], ["Address", p?.address]];
  return [...common, ["Father / husband name", p?.father_name], ...personal, ["Telephone", p?.telephone], ["City", p?.city],
    ["Residential address", p?.address], ["NTN", p?.ntn]];
}

/** The employee's own details, from their employee record. They are shown here but can never be edited. */
export function EmployeeRecord({ job, jobs, form, onChoose }: {
  job: Employment; jobs: Employment[]; form: FormKind; onChoose: (id: string) => void;
}) {
  return (
    <div className="mine stack" aria-describedby="mine-note">
      <p className="hint" id="mine-note">These come from your employee record and cannot be changed here. If something is wrong, ask HR to correct it.</p>
      {jobs.length > 1 && (
        <div className="field">
          <label htmlFor="in-company">Buying through</label>
          <select id="in-company" value={job.id} onChange={(e) => onChoose(e.target.value)}>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.company_name} ({j.employee_no})</option>)}
          </select>
        </div>
      )}
      <div className="mine-grid">
        {rowsFor(job, form).map(([label, value]) => <Field key={label} label={label} value={value ?? "Not on record"} disabled />)}
      </div>
    </div>
  );
}
