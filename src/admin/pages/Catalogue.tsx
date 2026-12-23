import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../../shared/api";
import { words } from "../../shared/format";
import { Icon } from "../../shared/Icon";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field } from "../../shared/ui";
import type { IconOption, Options, PlanRecord, ProductRecord } from "../catalogue/model";
import { TableFrame } from "../ui/TableFrame";
import { PageHead } from "../ui/PageHead";
import { Status } from "../ui/Status";

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

function AddProduct({ options }: { options: Options }) {
  const navigate = useNavigate();
  const [provider, setProvider] = useState(options.providers.length === 1 ? options.providers[0].id : "");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeEdited, setCodeEdited] = useState(false);
  const [category, setCategory] = useState("");
  const [strategy, setStrategy] = useState("");
  const [icon, setIcon] = useState("shield");
  const [description, setDescription] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const method = options.strategies.find((s) => s.name === strategy);

  async function add(e: FormEvent) {
    e.preventDefault();
    setProblem(""); setBusy(true);
    try {
      const made = await api<ProductRecord>("/api/underwriting/products", {
        method: "POST",
        body: { provider_id: provider, code: code.trim(), name: name.trim(), category, pricing_strategy: strategy, icon, description: description.trim() || null },
      });
      navigate(`/catalogue/${made.id}`);
    } catch (err) { setProblem(err instanceof ApiError ? err.message : "Something went wrong."); } finally { setBusy(false); }
  }

  return (
    <form className="cat-section stack" onSubmit={add} aria-labelledby="add-product">
      <h2 id="add-product">Add a product</h2>
      <p className="hint">A product appears to employees once it has a plan with rates. You add plans on the next screen.</p>
      <ErrorBox>{problem}</ErrorBox>
      <div className="field">
        <label htmlFor="np-provider">Company</label>
        <select id="np-provider" value={provider} onChange={(e) => setProvider(e.target.value)} required>
          <option value="">Choose</option>
          {options.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <Field label="Name" value={name} required maxLength={120}
        onChange={(e) => { setName(e.target.value); if (!codeEdited) setCode(slug(e.target.value)); }} />
      <Field label="Code" value={code} required hint="Lowercase letters, digits and dashes. It cannot be changed later."
        onChange={(e) => { setCode(e.target.value); setCodeEdited(true); }} />
      <div className="field">
        <label htmlFor="np-category">Category</label>
        <select id="np-category" value={category} onChange={(e) => setCategory(e.target.value)} required>
          <option value="">Choose</option>
          {options.categories.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="np-strategy">How it is priced</label>
        <select id="np-strategy" value={strategy} onChange={(e) => setStrategy(e.target.value)} aria-describedby="np-strategy-h" required>
          <option value="">Choose</option>
          {options.strategies.map((s) => <option key={s.name} value={s.name}>{s.label}</option>)}
        </select>
        <span id="np-strategy-h" className="hint">{method ? `${method.summary} This cannot be changed later.` : "Choose the way the premium is worked out."}</span>
      </div>
      <IconPicker id="np-icon" icons={options.icons} value={icon} onChange={setIcon} />
      <div className="field">
        <label htmlFor="np-desc">Description for employees</label>
        <textarea id="np-desc" rows={2} maxLength={400} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div><button className="btn pri" disabled={busy}>Add product</button></div>
    </form>
  );
}

export function IconPicker({ id, icons, value, onChange }: { id: string; icons: IconOption[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>Icon</label>
      <div className="icon-pick">
        <span className="ptile" aria-hidden="true"><Icon name={value} size={22} /></span>
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {icons.map((i) => <option key={i.code} value={i.code}>{i.label}</option>)}
        </select>
      </div>
    </div>
  );
}

export function Catalogue() {
  const products = useLoad<ProductRecord[]>("/api/underwriting/products");
  const plans = useLoad<PlanRecord[]>("/api/underwriting/plans");
  const options = useLoad<Options>("/api/underwriting/options");
  const onSale = (id: string) => plans.data?.filter((p) => p.product_id === id && p.is_active).length ?? 0;
  const method = (name: string) => options.data?.strategies.find((s) => s.name === name)?.label ?? words(name);

  return (
    <>
      <PageHead title="Catalogue" intro="Products, their plans, rates and the employee discount. Employees see a product once it has a plan on sale." />
      <ErrorBox>{products.error || plans.error || options.error}</ErrorBox>
      {products.data && products.data.length === 0 && <p>No products yet for your companies.</p>}
      {products.data && products.data.length > 0 && (
        <TableFrame label="Products">
          <thead><tr><th>Product</th><th>Company</th><th>Category</th><th>Priced by</th><th>Status</th><th className="r">Plans on sale</th><th className="r">Discount</th></tr></thead>
          <tbody>
            {products.data.map((p) => (
              <tr key={p.id}>
                <td><Link to={`/catalogue/${p.id}`}>{p.name}</Link></td>
                <td>{p.provider_name}</td>
                <td>{words(p.category)}</td>
                <td>{method(p.pricing_strategy)}</td>
                <td><Status value={p.is_active ? "on_sale" : "off"} label={p.is_active ? "On sale" : "Off sale"} /></td>
                <td className="r num">{plans.data ? onSale(p.id) : ""}</td>
                <td className="r num">{Number(p.discount_percent)}%</td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
      {options.data && options.data.providers.length > 0 && <AddProduct options={options.data} />}
    </>
  );
}
