import { describe, expect, it } from "vitest";
import { trendOf } from "@/lib/load";
import {
  fillGaps,
  momentum,
  growthPct,
  latestValue,
  medianGapDays,
  needsLog,
  normalizePeak,
  releasesPerMonth,
  periodSums,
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

describe("trendOf", () => {
  const days = [
    { t: "2026-12-04", v: 5 },
    { t: "2026-12-05", v: 7 },
    { t: "2026-12-06", v: 0 },
  ];
  it("drops a trailing 0 day npm has not counted yet", () => {
    expect(
      trendOf(days, { start: "2026-12-05", end: "2026-12-06", by: "day" }),
    ).toEqual([{ t: "2026-12-05", v: 7 }]);
  });
  it("keeps a 0 day that is not the last", () => {
    expect(
      trendOf([...days, { t: "2026-12-07", v: 1 }], {
        start: "2026-12-06",
        end: "2026-12-07",
        by: "day",
      }),
    ).toHaveLength(2);
  });
});

describe("momentum", () => {
  const weeks = (values: number[]) =>
    values.map((v, i) => ({ t: `w${String(i).padStart(3, "0")}`, v }));

  it("reads a flat series as Steady with zero growth", () => {
    const m = momentum(weeks(Array(104).fill(100)));
    expect(m).toMatchObject({ g4: 0, g13: 0, g52: 0, label: "Steady" });
    expect(m.accel).toBeCloseTo(0);
  });

  it("reads a recent jump as Rising fast and accelerating", () => {
    const m = momentum(weeks([...Array(100).fill(100), 150, 150, 150, 150]));
    expect(m.g4).toBe(50);
    expect(m.accel).toBeGreaterThan(0);
    expect(m.label).toBe("Rising fast");
  });

  it("reads a recent drop as Declining", () => {
    const m = momentum(weeks([...Array(100).fill(100), 70, 70, 70, 70]));
    expect(m.label).toBe("Declining");
  });

  it("reads a small dip as Cooling", () => {
    const m = momentum(weeks([...Array(100).fill(100), 94, 94, 94, 94]));
    expect(m.label).toBe("Cooling");
  });

  it("says nothing it cannot measure", () => {
    const m = momentum(weeks(Array(10).fill(100)));
    expect(m).toMatchObject({ g13: null, g52: null, accel: null });
    expect(m.label).toBe("Steady");
    expect(momentum(weeks([1, 2])).label).toBeNull();
  });
});

describe("periodSums", () => {
  const days = [
    { t: "2026-01-30", v: 1 },
    { t: "2026-01-31", v: 2 },
    { t: "2026-02-01", v: 3 },
    { t: "2027-01-01", v: 4 },
  ];
  it("sums by month, keeping partial months", () => {
    expect(periodSums(days, "month")).toEqual([
      { t: "2026-01", v: 3 },
      { t: "2026-02", v: 3 },
      { t: "2027-01", v: 4 },
    ]);
  });
  it("sums by year", () => {
    expect(periodSums(days, "year")).toEqual([
      { t: "2026", v: 6 },
      { t: "2027", v: 4 },
    ]);
  });
  it("leaves a period with a missing day unknown, not smaller", () => {
    expect(periodSums([...days, { t: "2027-01-02", v: null }], "year")).toEqual(
      [
        { t: "2026", v: 6 },
        { t: "2027", v: null },
      ],
    );
  });
  it("trendOf groups by the range's grain", () => {
    expect(
      trendOf(days, { start: "2026-01-01", end: "2027-12-31", by: "year" }),
    ).toEqual([
      { t: "2026", v: 6 },
      { t: "2027", v: 4 },
    ]);
  });
});
