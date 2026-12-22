import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { useSession } from "../../shared/auth/AuthGate";
import { day, money, words } from "../../shared/format";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import type { Options, PlanRecord, ProductRecord } from "../catalogue/model";
import { IconPicker } from "./Catalogue";
import { TableFrame } from "../ui/TableFrame";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";

const BACK = { to: "/catalogue", label: "Catalogue" };
const say = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong.");

function Details({ product, options, manage, onSaved }: { product: ProductRecord; options: Options; manage: boolean; onSaved: () => void }) {
  const [name, setName] = useState(product.name);
  const [category, setCategory] = useState(product.category);
  const [icon, setIcon] = useState(product.icon ?? "shield");
  const [description, setDescription] = useState(product.description ?? "");
  const [onSale, setOnSale] = useState(product.is_active);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem(""); setDone("");
    try {
      await api(`/api/underwriting/products/${product.id}`, {
        method: "PATCH", body: { name: name.trim(), category, icon, description: description.trim() || null, is_active: onSale },
      });
      setDone("Saved."); onSaved();
    } catch (err) { setProblem(say(err)); }
  }
  return (
    <form className="cat-section stack" onSubmit={save} aria-labelledby="pd-h">
      <h2 id="pd-h">Product details</h2>
      <ErrorBox>{problem}</ErrorBox>
      <Notice>{done}</Notice>
      <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} disabled={!manage} required maxLength={120} />
      <div className="field">
        <label htmlFor="pd-cat">Category</label>
        <select id="pd-cat" value={category} onChange={(e) => setCategory(e.target.value)} disabled={!manage}>
          {!options.categories.some((c) => c.code === product.category) && <option value={product.category}>{words(product.category)} (retired)</option>}
          {options.categories.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
      </div>
      <IconPicker id="pd-icon" icons={options.icons} value={icon} onChange={setIcon} />
      <div className="field">
        <label htmlFor="pd-desc">Description for employees</label>
        <textarea id="pd-desc" rows={2} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} disabled={!manage} />
      </div>
      <label className="check"><input type="checkbox" checked={onSale} onChange={(e) => setOnSale(e.target.checked)} disabled={!manage} /> On sale to employees</label>
      {manage && <div><button className="btn pri">Save product</button></div>}
    </form>
  );
}

function Discount({ product, manage, onSaved }: { product: ProductRecord; manage: boolean; onSaved: () => void }) {
  const [percent, setPercent] = useState(String(Number(product.discount_percent)));
  const [from, setFrom] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem(""); setDone("");
    try {
      await api(`/api/underwriting/products/${product.id}/discount`, { method: "PUT", body: { percent: percent.trim(), ...(from ? { effective_from: from } : {}) } });
      setDone(from ? `Saved. It starts on ${day(from)}.` : "Saved. It applies from today."); onSaved();
    } catch (err) { setProblem(say(err)); }
  }
  return (
    <form className="cat-section stack" onSubmit={save} aria-labelledby="disc-h">
      <h2 id="disc-h">Employee discount</h2>
      <p className="hint">Taken off the premium of every plan of this product. Currently {Number(product.discount_percent)}%.</p>
      <ErrorBox>{problem}</ErrorBox>
      <Notice>{done}</Notice>
      <Field label="Discount (%)" type="number" min={0} max={100} step="0.01" value={percent} onChange={(e) => setPercent(e.target.value)} disabled={!manage} required />
      <Field label="Starts on" type="date" value={from} onChange={(e) => setFrom(e.target.value)} disabled={!manage} hint="Leave empty to start today. It cannot start in the past." />
      {manage && <div><button className="btn pri">Save discount</button></div>}
    </form>
  );
}

export function ProductPage() {
  const { id } = useParams();
  const { can } = useSession();
  const products = useLoad<ProductRecord[]>("/api/underwriting/products");
  const plans = useLoad<PlanRecord[]>(`/api/underwriting/plans?product_id=${id}`);
  const options = useLoad<Options>("/api/underwriting/options");
  const product = products.data?.find((p) => p.id === id);
  const error = products.error || plans.error || options.error;

  if (!product || !options.data) {
    return <><PageHead title="Product" back={BACK} /><ErrorBox>{error}</ErrorBox>{!error && products.data && <p>This product is not in your catalogue.</p>}</>;
  }
  const method = options.data.strategies.find((s) => s.name === product.pricing_strategy);
  const manage = can("plan.manage", product.provider_id);
  return (
    <>
      <PageHead title={product.name} back={BACK}
        intro={<><Status value={product.is_active ? "on_sale" : "off"} label={product.is_active ? "On sale" : "Off sale"} /> {product.provider_name}, priced as: {method?.label ?? words(product.pricing_strategy)}</>} />

      <section className="cat-section" aria-labelledby="plans-h">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 id="plans-h">Plans</h2>
          {manage && <Link className="btn pri" to={`/catalogue/${product.id}/plans/new`}>Add a plan</Link>}
        </div>
        {plans.data && plans.data.length === 0 && <p>No plans yet. Employees cannot see this product until a plan with rates is on sale.</p>}
        {plans.data && plans.data.length > 0 && (
          <TableFrame label="Plans">
            <thead><tr><th>Plan</th><th>Code</th><th>Status</th><th className="r">Rates</th><th className="r">Sum insured</th></tr></thead>
            <tbody>
              {plans.data.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/catalogue/${product.id}/plans/${p.id}`}>{p.name}</Link></td>
                  <td>{p.code}</td>
                  <td><Status value={p.is_active ? "on_sale" : "off"} label={p.is_active ? "On sale" : `Retired${p.effective_to ? ` ${day(p.effective_to)}` : ""}`} /></td>
                  <td className="r num">{p.rates.length}</td>
                  <td className="r num">{p.sum_insured ? money(p.sum_insured) : "None"}</td>
                </tr>
              ))}
            </tbody>
          </TableFrame>
        )}
      </section>

      <Details key={product.id} product={product} options={options.data} manage={manage} onSaved={products.reload} />
      <Discount key={product.id} product={product} manage={can("discount.manage", product.provider_id)} onSaved={products.reload} />
    </>
  );
}
