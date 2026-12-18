import { useId, useState } from "react";
import { Field } from "../shared/ui";

/** Car makers sold or assembled in Pakistan, plus the common imports. Anything else goes under "Other". */
export const CAR_COMPANIES = [
  "Suzuki", "Toyota", "Honda", "Daihatsu", "Hyundai", "Kia", "Changan", "MG", "Haval", "DFSK", "FAW", "Proton",
  "Nissan", "Mitsubishi", "Mazda", "Subaru", "Lexus", "Isuzu", "Ford", "Chevrolet", "Volkswagen", "Peugeot", "BMW",
  "Mercedes-Benz", "Audi", "Land Rover", "Volvo", "Porsche", "Jaguar", "Chery", "Jetour", "BAIC", "GAC", "United", "Prince", "Master",
] as const;

const OTHER = "__other__";

/** A list of car companies with an "Other" choice that opens a box to type the company in. */
export function CarCompanyField({ label, value, onChange, required }: {
  label: string; value: string; onChange: (v: string) => void; required: boolean;
}) {
  const id = useId();
  const known = (CAR_COMPANIES as readonly string[]).includes(value);
  const [other, setOther] = useState(false);
  const picked = other || (value !== "" && !known) ? OTHER : value;
  return (
    <>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <select id={id} value={picked} required={required} onChange={(e) => {
          const v = e.target.value;
          setOther(v === OTHER);
          onChange(v === OTHER ? "" : v);
        }}>
          <option value="">Choose</option>
          {CAR_COMPANIES.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value={OTHER}>Other</option>
        </select>
      </div>
      {picked === OTHER && (
        <Field label="Car company name" value={value} maxLength={80} autoFocus required
          onChange={(e) => onChange(e.target.value)} />
      )}
    </>
  );
}
