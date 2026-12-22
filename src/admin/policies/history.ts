import type { Privilege } from "../../shared/privileges";

/** The same history is read from two sides. Each has its own address, and the server decides what each may see. */
export type Side = "insurer" | "employer";
export const PATHS: Record<Side, string> = { insurer: "/api/underwriting/policies", employer: "/api/hr/policies" };
const NEEDS: Record<Side, string> = { insurer: "application.read", employer: "enrollment.read" };

/** The sides an account can read from. One that covers every policy makes the other pointless, so then it is the only one. */
export function sidesOf(privileges: Privilege[]): Side[] {
  const held = (["insurer", "employer"] as Side[]).filter((s) => privileges.some((p) => p.permission === NEEDS[s]));
  const whole = held.find((s) => privileges.some((p) => p.permission === NEEDS[s] && p.all));
  return whole ? [whole] : held;
}

export type PolicyRow = {
  id: string; status: string; policy_number: string | null; start_date: string | null; end_date: string | null; issued_at: string | null;
  product: string; category: string; plan: string; provider: string; company: string; employee_name: string; employee_no: string; department: string | null;
  frequency: string; premium_period: string; premium_net: string; premium_charges: string; members_count: number; cancellation_requested: boolean;
};

export type PolicyRecord = PolicyRow & {
  employment_status: string; bought_for_family: boolean; requested_at: string | null; approved_at: string; cancellation_requested_at: string | null;
  cancelled_at: string | null; cancel_effective_date: string | null; others: PolicyRow[];
  instalments?: { planned: number; taken: number; total: string; collected: string; next_period: string | null };
  application_id?: string; cancellation_reason?: string | null; cancel_refund?: string | null;
  members?: { full_name: string; relation: string }[];
  claims?: { id: string; reference: string; claim_type: string; status: string; incident_date: string }[];
};

const PER: Record<string, string> = { year: "a year", month: "a month", trip: "for the trip" };
export const per = (period: string) => PER[period] ?? "";
export const NO_NUMBER = "Not numbered yet";
