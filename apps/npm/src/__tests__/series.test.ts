import { describe, expect, it } from "vitest";
import {
  fillGaps,
  growthPct,
  latestValue,
  medianGapDays,
  needsLog,
  normalizePeak,
  releasesPerMonth,
  sumSeries,
  weeklyRows,
  weeklySums,
} from "../lib/series";

const week = (start: string, v: number | null) =>
  Array.from({ length: 7 }, (_, i) => ({
    t: new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000)
      .toISOString()
      .slice(0, 10),
    v,
  }));

describe("series", () => {
  it("fills missing days with null, never 0", () => {
    const out = fillGaps(
      [
        { day: "2026-01-01", downloads: 5 },
        { day: "2026-01-03", downloads: 7 },
      ],
      "2026-01-01",
      "2026-01-03",
    );
    expect(out.map((p) => p.v)).toEqual([5, null, 7]);
  });
  it("drops partial weeks and nulls weeks with a missing day", () => {
    const days = [
      ...week("2026-11-02", 1).slice(3),
      ...week("2026-11-09", 2),
      ...week("2026-11-16", 1),
    ];
    days[10] = { ...days[10], v: null };
    const out = weeklySums(days);
    expect(out).toEqual([
      { t: "2026-11-09", v: null },
      { t: "2026-11-16", v: 7 },
    ]);
  });
  it("sums series, keeping null only where nothing is known", () => {
    const a = [
      { t: "d1", v: 1 },
      { t: "d2", v: null },
    ];
    const b = [
      { t: "d1", v: 2 },
      { t: "d2", v: null },
    ];
    expect(sumSeries([a, b])).toEqual([
      { t: "d1", v: 3 },
      { t: "d2", v: null },
    ]);
  });
  it("computes growth over 4-week windows", () => {
    const weekly = [1, 1, 1, 1, 2, 2, 2, 2].map((v, i) => ({ t: `w${i}`, v }));
    expect(growthPct(weekly)).toBe(100);
    expect(growthPct(weekly.slice(2))).toBeNull();
    expect(growthPct(weekly.map((p) => ({ ...p, v: 0 })))).toBeNull();
    expect(
      growthPct(weekly.map((p, i) => (i === 3 ? { ...p, v: null } : p))),
    ).toBeNull();
  });
  it("latestValue skips trailing nulls", () => {
    expect(
      latestValue([
        { t: "a", v: 3 },
        { t: "b", v: null },
      ]),
    ).toBe(3);
    expect(latestValue([])).toBeNull();
  });
  it("normalizes to percent of peak", () => {
    expect(
      normalizePeak([
        { t: "a", v: 50 },
        { t: "b", v: 100 },
        { t: "c", v: null },
      ]).map((p) => p.v),
    ).toEqual([50, 100, null]);
    expect(normalizePeak([{ t: "a", v: 0 }]).map((p) => p.v)).toEqual([null]);
  });
  it("switches to log past a 100x spread", () => {
    const small = [{ t: "a", v: 10 }];
    const big = [{ t: "a", v: 1001 }];
    expect(needsLog([small, big])).toBe(true);
    expect(needsLog([small, [{ t: "a", v: 1000 }]])).toBe(false);
    expect(needsLog([[{ t: "a", v: null }]])).toBe(false);
  });
  it("builds one row per week with a column per package", () => {
    const rows = weeklyRows([
      { label: "a", points: [{ t: "w1", v: 1 }] },
      { label: "b", points: [{ t: "w2", v: 2 }] },
    ]);
    expect(rows).toEqual([
      { week: "w1", a: 1, b: null },
      { week: "w2", a: null, b: 2 },
    ]);
  });
  it("counts releases per month and the median gap", () => {
    const times = {
      created: "2020-01-01T00:00:00Z",
      modified: "2026-12-01T00:00:00Z",
      "1.0.0": "2026-11-01T00:00:00Z",
      "1.0.1": "2026-11-03T00:00:00Z",
      "1.1.0": "2026-12-01T00:00:00Z",
    };
    const out = releasesPerMonth(times, new Date("2026-12-06T00:00:00Z"), 2);
    expect(out).toEqual([
      { t: "2026-11-01", v: 2 },
      { t: "2026-12-01", v: 1 },
    ]);
    expect(medianGapDays(times)).toBe(15);
    expect(
      medianGapDays({ created: "x", "1.0.0": "2026-11-01T00:00:00Z" }),
    ).toBeNull();
  });
});
