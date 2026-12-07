/**
 * Progress: the fill moves with a transform, never a layout property (ENG-86), and keeps
 * Base UI's ARIA value.
 */
import { cleanup, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";

import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "../src/primitives/progress.js";

afterEach(cleanup);

const bar = (value: number | null) =>
  render(
    <Progress value={value} aria-label="Upload">
      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </Progress>,
  ).container.querySelector<HTMLElement>('[data-slot="progress-indicator"]')!;

describe("Progress", () => {
  it("slides a full-width fill instead of animating width", () => {
    const fill = bar(62);
    expect(fill.style.width).toBe("100%");
    expect(fill.style.transform).toBe("translateX(-38%)");
    expect(fill.className).toMatch(/transition-transform/);
    expect(fill.className).not.toMatch(/transition-\[width\]/);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(
      "62",
    );
  });

  it("leaves an indeterminate bar untouched", () => {
    const fill = bar(null);
    expect(fill.style.transform).toBe("");
  });
});
