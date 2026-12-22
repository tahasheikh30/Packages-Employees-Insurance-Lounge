import type { DocumentSlot } from "./DocumentUploads";

export type Choice = string | number | boolean;
export type OwnQuestion = {
  key: string; label: string; type: "text" | "long_text" | "number" | "date" | "choice" | "yes_no"; required: boolean; options: string[]; help: string;
};
export type Plan = {
  id: string; name: string; period: string;
  family_cover: boolean; // health and life plans where underwriting allows family members
  documents?: DocumentSlot[] | null; // the papers this plan asks for, set by underwriting (null: the standard set)
  form?: OwnQuestion[]; // this plan's own questions, set by underwriting
  buy_for_family?: boolean; // underwriting lets the employee buy this plan for a family member they pay for
  inputs: {
    pricing_keys: string[]; input_options: Record<string, Choice[]>; detail_keys: Record<string, string>; optional_keys?: string[];
  };
};
export type Product = { id: string; name: string; provider: string; plans: Plan[] };
export type Employment = {
  id: string; company_name: string; employee_no: string; department: string | null; grade: string | null; status: string;
  full_name: string; work_email: string; mobile: string | null; cnic_last4: string;
  date_of_birth?: string | null; gender?: string | null; profile?: Record<string, string>;
};
export type Dependent = { id: string; relation: string; full_name: string; id_number_masked?: string | null };
export type Quote = {
  gross: string; discount_percent: string; net: string; consent_text_version: string; lines: { label: string; amount: string }[];
  takaful?: boolean; wakala_fee?: string | null; charges?: { label: string; amount: string }[]; payable?: string;
  payroll_options: { frequency: string; count: number; first_amount: string; total: string }[];
};
