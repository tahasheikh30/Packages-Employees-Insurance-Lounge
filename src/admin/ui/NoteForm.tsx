import type { FormEvent, ReactNode } from "react";
import { TextAreaField } from "../../shared/ui";

type Props = {
  label: string; note: string; onNote: (note: string) => void; confirm: string; onConfirm: () => void; onCancel: () => void;
  className?: string; children?: ReactNode;
};

/** A decision the employee is told about: what to write to them, and the button that sends it. */
export function NoteForm({ label, note, onNote, confirm, onConfirm, onCancel, className, children }: Props) {
  const send = (e: FormEvent) => { e.preventDefault(); onConfirm(); };
  return (
    <form className={className} onSubmit={send}>
      {children}
      <TextAreaField label={label} rows={3} maxLength={1000} value={note} onChange={(e) => onNote(e.target.value)} />
      <div className="row">
        <button className="btn pri">{confirm}</button>
        <button type="button" className="linkish" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
