import { MonthColumns } from "../charts/MonthColumns";
import { shortNumber } from "../../shared/format";
import { bookFigures, ProductBars } from "./book";
import type { Sections, SectionView } from "./types";
import { days, waitingTask } from "./wording";

export const requests: SectionView<Sections["requests"]> = {
  tasks: ({ waiting }, can) => [
    ...(can("application.review") ? [
      waitingTask(waiting, "submitted", ["new request to review", "new requests to review"], "/applications?status=submitted"),
      waitingTask(waiting, "in_review", ["request in review to decide", "requests in review to decide"], "/applications?status=in_review"),
    ] : []),
    ...(can("policy.issue") ? [
      waitingTask(waiting, "approved", ["approved request waiting for a policy number", "approved requests waiting for a policy number"], "/applications?status=approved"),
    ] : []),
  ],
  figures: ({ average_days: average }) => [
    { label: "Request to policy", value: average === null ? "None yet" : days(average), note: "On average, last 90 days" },
  ],
  Charts: ({ section }) => (
    <MonthColumns wide title="Requests received and policies issued" empty="No requests in the last 12 months."
      series={[{ name: "Requests received", tone: "low" }, { name: "Policies issued", tone: "high" }]}
      months={section.months.map((m) => ({ month: m.month, values: [m.received, m.issued] }))} />
  ),
};

export const policies: SectionView<Sections["policies"]> = {
  tasks: ({ cancellation_requests: n }, can) => (can("policy.issue")
    ? [{ count: n, what: n === 1 ? "employee asking to cancel" : "employees asking to cancel", to: "/cancellations" }] : []),
  figures: bookFigures,
  Charts: ({ section }) => <ProductBars products={section.products} />,
};

export const claims: SectionView<Sections["claims"]> = {
  tasks: ({ waiting }, can) => (can("claim.process") ? [
    waitingTask(waiting, "intimated", ["new claim to look at", "new claims to look at"], "/claims?status=intimated"),
    waitingTask(waiting, "under_review", ["claim to decide", "claims to decide"], "/claims?status=under_review"),
    waitingTask(waiting, "approved", ["approved claim to pay", "approved claims to pay"], "/claims?status=approved"),
  ] : []),
  figures: (c) => [{
    label: "Claims paid", value: `PKR ${shortNumber(Number(c.settled_amount))}`,
    note: c.average_days === null ? "Last 90 days" : `${c.settled} in 90 days, ${days(c.average_days)} each on average`,
  }],
  Charts: ({ section }) => (
    <MonthColumns title="Claims reported" empty="No claims in the last 12 months." series={[{ name: "Claims", tone: "mid" }]}
      months={section.months.map((m) => ({ month: m.month, values: [m.reported] }))} />
  ),
};

