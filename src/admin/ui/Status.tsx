import { words } from "../../shared/format";

type Tone = "good" | "warn" | "bad" | "acc" | "off";

/** What each state means to the person reading it: done, waiting for someone, gone wrong, in progress, or over. */
const TONE: Record<string, Tone> = {
  active: "good", issued: "good", settled: "good", deducted: "good", opened: "good", finished: "good", on_sale: "good",
  submitted: "warn", info_requested: "warn", documents_requested: "warn", pending_number: "warn", intimated: "warn", scheduled: "warn",
  in_review: "acc", under_review: "acc", approved: "acc", in_progress: "acc", running: "acc",
  rejected: "bad", failed: "bad", cancelled: "bad",
};
const LABEL: Record<string, string> = { pending_number: "Awaiting number", intimated: "Reported" };

export const statusLabel = (status: string) => LABEL[status] ?? words(status);

/** A state as a coloured mark and its name. The name always says it; the colour only helps the eye. */
export function Status({ value, label = statusLabel(value) }: { value: string; label?: string }) {
  return <span className={`status ${TONE[value] ?? "off"}`}>{label}</span>;
}
