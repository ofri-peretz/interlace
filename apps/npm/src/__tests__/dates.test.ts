import { describe, expect, it } from "vitest";
import {
  spanOf,
  addDays,
  addMonths,
  splitRange,
  weekStart,
  isDaily,
  windowStart,
  yesterday,
} from "../lib/dates";

describe("dates", () => {
  it("clamps month arithmetic to the shorter month", () => {
    expect(addMonths("2024-08-31", 6)).toBe("2025-02-28");
  });
  it("yesterday is UTC", () => {
    expect(yesterday(new Date("2026-12-06T00:30:00Z"))).toBe("2026-12-05");
  });
  it("splits long ranges into contiguous chunks of at most 18 months", () => {
    const ranges = splitRange("2015-01-10", "2026-12-05");
    expect(ranges[0].start).toBe("2015-01-10");
    expect(ranges.at(-1)!.end).toBe("2026-12-05");
    for (let i = 1; i < ranges.length; i++) {
      expect(ranges[i].start).toBe(addDays(ranges[i - 1].end, 1));
    }
    for (const r of ranges) expect(r.end >= r.start).toBe(true);
  });
  it("keeps a short range whole", () => {
    expect(splitRange("2026-01-01", "2026-02-01")).toEqual([
      { start: "2026-01-01", end: "2026-02-01" },
    ]);
  });
  it("finds the Monday of a week", () => {
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
  });
  it("window starts never precede the npm epoch", () => {
    expect(windowStart("2026-12-05", "all")).toBe("2015-01-10");
    expect(windowStart("2015-06-01", "3y")).toBe("2015-01-10");
    expect(windowStart("2026-12-05", "1y")).toBe("2025-12-06");
    expect(windowStart("2026-12-05", "1w")).toBe("2026-11-29");
    expect(windowStart("2026-12-05", "1m")).toBe("2026-11-06");
    expect(windowStart("2026-12-05", "3m")).toBe("2026-09-06");
    expect(windowStart("2026-12-05", "6m")).toBe("2026-06-06");
  });

  it("draws short windows as days and long ones as weeks", () => {
    expect(["1w", "1m", "3m"].every((w) => isDaily(w as "1w"))).toBe(true);
    expect(["6m", "1y", "3y", "all"].some((w) => isDaily(w as "6m"))).toBe(
      false,
    );
  });
});

describe("spanOf", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const label = (w: string) => `preset ${w}`;
  it("a preset ends yesterday; an unknown one falls back to a year", () => {
    expect(spanOf("1m", null, null, now, label)).toMatchObject({
      end: "2026-12-06",
      daily: true,
      window: "1m",
      label: "preset 1m",
    });
    expect(spanOf("nope", null, null, now, label)).toMatchObject({
      window: "1y",
      daily: false,
    });
  });
  it("custom days win, sort, clamp, and turn weekly past 100 days", () => {
    expect(spanOf("1m", "2026-12-31", "2026-11-01", now, label)).toEqual({
      start: "2026-11-01",
      end: "2026-12-06",
      daily: true,
      label: "2026-11-01 to 2026-12-06",
      window: null,
    });
    expect(spanOf(null, "2001-01-01", "2026-01-01", now, label)).toMatchObject({
      start: "2015-01-10",
      daily: false,
    });
  });
  it("ignores malformed days", () => {
    expect(spanOf("3m", "2026-13-45", "x", now, label).window).toBe("3m");
    expect(spanOf("3m", "2026-02-01", null, now, label).window).toBe("3m");
  });
});
