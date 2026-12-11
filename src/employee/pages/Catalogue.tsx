import { Link } from "react-router-dom";
import { money } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";

type Plan = { id: string; name: string; description: string | null; sum_insured: string | null; benefits: string[]; exclusions: string[] };
type Product = { id: string; name: string; provider: string; discount_percent: string; plans: Plan[] };

export function Catalogue() {
  const { data, error } = useLoad<Product[]>("/api/catalogue/products");
  return (
    <>
      <h1>Insurance catalogue</h1>
      <ErrorBox>{error}</ErrorBox>
      <div className="grid">
        {data?.map((p) => (
          <article key={p.id} className="card" aria-label={p.name}>
            <h2>{p.name}</h2>
            {Number(p.discount_percent) > 0 && <span className="pill good">{Number(p.discount_percent)}% employee discount</span>}
            {p.plans.map((pl) => (
              <section key={pl.id} style={{ marginTop: 12 }}>
                <h3>{pl.name}</h3>
                {pl.description && <p>{pl.description}</p>}
                {pl.sum_insured && <p className="hint">Sum insured {money(pl.sum_insured)}</p>}
                <ul>{pl.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
                <Link className="btn ghost" to={`/apply/${pl.id}`} aria-label={`Get a quote for ${pl.name}`}>Get a quote</Link>
              </section>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}
