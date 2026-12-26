import { Link } from "react-router-dom";
import { words } from "../../shared/format";
import { CheckField, SelectField } from "../../shared/ui";

export type BuyFor = "self" | "family";
type Person = { id: string; full_name: string; relation: string; id_number_masked?: string | null };

/** Who the plan is for. The employee pays either way; a family member is chosen from the people added under My family. */
export function BuyingFor({ buyFor, insured, dependents, declared, onBuyFor, onInsured, onDeclared }: {
  buyFor: BuyFor;
  insured: string;
  dependents: Person[] | null | undefined;
  declared: boolean;
  onBuyFor: (value: BuyFor) => void;
  onInsured: (id: string) => void;
  onDeclared: (value: boolean) => void;
}) {
  const people = dependents ?? [];
  const chosen = people.find((d) => d.id === insured);
  return (
    <div className="ask-grid">
      <SelectField id="in-buying-for" label="Buying for" value={buyFor} onChange={(e) => onBuyFor(e.target.value as BuyFor)}>
        <option value="self">Myself</option>
        <option value="family">A family member</option>
      </SelectField>
      {buyFor === "family" && people.length > 0 && (
        <SelectField id="in-insured" label="Family member" value={insured} onChange={(e) => onInsured(e.target.value)} required
          check={chosen && !chosen.id_number_masked ? "This person has no CNIC or B-form number on file. Add it under My family." : ""}>
          <option value="">Choose</option>
          {people.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({words(d.relation)})</option>)}
        </SelectField>
      )}
      {buyFor === "family" && dependents && people.length === 0 && (
        <p className="hint wide">You have not added anyone yet. <Link to="/family">Add a family member</Link> first, then come back to this plan. You pay the premium from your payroll.</p>
      )}
      {buyFor === "family" && chosen && !chosen.id_number_masked && (
        <p className="hint wide" role="alert">
          {chosen.full_name} has no CNIC or B-form number on file. The insurer needs it, so <Link to="/family">add it under My family</Link> first.
        </p>
      )}
      {buyFor === "family" && chosen && (
        <CheckField className="check wide" id="in-declared" checked={declared} onChange={(e) => onDeclared(e.target.checked)} required>
          I confirm that {chosen.full_name} knows about this cover and agrees to it, and that I am entitled to insure them.
        </CheckField>
      )}
    </div>
  );
}
