import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A fullscreen story that is only a portalled, fixed overlay leaves `body` at zero height, and
 * ui-nightly's `waitForSelector('body[data-play-done]')` (visible by default) then times out even
 * though the attribute is set. The preview CSS gives `#storybook-root` a box for every fullscreen
 * story, so no story needs its own backdrop decorator.
 *
 * The full proof is `npm run probe:play-done` against a built Storybook; this is the cheap guard.
 */
const css = readFileSync(join(__dirname, "..", "..", ".storybook", "preview.css"), "utf8");

describe("fullscreen stories keep an in-flow box", () => {
  it("gives #storybook-root a viewport-high min-height under .sb-main-fullscreen", () => {
    const rule = css.match(/\.sb-main-fullscreen\s+#storybook-root\s*\{([^}]*)\}/);
    expect(rule, "missing `.sb-main-fullscreen #storybook-root` rule").not.toBeNull();
    expect(rule![1]).toMatch(/min-height:\s*100(?:d|s|l)?vh/);
  });
});
