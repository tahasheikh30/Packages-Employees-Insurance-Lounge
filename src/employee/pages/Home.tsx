import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../../shared/auth/AuthGate";
import { Footer } from "../../shared/chrome";
import { Icon } from "../../shared/Icon";
import { day, money, providerName } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { areasOf, chipsOf, labelsOf, metaFor, onPolicy } from "../productMeta";
import type { Product } from "../productMeta";
import type { Policy } from "./Policies";
import { HeroSlideshow } from "../../shared/HeroSlideshow";

export const daysUntil = (iso: string | null) => (iso ? Math.round((new Date(iso).getTime() - Date.now()) / 86400000) : null);
const COMPANIES: [string, string][] = [["all", "All companies"], ["igi-general", "IGI General"], ["igi-life", "IGI Life"], ["igi-securities", "IGI Securities"]];
const minSum = (p: Product) => {
  const sums = p.plans.map((pl) => Number(pl.sum_insured)).filter((n) => n > 0);
  return sums.length ? Math.min(...sums) : null;
};

function ProductCard({ p }: { p: Product }) {
  const go = useNavigate();
  const m = metaFor(p);
  const from = minSum(p);
  return (
    <button type="button" className={`pcard ${m.h}`} aria-label={p.name} onClick={() => go(`/products/${p.id}`)}>
      <span className="top2">
        <span className="ptile"><Icon name={m.icon} size={24} /></span>
        <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <span className="grp">{providerName(p.provider)}</span>
          {Number(p.discount_percent) > 0 && <span className="chip good">{Number(p.discount_percent)}% off</span>}
        </span>
      </span>
      <span className="pnm" role="heading" aria-level={3}>{p.name}</span>
      <p>{m.blurb}</p>
      <span className="chips">{p.plans.slice(0, 4).map((pl) => <span key={pl.id} className="chip">{pl.name.replace(/\s*\(.*\)/, "")}</span>)}</span>
      <span className="foot">
        <span>
          <small>{from ? "Sum insured from" : "Plans"}</small>
          <b>{from ? money(from) : `${p.plans.length} to choose from`}</b>
        </span>
        <span className="go">Explore <Icon name="arrow" size={16} /></span>
      </span>
    </button>
  );
}

function SecuritiesCard() {
  const go = useNavigate();
  return (
    <button type="button" className="pcard h-sec" aria-label="IGI Securities" onClick={() => go("/securities")}>
      <span className="top2">
        <span className="ptile"><Icon name="trend" size={24} /></span>
        <span className="grp">IGI Securities</span>
      </span>
      <span className="pnm" role="heading" aria-level={3}>IGI Securities</span>
      <p>Open a securities account and invest through IGI Securities.</p>
      <span className="foot">
        <span>
          <small>Investments</small>
          <b>Open an account</b>
        </span>
        <span className="go">Explore <Icon name="arrow" size={16} /></span>
      </span>
    </button>
  );
}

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

