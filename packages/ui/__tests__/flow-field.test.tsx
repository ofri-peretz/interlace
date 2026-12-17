/** FlowField: decorative canvas; hidden from AT, one static frame under reduced motion. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { FlowField } from "../src/effects/flow-field.js";

afterEach(cleanup);

describe("FlowField", () => {
  it("is an aria-hidden, non-interactive canvas", () => {
    const { container } = render(<FlowField data-testid="f" />);
    const canvas = container.querySelector("canvas");
    expect(canvas?.getAttribute("data-slot")).toBe("flow-field");
    expect(canvas?.getAttribute("aria-hidden")).toBe("true");
    expect(canvas?.className).toContain("pointer-events-none");
  });

  it("keeps aria-hidden even when a caller passes props", () => {
    const { container } = render(
      <FlowField data-testid="f" className="opacity-50" />,
    );
    expect(container.querySelector("canvas")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(container.querySelector("canvas")?.className).toContain(
      "opacity-50",
    );
  });
});
