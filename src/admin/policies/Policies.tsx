import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSession } from "../../shared/auth/AuthGate";
import { useLoad } from "../../shared/useLoad";
import { ErrorBox } from "../../shared/ui";
import { PageHead } from "../ui/PageHead";
import { Pager } from "../ui/Pager";
import { Segments } from "../ui/Segments";
import { statusLabel } from "../ui/Status";
import { PATHS, sidesOf } from "./history";
import type { PolicyRow, Side } from "./history";
import { PolicyTable } from "./PolicyTable";

type Found = { total: number; by_status: Record<string, number>; items: PolicyRow[] };
type Choices = { companies: { id: string; name: string }[]; products: { id: string; name: string }[] };
const PAGE = 50;
const TYPING_PAUSE = 300;
const STATUSES = ["active", "pending_number", "expired", "cancelled"];
/** The filters as they stand in the address of the page, and what the server calls them. */
const SENT: Record<string, string> = { q: "q", status: "status", company: "company_id", product: "product_id", dates: "date_kind", from: "date_from", to: "date_to" };

export function Policies() {
  const { me } = useSession();
  const sides = sidesOf(me.privileges);
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) ?? "";
  const side = sides.find((s) => s === get("side")) ?? sides[0];
  const offset = Number(get("offset")) || 0;
  const [text, setText] = useState(get("q"));

  /** Every filter lives in the address, so a search can be bookmarked and the Back button returns to it. */
  const change = (next: Record<string, string>) => setParams((now) => {
    const out = new URLSearchParams(now);
    out.delete("offset");
    for (const [k, v] of Object.entries(next)) if (v) out.set(k, v); else out.delete(k);
    return out;
  }, { replace: true });

  const typed = text.trim();
  const searched = get("q");
  useEffect(() => {
    if (typed === searched) return;
    const wait = setTimeout(() => change({ q: typed }), TYPING_PAUSE);
    return () => clearTimeout(wait);
  });

  const sent = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
  for (const [key, name] of Object.entries(SENT)) if (get(key)) sent.set(name, get(key));
  const { data, error } = useLoad<Found>(`${PATHS[side]}?${sent}`);
  const choices = useLoad<Choices>(`${PATHS[side]}/choices`);
  const all = data ? Object.values(data.by_status).reduce((a, b) => a + b, 0) : 0;
  const filtered = Object.keys(SENT).some((k) => k !== "status" && get(k));

  const pick = (key: "company" | "product", label: string, options: { id: string; name: string }[] | undefined) => (
    <div className="field">
      <label htmlFor={`pol-${key}`}>{label}</label>
      <select id={`pol-${key}`} value={get(key)} onChange={(e) => change({ [key]: e.target.value })}>
        <option value="">All</option>
        {options?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </div>
  );

  return (
    <>
      <PageHead title="Policies" intro="Every policy bought through the lounge, current and past.">
        {sides.length > 1 && (
          <Segments<Side> label="Whose policies" value={side} onChange={(s) => { setText(""); setParams({ side: s }); }}
            options={[{ value: "insurer", label: "My providers" }, { value: "employer", label: "My companies" }]} />
        )}
      </PageHead>
      <form className="searchbar" role="search" onSubmit={(e) => { e.preventDefault(); change({ q: typed }); }}>
        <div className="field wide">
          <label htmlFor="pol-q">Employee name, employee number or policy number</label>
          <input id="pol-q" type="search" maxLength={100} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        {(choices.data?.companies.length ?? 0) > 1 && pick("company", "Company", choices.data?.companies)}
        {pick("product", "Product", choices.data?.products)}
        <div className="field">
          <label htmlFor="pol-dates">Dates</label>
          <select id="pol-dates" value={get("dates") || "issued"} onChange={(e) => change({ dates: e.target.value === "issued" ? "" : e.target.value })}>
            <option value="issued">Issued</option><option value="starts">Cover starts</option><option value="ends">Cover ends</option>
          </select>
        </div>
        <div className="field"><label htmlFor="pol-from">From</label><input id="pol-from" type="date" max={get("to")} value={get("from")} onChange={(e) => change({ from: e.target.value })} /></div>
        <div className="field"><label htmlFor="pol-to">To</label><input id="pol-to" type="date" min={get("from")} value={get("to")} onChange={(e) => change({ to: e.target.value })} /></div>
        {filtered && <button type="button" className="linkish" onClick={() => { setText(""); change({ q: "", company: "", product: "", dates: "", from: "", to: "" }); }}>Clear filters</button>}
      </form>
      <ErrorBox>{error || choices.error}</ErrorBox>
      {data && (
        <>
          <Segments label="Status" value={get("status")} onChange={(status) => change({ status })}
            options={[{ value: "", label: "All", count: all }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s), count: data.by_status[s] ?? 0 }))]} />
          {data.items.length > 0 && <PolicyTable label="Policies" rows={data.items} query={sides.length > 1 ? `?side=${side}` : ""} />}
          <Pager total={data.total} offset={offset} size={PAGE} none="No policies match. Try fewer filters or part of a name."
            onMove={(to) => setParams((now) => { const out = new URLSearchParams(now); out.set("offset", String(to)); return out; })} />
        </>
      )}
    </>
  );
}
