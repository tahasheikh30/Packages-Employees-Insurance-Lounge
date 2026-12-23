import { ChartPanel } from "./ChartPanel";

type Bar = { name: string; value: number; of?: number };
type Props = { title: string; note?: string; empty: string; head: [string, string] | [string, string, string]; bars: Bar[] };

/** Named amounts, longest first. With `of`, each bar shows how much of its own whole is filled, and the share. */
export function RankedBars({ title, note, empty, head, bars }: Props) {
  const longest = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ChartPanel title={title} note={note} empty={bars.length === 0 && empty} head={head}
      rows={bars.map((b) => (b.of === undefined ? [b.name, b.value] : [b.name, b.value, b.of]))}>
      <dl className="bars">
        {bars.map((b) => {
          const share = b.of === undefined ? b.value / longest : b.value / Math.max(1, b.of);
          return (
            <div key={b.name}>
              <dt>{b.name}</dt>
              <dd className={b.of === undefined ? undefined : "filled"}><i style={{ width: `${share * 100}%` }} /></dd>
              <dd className="num">{b.of === undefined ? b.value : `${b.value} of ${b.of}`}</dd>
            </div>
          );
        })}
      </dl>
    </ChartPanel>
  );
}
