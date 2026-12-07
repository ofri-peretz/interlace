import { describe, expect, it } from "vitest";
import { badgeMarkdown, readmeBadges } from "@/lib/badges";

describe("readmeBadges", () => {
  const today = new Date("2026-12-07T00:00:00Z");

  it("links shields.io size and download badges to the package page", () => {
    const [min, gzip, dw] = readmeBadges("@scope/pkg", null, today);
    expect(min.src).toBe("https://img.shields.io/bundlephobia/min/@scope/pkg");
    expect(gzip.src).toBe(
      "https://img.shields.io/bundlephobia/minzip/@scope/pkg",
    );
    expect(dw.src).toBe("https://img.shields.io/npm/dw/@scope/pkg");
    expect(min.href).toBe(
      "https://npm.interlace.tools/package?name=%40scope%2Fpkg",
    );
  });

  it("omits the momentum badge without a trend", () => {
    expect(readmeBadges("react", null, today)).toHaveLength(3);
  });

  it("escapes the dated momentum badge for shields", () => {
    const b = readmeBadges(
      "react",
      { label: "Rising fast", g4: 24.9 },
      today,
    )[3];
    expect(b.src).toBe(
      "https://img.shields.io/badge/momentum_Dec_2026-Rising_fast_%2B24.9%25-brightgreen",
    );
    expect(badgeMarkdown(b)).toBe(`[![${b.label}](${b.src})](${b.href})`);
  });
});