export function Home() {
  const { me } = useSession();
  const products = useLoad<Product[]>("/api/catalogue/products");
  const policies = useLoad<Policy[]>("/api/policies");
  const [filter, setFilter] = useState("all");
  const [company, setCompany] = useState("all");
  const first = me.username.split(/[._\s-]+/)[0];
  const list = policies.data ?? [];
  const active = list.filter((p) => p.status === "active");
  const dues = active.map((p) => ({ p, d: daysUntil(p.renewal_date ?? p.end_date) })).filter((x) => x.d !== null && x.d >= 0).sort((a, b) => a.d! - b.d!);
  const next = dues[0];
  const monthly = active.reduce((s, p) => s + Number(p.premium_payable ?? p.premium_net) / (p.frequency === "monthly" ? 1 : 12), 0);
  const labels = labelsOf(products.data ?? []);
  const covered = new Set(active.map((p) => metaFor(onPolicy(p, labels)).area));
  const AREAS = areasOf(products.data ?? []);
  const c = AREAS.filter((a) => covered.has(a)).length;
  // The cover-type chips only list types the chosen company actually sells, so IGI Life never offers Vehicle.
  const ofCompany = (products.data ?? []).filter((p) => company === "all" || p.provider === company);
  const cats: [string, string][] = [["all", "All products"], ...chipsOf(ofCompany).map((k): [string, string] => [k, k])];
  const activeFilter = cats.some(([k]) => k === filter) ? filter : "all";
  const shown = ofCompany.filter((p) => activeFilter === "all" || metaFor(p).cat === activeFilter);
  const urgency = next ? (next.d! <= 7 ? "urgent" : next.d! <= 30 ? "due" : "") : "";

  return (
    <>
      <section className="hero">
        <div className="in">
          <div className="hcopy">
            <p className="eyebrow">Welcome back, {first}</p>
            <h1>Insurance Lounge</h1>
            <p className="tag">Employee protection. Employee benefits. One Stop Solution.</p>
            <p className="hsub">Cover for your car, home, travel, family and future, at employee rates and paid gently from your salary.</p>
            <ul className="perks">
              {["Exclusive employee rates", "Policy Wallet for every policy", "Easy claim intimation"].map((t) => (
                <li key={t}><Icon name="check" size={18} /><span>{t}</span></li>
              ))}
              <li><Icon name="check" size={18} /><span>Investment access through <Link to="/securities" className="perklink">IGI Securities</Link></span></li>
            </ul>
            <div className="hero-cta">
              <a className="btn pri lg" href="#catalogue" onClick={(e) => { e.preventDefault(); document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" }); }}>View products</a>
              <Link className="btn sec lg" to="/policies">Open Policy Wallet</Link>
            </div>
          </div>
          <HeroSlideshow />
        </div>
        <div className="acct">
          <div className="in">
            <div className="c"><small>Signed in as</small><b>{me.username}</b><span>{me.email}</span></div>
            <div className="c"><small>Policies in your wallet</small><b className="num">{active.length}</b><span><Link to="/policies">View all</Link></span></div>
            <div className={`c ${urgency}`}>
              <small>Next renewal</small>
              <b>{next ? next.p.product : "None due"}</b>
              <span>{next ? (next.d! <= 30 ? <>In {next.d} days · <Link to="/policies">Renew now</Link></> : `Due ${day(next.p.renewal_date ?? next.p.end_date)}`) : "Nothing to renew"}</span>
            </div>
            <div className="c"><small>Average monthly payroll deduction</small><b className="num">{money(monthly)}</b><span>Across your active policies</span></div>
          </div>
        </div>
      </section>

      <section className="sec grow">
        <div className="in">
          <div className="gcard">
            <div>
              <h2>Your protection at a glance</h2>
              <p className="muted">You are covered in {c} of {AREAS.length} areas. Add the rest whenever it suits you.</p>
              <div className="meter" role="img" aria-label={`${c} of ${AREAS.length} areas covered`}><i style={{ width: `${AREAS.length ? (c / AREAS.length) * 100 : 0}%` }} /></div>
              <ul className="areas">{AREAS.map((a) => <li key={a} className={covered.has(a) ? "on" : ""}><Icon name={covered.has(a) ? "check" : "plus"} size={14} />{a}</li>)}</ul>
            </div>
            <div>
              <h3>Worth a look next</h3>
              <Nudges products={products.data ?? []} policies={list} />
            </div>
          </div>
        </div>
      </section>

      <section className="sec" id="how-it-works">
        <div className="in">
          <h2>How it works</h2>
          <div className="flow">
            {[["Login", "With your Packages employee credentials."], ["Explore", "See covers, limits and exclusions up front."], ["Select", "Pick a plan for yourself or your family."], ["Pay", "Payroll instalments or pay online."], ["Manage", "Wallet, renewals, claims, all in one place."]].map(([t, s], i) => (
              <div key={t}><span className="n">{i + 1}</span><b>{t}</b><span>{s}</span></div>
            ))}
          </div>
          <div className="paywrap">
            <div><Icon name="wallet" size={24} /><span><b>Pay from your salary</b>Monthly, quarterly or half-yearly through payroll.</span></div>
            <div><Icon name="percent" size={24} /><span><b>Zero commission</b>Employee rates on every purchase.</span></div>
            <div><Icon name="bell" size={24} /><span><b>Renewal reminders</b>Email before each renewal window.</span></div>
          </div>
        </div>
      </section>

      <section className="sec" id="catalogue">
        <div className="in">
          <h2>Cover available to you</h2>
          <p className="lead">Rates are set for Packages employees. Open any product to see what it covers, what it excludes and what it costs before you buy.</p>
          <ErrorBox>{products.error}</ErrorBox>
          <div className="filters" role="group" aria-label="Filter by company">
            {COMPANIES.map(([k, label]) => <button key={k} type="button" aria-pressed={company === k} onClick={() => setCompany(k)}>{label}</button>)}
          </div>
          {company !== "igi-securities" && (
            <div className="filters" role="group" aria-label="Filter products">
              {cats.map(([k, label]) => <button key={k} type="button" aria-pressed={activeFilter === k} onClick={() => setFilter(k)}>{label}</button>)}
            </div>
          )}
          {COMPANIES.slice(1).filter(([k]) => company === "all" || company === k).map(([k, label]) => {
            const items = k === "igi-securities" ? [] : shown.filter((p) => p.provider === k);
            const securities = k === "igi-securities" && (company === k || activeFilter === "all");
            if (!securities && items.length === 0) return null;
            return (
              <div key={k} className="company" role="group" aria-label={label}>
                <h3 className="company-h">{label}</h3>
                <div className="grid-p">{items.map((p) => <ProductCard key={p.id} p={p} />)}{securities && <SecuritiesCard />}</div>
              </div>
            );
          })}
        </div>
      </section>
      <Footer />
    </>
  );
}
