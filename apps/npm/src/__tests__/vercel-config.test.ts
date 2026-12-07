import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

// The Next.js preset treats outputDirectory as Next's distDir and fails on a
// static export ("routes-manifest.json couldn't be found" in out/). A static
// export is served as plain files, so the preset must be off.
describe("vercel.json serves the static export", () => {
  const config = JSON.parse(
    readFileSync(resolve(__dirname, "../../vercel.json"), "utf8"),
  );

  it("serves out/ with no framework preset", () => {
    expect(config.outputDirectory).toBe("out");
    expect(config.framework).toBeNull();
  });

  it("serves /author from author.html", () => {
    expect(config.cleanUrls).toBe(true);
  });
});
