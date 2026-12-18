import { useId } from "react";

/** The papers and pictures that go with a vehicle request. Each is optional here; the underwriter sees what was sent. */
export const DOCUMENT_SLOTS: { kind: string; label: string }[] = [
  { kind: "delivery_order", label: "Delivery order" },
  { kind: "registration_certificate", label: "Registration certificate" },
  { kind: "cnic_front", label: "CNIC copy, front" },
  { kind: "cnic_back", label: "CNIC copy, back" },
  ...Array.from({ length: 8 }, (_, i) => ({ kind: `picture_${i + 1}`, label: `Picture ${i + 1}` })),
];

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** A short message when the file cannot be sent, or "" when it can. The server checks again by the file's contents. */
export function documentProblem(file: File): string {
  if (!TYPES.includes(file.type)) return "Choose a PDF, JPEG or PNG file.";
  if (file.size > MAX_DOCUMENT_BYTES) return "The file must be 10 MB or smaller.";
  if (file.size === 0) return "The file is empty.";
  return "";
}

export function MotorDocuments({ files, problems, onPick }: {
  files: Record<string, File | undefined>; problems: Record<string, string>; onPick: (kind: string, file: File | undefined) => void;
}) {
  const id = useId();
  return (
    <div className="docs stack" role="group" aria-labelledby={`${id}-t`}>
      <h3 id={`${id}-t`}>Upload documents</h3>
      <p className="hint">Optional. PDF, JPEG or PNG, up to 10 MB each. They are stored encrypted and only your insurer's underwriter can open them.</p>
      <div className="docs-grid">
        {DOCUMENT_SLOTS.map(({ kind, label }) => (
          <div className="field" key={kind}>
            <label htmlFor={`${id}-${kind}`}>{label}</label>
            <input id={`${id}-${kind}`} type="file" accept="application/pdf,image/jpeg,image/png" aria-describedby={problems[kind] ? `${id}-${kind}-e` : undefined}
              onChange={(e) => onPick(kind, e.target.files?.[0])} />
            {files[kind] && !problems[kind] && <span className="hint">{files[kind]!.name}</span>}
            {problems[kind] && <span id={`${id}-${kind}-e`} className="hint" style={{ color: "var(--bad)" }}>{problems[kind]}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
