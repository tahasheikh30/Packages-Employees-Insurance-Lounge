type Option<T extends string> = { value: T; label: string; count?: number };

/** A few choices side by side, one of them on. */
export function Segments<T extends string>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="segs" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}{o.count !== undefined && <span className="segs-n">{o.count.toLocaleString("en-PK")}</span>}
        </button>
      ))}
    </div>
  );
}
