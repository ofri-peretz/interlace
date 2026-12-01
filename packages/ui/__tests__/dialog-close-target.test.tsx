/**
 * DialogHeader clears the 44px close button only when DialogContent renders
 * one: the popup carries data-close-button, and the header's padding hangs
 * off it, so `showCloseButton={false}` leaves no phantom end padding.
 */
import * as React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../src/primitives/dialog.js";

afterEach(cleanup);

const open = (showCloseButton?: boolean) =>
  render(
    <Dialog open>
      <DialogContent showCloseButton={showCloseButton}>
        <DialogHeader>
          <DialogTitle>Crop photo</DialogTitle>
        </DialogHeader>
      </DialogContent>
    </Dialog>,
  );

describe("dialog close clearance", () => {
  it("marks the popup and pads the header through it when the X renders", () => {
    open();
    const popup = document.querySelector('[data-slot="dialog-content"]')!;
    expect(popup.hasAttribute("data-close-button")).toBe(true);
    expect(popup.className.split(/\s+/)).toContain("group/dialog");
    const header = document
      .querySelector('[data-slot="dialog-header"]')!
      .className.split(/\s+/);
    expect(header).toContain("group-data-[close-button]/dialog:px-8");
    expect(header).not.toContain("px-8");
  });

  it("leaves the popup unmarked when showCloseButton is false", () => {
    open(false);
    const popup = document.querySelector('[data-slot="dialog-content"]')!;
    expect(popup.hasAttribute("data-close-button")).toBe(false);
    expect(document.querySelector('[data-slot="dialog-close"]')).toBeNull();
  });
});
