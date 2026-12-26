import { useState } from "react";
import type { FormEvent } from "react";
import { api, errorText } from "../../shared/api";
import { Icon } from "../../shared/Icon";
import { SAFE_PATH, setCustomIcons } from "../../shared/customIcons";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox, Field, Notice } from "../../shared/ui";
import type { Category, IconOption } from "../catalogue/model";
import { PageHead } from "../ui/PageHead";

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

function CategoryRow({ c, onSaved }: { c: Category; onSaved: (message: string) => void }) {
  const [label, setLabel] = useState(c.label);
  const [chip, setChip] = useState(c.chip);
  const [order, setOrder] = useState(String(c.sort_order));
  const [active, setActive] = useState(c.is_active);
  const [problem, setProblem] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try {
      await api(`/api/admin/catalogue/categories/${c.code}`, { method: "PATCH", body: { label, chip, sort_order: Number(order), is_active: active } });
      onSaved(`${label} saved.`);
    } catch (err) { setProblem(errorText(err)); }
  }
  return (
    <form className="edit-line cat-line" onSubmit={save} aria-label={`Category ${c.code}`}>
      <Field label={`Name of ${c.code}`} value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={40} />
      <Field label={`Filter chip of ${c.code}`} value={chip} onChange={(e) => setChip(e.target.value)} required maxLength={40} />
      <Field label={`Order of ${c.code}`} type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} required />
      <label className="check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> In use</label>
      <button className="btn ghost sm" aria-label={`Save ${c.code}`}>Save</button>
      <ErrorBox>{problem}</ErrorBox>
    </form>
  );
}

function Categories({ onChanged }: { onChanged: (message: string) => void }) {
  const list = useLoad<Category[]>("/api/admin/catalogue/categories");
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [chip, setChip] = useState("");
  const [problem, setProblem] = useState("");
  const [rev, setRev] = useState(0);
  async function add(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try {
      await api("/api/admin/catalogue/categories", { method: "POST", body: { code: code || slug(label), label, chip: chip || label, sort_order: (list.data?.length ?? 0) * 10 + 10 } });
      setCode(""); setLabel(""); setChip(""); setRev(rev + 1); list.reload();
      onChanged(`${label} added.`);
    } catch (err) { setProblem(errorText(err)); }
  }
  return (
    <section className="cat-section lists" aria-labelledby="cats-h">
      <h2 id="cats-h">Categories</h2>
      <p className="hint">
        Employees filter products by the filter chip. Categories that share a chip are listed together, for example Home and Travel under Home and travel.
        A category in use by products cannot be deleted, only taken out of use.
      </p>
      <ErrorBox>{list.error}</ErrorBox>
      {list.data && (
        <div className="edit-lines">
          <div className="edit-names cat-line" aria-hidden="true"><span>Name</span><span>Filter chip</span><span>Order</span><span>Status</span></div>
          {list.data.map((c) => <CategoryRow key={`${c.code}-${rev}`} c={c} onSaved={(m) => { list.reload(); onChanged(m); }} />)}
        </div>
      )}
      <form className="plan-sec" onSubmit={add} aria-label="Add a category">
        <h3>Add a category</h3>
        <ErrorBox>{problem}</ErrorBox>
        <div className="cols">
          <Field label="New category name" value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={40} />
          <Field label="New category code" value={code} onChange={(e) => setCode(e.target.value)} placeholder={slug(label)} hint="Lowercase letters, digits and dashes. It cannot be changed later. Leave empty to use the name." />
          <Field label="New category filter chip" value={chip} onChange={(e) => setChip(e.target.value)} placeholder={label} hint="Leave empty to use the name." maxLength={40} />
        </div>
        <div><button className="btn pri">Add category</button></div>
      </form>
    </section>
  );
}

function Drawing({ path }: { path: string }) {
  const ok = SAFE_PATH.test(path.trim());
  return (
    <span className="ptile" aria-hidden="true">
      <svg className="ic" width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {ok && <path d={path.trim()} />}
      </svg>
    </span>
  );
}

type AddedIcon = IconOption & { path: string };

