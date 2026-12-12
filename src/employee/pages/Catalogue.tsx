import { Link } from "react-router-dom";
import { money } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { Icon } from "../../shared/Icon";
import { PageHeading } from "../../shared/chrome";

type Plan = { id: string; name: string; description: string | null; sum_insured: string | null; benefits: string[]; exclusions: string[] };
type Product = { id: string; name: string; provider: string; discount_percent: string; plans: Plan[] };

const ICON_FOR: [RegExp, string][] = [
  [/motor|car|vehicle/i, "car"], [/home|solar/i, "home"], [/travel/i, "plane"], [/handset|phone|mobile/i, "handset"],
  [/term|life|takaful/i, "umbrella"], [/health|medical/i, "heart"],
];
const iconFor = (name: string) => ICON_FOR.find(([re]) => re.test(name))?.[1] ?? "shield";

export function Catalogue() {
  const { data, error } = useLoad<Product[]>("/api/catalogue/products");
  return (
    <>
      <PageHeading eyebrow="Cover available to you" title="Insurance catalogue">
        Rates are set for Packages employees. Open any plan to see what it covers and what it costs before you buy.
      </PageHeading>
      <ErrorBox>{error}</ErrorBox>
      <div className="grid-p" style={{ paddingBottom: 40 }}>
        {data?.map((p) => (
          <article key={p.id} className="pcard" aria-label={p.name}>
            <span className="top2">
              <span className="ptile"><Icon name={iconFor(p.name)} size={24} /></span>
              <span className="grp">{p.provider}</span>
            </span>
            <h2 className="pnm">{p.name}</h2>
            {Number(p.discount_percent) > 0 && <span className="chips"><span className="chip good">{Number(p.discount_percent)}% employee discount</span></span>}
            <div className="plan-list">
              {p.plans.map((pl) => (
                <section key={pl.id} className="plan-row">
                  <div>
                    <h3>{pl.name}</h3>
                    {pl.description && <p>{pl.description}</p>}
                    {pl.sum_insured && <small>Sum insured {money(pl.sum_insured)}</small>}
                    {pl.benefits.length > 0 && <ul>{pl.benefits.map((b) => <li key={b}>{b}</li>)}</ul>}
                  </div>
                  <Link className="btn sec sm" to={`/apply/${pl.id}`} aria-label={`Get a quote for ${pl.name}`}>Get a quote <Icon name="arrow" size={16} /></Link>
                </section>
              ))}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
