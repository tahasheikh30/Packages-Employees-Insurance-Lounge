import { useId } from "react";
import { Field } from "../../shared/ui";

export type DocumentSlot = { kind: string; label: string; required?: boolean };

/** The papers a request takes. A vehicle request takes up to twelve, all optional; a travel request needs its three. */
const VEHICLE_SLOTS: DocumentSlot[] = [
  { kind: "delivery_order", label: "Delivery order" },
  { kind: "registration_certificate", label: "Registration certificate" },
  { kind: "cnic_front", label: "CNIC copy, front" },
  { kind: "cnic_back", label: "CNIC copy, back" },
  ...Array.from({ length: 8 }, (_, i) => ({ kind: `picture_${i + 1}`, label: `Picture ${i + 1}` })),
];
const TRAVEL_SLOTS: DocumentSlot[] = [
  { kind: "passport", label: "Passport", required: true },
  { kind: "cnic_front", label: "CNIC front side", required: true },
  { kind: "cnic_back", label: "CNIC back side", required: true },
];
export const slotsFor = (form: string): DocumentSlot[] => (form === "motor" ? VEHICLE_SLOTS : form === "travel" ? TRAVEL_SLOTS : []);

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** A short message when the file cannot be sent, or "" when it can. The server checks again by the file's contents. */
export function documentProblem(file: File): string {
  if (!TYPES.includes(file.type)) return "Choose a PDF, JPEG or PNG file.";
  if (file.size > MAX_DOCUMENT_BYTES) return "The file must be 10 MB or smaller.";
  if (file.size === 0) return "The file is empty.";
  return "";
}

export function DocumentUploads({ slots, files, problems, onPick }: {
  slots: DocumentSlot[]; files: Record<string, File | undefined>; problems: Record<string, string>; onPick: (kind: string, file: File | undefined) => void;
}) {
  const id = useId();
  return (
    <div className="docs stack" role="group" aria-labelledby={`${id}-t`}>
      <h3 id={`${id}-t`}>Upload documents</h3>
      <p className="hint">{slots.some((x) => x.required) ? (slots.every((x) => x.required) ? "All are required." : "Papers marked * are required.") : "Optional."} PDF, JPEG or PNG, up to 10 MB each. They are stored encrypted and only your insurer's underwriter can open them.</p>
      <div className="docs-grid">
        {slots.map(({ kind, label, required }) => (
          <Field key={kind} id={`${id}-${kind}`} label={<>{label}{required && <span aria-hidden> *</span>}</>} type="file"
            accept="application/pdf,image/jpeg,image/png" required={required} error={problems[kind]} check={problems[kind]}
            hint={files[kind] && !problems[kind] ? files[kind]!.name : undefined} onChange={(e) => onPick(kind, e.target.files?.[0])} />
        ))}
      </div>
    </div>
  );
}
