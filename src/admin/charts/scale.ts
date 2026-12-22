/** The top of a chart's axis and the lines below it: a round number at or just above the largest value, in up to four even steps. */
export function ticks(largest: number): number[] {
  if (largest <= 0) return [0];
  const rough = largest / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough && Number.isInteger(s)) ?? Math.ceil(rough));
  return Array.from({ length: Math.ceil(largest / step) + 1 }, (_, i) => i * step);
}
