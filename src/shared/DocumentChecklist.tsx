export type ChecklistLine = { kind: string; label: string; required: boolean; received: boolean };

/** The documents a claim needs and which have arrived. The two audiences read different words for what has not. */
export function DocumentChecklist({ reference, lines, missing, optional }: { reference: string; lines: ChecklistLine[]; missing: string; optional: string }) {
  return (
    <ul className="ticks" aria-label={`Documents for ${reference}`}>
      {lines.map((l) => (
        <li key={l.kind} className={l.received ? "got" : l.required ? "need" : ""}>
          <span className="mark" aria-hidden="true">{l.received ? "✓" : l.required ? "!" : "·"}</span>
          <span>{l.received ? "Received" : l.required ? missing : optional}: {l.label}</span>
        </li>
      ))}
    </ul>
  );
}
