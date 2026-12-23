import { useState } from "react";
import type { ReactNode } from "react";

export type Series = { name: string; tone: "low" | "mid" | "high" | "bad" };

type Props = { title: string; note?: string; series?: Series[]; wide?: boolean; empty: string | false; head: string[]; rows: (string | number)[][]; children: ReactNode };

/** A titled chart with its key, and the same figures as a table for anyone who cannot or would rather not read the drawing. */
export function ChartPanel({ title, note, series = [], wide = false, empty, head, rows, children }: Props) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={wide ? "panel wide" : "panel"} aria-label={title}>
      <div className="panel-head">
        <h2>{title}</h2>
        {!empty && <button type="button" className="linkish" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>{asTable ? "Show the chart" : "Show as a table"}</button>}
      </div>
      {note && <p className="hint">{note}</p>}
      {empty ? <p className="panel-empty">{empty}</p> : asTable ? (
        <div className="panel-table">
          <table>
            <thead><tr>{head.map((h, i) => <th key={h} className={i ? "r" : undefined}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((v, i) => <td key={head[i]} className={i ? "r num" : undefined}>{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <>
          {series.length > 1 && <ul className="key">{series.map((s) => <li key={s.name} className={`t-${s.tone}`}>{s.name}</li>)}</ul>}
          {children}
        </>
      )}
    </section>
  );
}