function IconRow({ i, onSaved, onGone }: { i: AddedIcon; onSaved: (message: string) => void; onGone: (message: string) => void }) {
  const [label, setLabel] = useState(i.label);
  const [path, setPath] = useState(i.path);
  const [problem, setProblem] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try { await api(`/api/admin/catalogue/icons/${i.code}`, { method: "PUT", body: { label, path } }); onSaved(`${label} saved.`); } catch (err) { setProblem(errorText(err)); }
  }
  async function remove() {
    setProblem("");
    try { await api(`/api/admin/catalogue/icons/${i.code}`, { method: "DELETE" }); onGone(`${i.label} removed.`); } catch (err) { setProblem(errorText(err)); }
  }
  return (
    <form className="edit-line icon-line" onSubmit={save} aria-label={`Icon ${i.code}`}>
      <Drawing path={path} />
      <Field label={`Name of ${i.code}`} value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={40} />
      <Field label={`Drawing of ${i.code}`} value={path} onChange={(e) => setPath(e.target.value)} required />
      <div className="edit-actions">
        <button className="btn ghost sm" aria-label={`Save ${i.code}`}>Save</button>
        <button type="button" className="btn ghost sm" aria-label={`Remove ${i.code}`} onClick={() => void remove()}>Remove</button>
      </div>
      <ErrorBox>{problem}</ErrorBox>
    </form>
  );
}

function Icons({ onChanged }: { onChanged: (message: string) => void }) {
  const list = useLoad<IconOption[]>("/api/admin/catalogue/icons");
  const [label, setLabel] = useState("");
  const [code, setCode] = useState("");
  const [path, setPath] = useState("");
  const [problem, setProblem] = useState("");
  const builtIn = list.data?.filter((i) => i.path === null) ?? [];
  const added = list.data?.filter((i): i is AddedIcon => i.path !== null) ?? [];
  const refresh = (message: string) => {
    list.reload();
    // Every screen draws icons from this one registry, so the change shows straight away.
    api<Record<string, string>>("/api/catalogue/icons").then(setCustomIcons).catch(() => undefined);
    onChanged(message);
  };
  async function add(e: FormEvent) {
    e.preventDefault();
    setProblem("");
    try {
      await api("/api/admin/catalogue/icons", { method: "POST", body: { code: code || slug(label), label, path: path.trim() } });
      setLabel(""); setCode(""); setPath("");
      refresh(`${label} added.`);
    } catch (err) { setProblem(errorText(err)); }
  }
  return (
    <section className="cat-section lists" aria-labelledby="icons-h">
      <h2 id="icons-h">Icons</h2>
      <p className="hint">
        The built-in icons are always available. To add another, paste the path data of an outline icon drawn on a 24 by 24 grid,
        the d value of an SVG path, for example from an icon library whose licence allows it. Scripts and anything but path data are refused.
      </p>
      <ErrorBox>{list.error}</ErrorBox>
      {builtIn.length > 0 && (
        <div>
          <h3>Built-in icons</h3>
          <ul className="icon-grid">
            {builtIn.map((i) => <li key={i.code} className="icon-pick"><span className="ptile"><Icon name={i.code} size={22} /></span>{i.label}</li>)}
          </ul>
        </div>
      )}
      {added.length > 0 && (
        <div>
          <h3>Added icons</h3>
          <div className="edit-lines">
            <div className="edit-names icon-line" aria-hidden="true"><span>Icon</span><span>Name</span><span>Drawing</span></div>
            {added.map((i) => <IconRow key={`${i.code}-${i.path}`} i={i} onSaved={refresh} onGone={refresh} />)}
          </div>
        </div>
      )}
      <form className="plan-sec" onSubmit={add} aria-label="Add an icon">
        <h3>Add an icon</h3>
        <ErrorBox>{problem}</ErrorBox>
        <div className="cols">
          <Field label="New icon name" value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={40} />
          <Field label="New icon code" value={code} onChange={(e) => setCode(e.target.value)} placeholder={slug(label)} hint="Leave empty to use the name." />
        </div>
        <div className="field">
          <label htmlFor="ic-path">New icon drawing</label>
          <div className="icon-pick icon-draw">
            <Drawing path={path} />
            <textarea id="ic-path" rows={3} value={path} onChange={(e) => setPath(e.target.value)} required placeholder="M12 3 L4 7 V12 C4 17 8 20 12 21 C16 20 20 17 20 12 V7 Z" />
          </div>
          <span className="hint">{path && !SAFE_PATH.test(path.trim()) ? "This is not plain path data yet, so it cannot be previewed." : "The preview on the left shows the drawing."}</span>
        </div>
        <div><button className="btn pri">Add icon</button></div>
      </form>
    </section>
  );
}

export function CatalogueSettings() {
  const [notice, setNotice] = useState("");
  return (
    <>
      <PageHead title="Categories and icons" intro="These lists are shared by every company. Underwriters pick from them when adding or editing a product." />
      <Notice>{notice}</Notice>
      <Categories onChanged={setNotice} />
      <Icons onChanged={setNotice} />
    </>
  );
}
