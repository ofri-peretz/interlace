import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Banner } from "../src/patterns/banner.js";

// ENG-54 (fair funnel): closing a banner is as visible as acting on it.
// A dimmed close button makes "no" harder to find than "yes".
describe("Banner dismiss parity (ENG-54)", () => {
  const html = renderToStaticMarkup(
    <Banner dismissible action={<a href="/x">Try it</a>}>
      New release
    </Banner>,
  );
  const cls = /data-slot="banner-dismiss"[^>]*class="([^"]*)"/.exec(html)?.[1]
    ?? /class="([^"]*)"[^>]*data-slot="banner-dismiss"/.exec(html)?.[1]
    ?? "";

  it("renders the close button at full strength", () => {
    expect(cls).not.toBe("");
    expect(cls).not.toMatch(/(^|\s)opacity-/);
  });

  it("answers hover and press with a timed motion token", () => {
    expect(cls).toMatch(/hover:bg-/);
    // Tailwind 4 compiles scale-* to the `scale` property; transitioning `transform` misses it.
    expect(cls).toMatch(/motion-safe:transition-\[[^\]]*\bscale\b/);
    expect(cls).toMatch(/duration-\(--duration-fast\)/);
  });
});
