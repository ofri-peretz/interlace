import { describe, expect, it } from "vitest";
import { podium } from "@/components/compare-view";
import type { PackageFacts } from "@/lib/load";

const pkg = (name: string, gzip: number | null) =>
  ({
    name,
    bundle:
      gzip == null
        ? { ok: false, reason: "x" }
        : { ok: true, value: { gzip, size: gzip } },
  }) as unknown as PackageFacts;
const m = {
  label: "Smallest",
  of: (p: PackageFacts) => (p.bundle.ok ? p.bundle.value.gzip : null),
  low: true,
  fmt: String,
};

describe("podium", () => {
  it("ranks low-wins metrics ascending and skips missing numbers", () => {
    const { first, second } = podium(
      [pkg("a", 30), pkg("b", null), pkg("c", 10)],
      m,
    );
    expect(first).toEqual({ name: "c", v: 10 });
    expect(second).toEqual({ name: "a", v: 30 });
  });
  it("ranks high-wins metrics descending", () => {
    expect(
      podium([pkg("a", 1), pkg("b", 2)], { ...m, low: false }).first?.name,
    ).toBe("b");
  });
});
