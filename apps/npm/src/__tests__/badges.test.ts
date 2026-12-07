import { describe, expect, it } from "vitest";
import { badgeMarkdown, readmeBadges } from "@/lib/badges";

describe("readmeBadges", () => {
  const today = new Date("2026-12-07T00:00:00Z");
  const bundle = { version: "1.0.0-rc_1", size: 8000, gzip: 3072 };

  it("pins size badges to the version and links every badge to the package page", () => {
    const [min, gzip, dw] = readmeBadges("@scope/pkg", bundle, null, today);
    expect(min.src).toBe(
      "https://img.shields.io/badge/min_1.0.0--rc__1-7.8_kB-blue",
    );
    expect(gzip.src).toBe(
      "https://img.shields.io/badge/minzip_1.0.0--rc__1-3.0_kB-blue",
    );
    expect(dw.src).toBe("https://img.shields.io/npm/dw/@scope/pkg");
    expect(min.href).toBe(
      "https://npm.interlace.tools/package?name=%40scope%2Fpkg",
    );
  });

  it("keeps only the downloads badge without bundle or trend data", () => {
    expect(
      readmeBadges("react", null, null, today).map((b) => b.label),
    ).toEqual(["Weekly downloads"]);
  });

  it("escapes the dated momentum badge for shields", () => {
    const b = readmeBadges(
      "react",
      null,
      { label: "Rising fast", g4: 24.9 },
      today,
    )[1];
    expect(b.src).toBe(
      "https://img.shields.io/badge/momentum_Dec_2026-Rising_fast_%2B24.9%25-brightgreen",
    );
    expect(badgeMarkdown(b)).toBe(`[![${b.label}](${b.src})](${b.href})`);
  });
});
