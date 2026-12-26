/** Radio buttons drawn as a row of choices, one of them on. */
export function Choice<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void }) {
  return (
    <fieldset className="choice">
      <legend className="sr">{legend}</legend>
      {options.map(([v, label, hint]) => (
        <label key={v} className={value === v ? "on" : ""}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
          <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
        </label>
      ))}
    </fieldset>
  );
}
