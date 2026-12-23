import { shortNumber } from "../../shared/format";
import { ChartPanel } from "./ChartPanel";
import type { Series } from "./ChartPanel";
import { ticks } from "./scale";

type Month = { month: string; values: number[] };
type Props = { title: string; note?: string; empty: string; series: Series[]; months: Month[]; stacked?: boolean; wide?: boolean; format?: (n: number) => string };

const name = (month: string, options: Intl.DateTimeFormatOptions) => new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", options);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** One group of columns per month: side by side to compare the series, or stacked when they add up to a whole. */
export function MonthColumns({ title, note, empty, series, months, stacked = false, wide, format = String }: Props) {
  const tallest = Math.max(0, ...months.map((m) => (stacked ? sum(m.values) : Math.max(...m.values))));
  const lines = ticks(tallest);
  const top = lines[lines.length - 1];
  return (
    <ChartPanel title={title} note={note} series={series} wide={wide} empty={tallest === 0 && empty}
      head={["Month", ...series.map((s) => s.name)]}
      rows={months.map((m) => [name(m.month, { month: "short", year: "numeric" }), ...m.values.map(format)])}>
      <div className="cols-chart" aria-hidden="true">
        <div className="cols-axis">{lines.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{shortNumber(t)}</span>)}</div>
        <div className={stacked ? "cols-plot stacked" : "cols-plot"}>
          {lines.map((t) => <hr key={t} style={{ bottom: `${(t / top) * 100}%` }} />)}
          {months.map((m) => (
            <div className="cols-month" key={m.month}>
              <div className="cols-bars">
                {m.values.map((v, i) => v > 0 && <i key={series[i].name} className={`t-${series[i].tone}`} style={{ height: `${(v / top) * 100}%` }} />)}
              </div>
              <span className="cols-label">{name(m.month, { month: "short" })}</span>
              <div className="tip">
                <b>{name(m.month, { month: "long", year: "numeric" })}</b>
                {series.map((s, i) => <span key={s.name} className={`t-${s.tone}`}>{s.name}<em>{format(m.values[i])}</em></span>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ChartPanel>
  );
}
