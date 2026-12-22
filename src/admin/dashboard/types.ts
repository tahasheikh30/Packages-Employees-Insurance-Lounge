/** What GET /api/dashboard sends: one section per kind of work the account may see. */
type Waiting = Record<string, { count: number; oldest_days: number | null }>;
type Book = {
  active: number; awaiting_number: number; ending_soon: number; cancellation_requests: number; annual_premium: string;
  products: { name: string; policies: number; annual_premium: string }[];
};
export type Sections = {
  requests: { waiting: Waiting; months: { month: string; received: number; issued: number }[]; average_days: number | null };
  policies: Book;
  claims: { waiting: Waiting; months: { month: string; reported: number }[]; settled: number; settled_amount: string; average_days: number | null };
  cover: Book & { employees: number; covered: number; grouped_by: "company" | "department"; groups: { name: string; employees: number; covered: number }[] };
  deductions: { months: { month: string; by_status: Record<string, { count: number; amount: string }> }[] };
  securities: { waiting: Waiting; months: { month: string; received: number }[] };
  accounts: { staff: number; employees: number; signed_in_lately: number; never_signed_in: number; locked: number };
  system: { emails_waiting: number; emails_failed: number; last_sync: { status: string; started_at: string } | null };
};

/** Something that waits for the reader: how many, of what, and where to deal with it. */
export type Task = { count: number; what: string; detail?: string; to: string };
/** One number worth knowing at a glance. */
export type Figure = { label: string; value: string; note?: string; to?: string };

/** How one section of the dashboard shows itself. A section says only what it has; the page decides where it goes. */
export type SectionView<S> = {
  tasks?: (section: S, can: (permission: string) => boolean) => Task[];
  figures?: (section: S) => Figure[];
  Charts?: (props: { section: S }) => React.ReactNode;
};

export type { Waiting };
