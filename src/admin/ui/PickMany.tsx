type Props = { options: { id: string; name: string }[]; chosen: string[]; onChange: (ids: string[]) => void; disabled?: boolean };

/** A tick box for each company or provider. */
export function PickMany({ options, chosen, onChange, disabled }: Props) {
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((i) => i !== id) : [...chosen, id]);
  return options.map((o) => (
    <label key={o.id} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
      <input type="checkbox" disabled={disabled} checked={chosen.includes(o.id)} onChange={() => toggle(o.id)} />
      {o.name}
    </label>
  ));
}
