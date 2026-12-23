import { describe, expect, it } from "vitest";
import { ticks } from "./scale";

describe("the axis of a chart", () => {
  it.each([
    [0, [0]], [1, [0, 1]], [3, [0, 1, 2, 3]], [7, [0, 2, 4, 6, 8]], [41, [0, 20, 40, 60]], [96_000, [0, 25_000, 50_000, 75_000, 100_000]],
  ])("for a largest value of %i has whole, even steps that cover it", (largest, expected) => {
    expect(ticks(largest)).toEqual(expected);
  });
});
