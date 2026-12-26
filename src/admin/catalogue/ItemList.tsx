import type { ReactNode } from "react";

/** A list the person builds one card at a time: add, change, remove. `noun` names each card ("Question 2"). */
export function ItemList<T>({ legend, hint, items, onChange, noun, removeNoun = noun.toLowerCase(), add, blank, empty, max = Infinity, children }: {
  legend: string; hint: string; items: T[]; onChange: (items: T[]) => void; noun: string; removeNoun?: string;
  add: string; blank: NoInfer<T>; empty?: string; max?: number;
  children: (item: T, change: (patch: Partial<T>) => void, index: number) => ReactNode;
}) {
  return (
    <fieldset className="plan-sec">
      <legend>{legend}</legend>
      <p className="hint">{hint}</p>
      {items.map((item, i) => (
        <div className="item-card" key={i}>
          <div className="item-head"><strong>{noun} {i + 1}</strong>
            <button type="button" className="btn ghost sm" onClick={() => onChange(items.filter((_, j) => j !== i))}>Remove {removeNoun} {i + 1}</button></div>
          {children(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))), i)}
        </div>
      ))}
      {empty && items.length === 0 && <p className="empty">{empty}</p>}
      {items.length < max && <div><button type="button" className="btn ghost" onClick={() => onChange([...items, blank])}>{add}</button></div>}
    </fieldset>
  );
}
