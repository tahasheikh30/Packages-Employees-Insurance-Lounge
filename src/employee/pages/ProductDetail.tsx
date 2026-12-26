import { Link, useNavigate, useParams } from "react-router-dom";
import { Footer } from "../../shared/chrome";
import { Icon } from "../../shared/Icon";
import { money, providerName } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { metaFor } from "../productMeta";
import type { Product } from "../productMeta";
import { Nudges } from "../Nudges";
import type { Policy } from "./Policies";

export function ProductDetail() {
  const { id } = useParams();
  const go = useNavigate();
  const products = useLoad<Product[]>("/api/catalogue/products");
  const policies = useLoad<Policy[]>("/api/policies");
  if (products.error) return <div className="in"><ErrorBox>{products.error}</ErrorBox></div>;
  const p = products.data?.find((x) => x.id === id);
  if (!products.data) return <div className="in"><p className="muted">Loading…</p></div>;
  if (!p) return <div className="in"><div className="box"><b>Product not found</b><p><Link to="/">Back to all products</Link></p></div></div>;

  const m = metaFor(p);
  const sums = p.plans.map((pl) => Number(pl.sum_insured)).filter((n) => n > 0);
  const from = sums.length ? Math.min(...sums) : null;
  const benefits = [...new Set(p.plans.flatMap((pl) => pl.benefits))];
  const exclusions = [...new Set(p.plans.flatMap((pl) => pl.exclusions))];
  const choose = () => document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" });

  return (
    <>
      <div className={`pd-head ${m.h}`}>
        <div className="in">
          <button className="crumb" onClick={() => go("/")}><Icon name="cl" size={18} /> All products</button>
          <div className="pd-title">
            <span className="ptile"><Icon name={m.icon} size={32} /></span>
            <div>
              <span className="chip acc">{providerName(p.provider)}</span>
              {Number(p.discount_percent) > 0 && <> <span className="chip good">{Number(p.discount_percent)}% employee discount</span></>}
              <h1 style={{ marginTop: 6 }}>{p.name}</h1>
              <p>{m.blurb}</p>
            </div>
          </div>
          <div className="pd-cta">
            <div className="price"><small>{from ? "Sum insured from" : "Plans"}</small><b>{from ? money(from) : `${p.plans.length} to choose from`}</b></div>
            <button className="btn pri lg" onClick={choose}>Choose a plan <Icon name="arrow" size={18} /></button>
          </div>
        </div>
      </div>
      <div className="in">
        <div className={`pd-body ${m.h}`}>
          <div className="pd-main">
            <section id="plans">
              <h2>Choose your plan</h2>
              <div className="plan-list" style={{ maxHeight: "none", border: 0 }}>
                {p.plans.map((pl) => (
                  <article key={pl.id} className="box plan-row" style={{ marginBottom: 10 }} aria-label={pl.name}>
                    <div>
                      <h3>{pl.name}</h3>
                      {pl.description && <p>{pl.description}</p>}
                      {pl.sum_insured && <small>Sum insured {money(pl.sum_insured)}</small>}
                      {pl.buy_for_family !== false && <small className="hint" style={{ display: "block" }}>Can be bought for yourself or for a family member</small>}
                    </div>
                    <Link className="btn pri sm" to={`/apply/${pl.id}`} aria-label={`Get plan for ${pl.name}`}>Get plan <Icon name="arrow" size={16} /></Link>
                  </article>
                ))}
              </div>
            </section>
            {benefits.length > 0 && (
              <section>
                <h2>What you get</h2>
                <div className="covers">
                  {benefits.map((b) => (
                    <div className="cv" key={b}><span className="ptile"><Icon name="check" size={20} /></span><div><b>{b}</b></div></div>
                  ))}
                </div>
              </section>
            )}
            {exclusions.length > 0 && (
              <section className="two">
                <div className="box"><h3>Not covered</h3><ul className="lst no">{exclusions.map((x) => <li key={x}><Icon name="x" size={16} /><span>{x}</span></li>)}</ul></div>
                <div className="box"><h3>Who can buy</h3><ul className="lst info"><li><Icon name="check" size={16} /><span>Packages Group employees</span></li><li><Icon name="check" size={16} /><span>{p.plans.some((pl) => pl.buy_for_family !== false) ? "Yourself, or a family member you add under My family and pay for" : "Family members you add under My family"}</span></li></ul></div>
              </section>
            )}
          </div>
          <aside className="aside">
            <div className="box">
              <h3>Employee offer</h3>
              <div className="facts">
                <div><span>Provider</span><span>{providerName(p.provider)}</span></div>
                <div><span>Rate</span><span>Employee rate</span></div>
                <div><span>Commission</span><span>None</span></div>
                <div><span>Pay by</span><span>Payroll</span></div>
                <div><span>Policy</span><span>Emailed, kept in Wallet</span></div>
              </div>
              <div style={{ display: "grid" }}><button className="btn pri" onClick={choose}>Choose a plan <Icon name="arrow" size={18} /></button></div>
            </div>
          </aside>
        </div>
      </div>
      {policies.data && (
        <div className="in">
          <section className="more"><h2>You might also need</h2><Nudges products={products.data} policies={policies.data} except={p.id} /></section>
        </div>
      )}
      <Footer />
    </>
  );
}
