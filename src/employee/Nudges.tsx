import { useNavigate } from "react-router-dom";
import { Icon } from "../shared/Icon";
import type { Policy } from "./pages/Policies";
import { areasOf, labelsOf, metaFor, onPolicy } from "./productMeta";
import type { Product } from "./productMeta";

/** Products from the areas of cover this person does not have yet. */
export function Nudges({ products, policies, except, n = 3 }: { products: Product[]; policies: Policy[]; except?: string; n?: number }) {
  const go = useNavigate();
  const labels = labelsOf(products);
  const have = new Set(policies.filter((p) => p.status === "active").map((p) => metaFor(onPolicy(p, labels)).area));
  const picks: Product[] = [];
  for (const area of areasOf(products)) {
    if (have.has(area)) continue;
    const p = products.find((x) => metaFor(x).area === area && x.id !== except);
    if (p) picks.push(p);
  }
  if (picks.length === 0) return null;
  return (
    <div className="nudges">
      {picks.slice(0, n).map((p) => {
        const m = metaFor(p);
        return (
          <button key={p.id} type="button" className={`nudge ${m.h}`} onClick={() => go(`/products/${p.id}`)}>
            <span className="ptile"><Icon name={m.icon} size={22} /></span>
            <span className="nt"><b>{p.name}</b><small>{m.nudge}</small></span>
            <span className="go">View <Icon name="arrow" size={16} /></span>
          </button>
        );
      })}
    </div>
  );
}
