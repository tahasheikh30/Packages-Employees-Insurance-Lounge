import { MonthColumns } from "../charts/MonthColumns";
import type { Sections, SectionView } from "./types";
import { waitingTask } from "./wording";

export const securities: SectionView<Sections["securities"]> = {
  tasks: ({ waiting }, can) => (can("securities.process") ? [
    waitingTask(waiting, "submitted", ["new securities account to open", "new securities accounts to open"], "/securities"),
    waitingTask(waiting, "in_progress", ["securities account being opened", "securities accounts being opened"], "/securities"),
  ] : []),
  Charts: ({ section }) => (
    <MonthColumns title="Securities account requests" empty="No requests in the last 12 months." series={[{ name: "Requests", tone: "mid" }]}
      months={section.months.map((m) => ({ month: m.month, values: [m.received] }))} />
  ),
};

export const accounts: SectionView<Sections["accounts"]> = {
  figures: (a) => [
    { label: "Staff accounts", value: String(a.staff), to: "/accounts" },
    { label: "Employee accounts", value: a.employees.toLocaleString("en-PK"), note: `${(a.staff + a.employees - a.never_signed_in).toLocaleString("en-PK")} of all accounts have signed in` },
    { label: "Signed in lately", value: a.signed_in_lately.toLocaleString("en-PK"), note: "People, last 30 days" },
    { label: "Locked out now", value: String(a.locked), note: "After too many wrong passwords" },
  ],
};

const SYNC: Record<string, string> = { failed: "Failed", running: "Running" };

export const system: SectionView<Sections["system"]> = {
  tasks: ({ last_sync: sync }, can) => (sync?.status === "failed" && can("integration.manage")
    ? [{ count: 1, what: "employee directory sync that failed", detail: `On ${new Date(sync.started_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`, to: "/integrations" }] : []),
  figures: (s) => [
    { label: "Emails not delivered", value: String(s.emails_failed), note: s.emails_waiting ? `${s.emails_waiting} waiting to be sent` : "None waiting" },
    { label: "Employee directory", value: s.last_sync ? SYNC[s.last_sync.status] ?? "Up to date" : "Not synced yet", note: "Last SAP sync", to: "/integrations" },
  ],
};
