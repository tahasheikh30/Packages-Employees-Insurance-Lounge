import type { Dependent } from "./types";

/** Who is covered besides the employee, on plans where underwriting allows family members. */
export function FamilyPicker({ people, chosen, onToggle }: { people: Dependent[]; chosen: string[]; onToggle: (id: string) => void }) {
  if (people.length === 0) return null;
  return (
    <fieldset>
      <legend>Who else is covered</legend>
      {people.map((d) => (
        <label key={d.id} style={{ display: "flex", gap: 8, minHeight: 44, alignItems: "center" }}>
          <input type="checkbox" checked={chosen.includes(d.id)} onChange={() => onToggle(d.id)} />
          {d.full_name} ({d.relation})
        </label>
      ))}
    </fieldset>
  );
}
