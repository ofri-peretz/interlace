/** HandoffNotice: a finished step that points back to the terminal or app. */
import { cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { HandoffNotice, MIN_VIEWPORT } from "../src/patterns/handoff-notice.js";

afterEach(cleanup);

describe("HandoffNotice", () => {
  it("shows title and body, with a decorative icon", () => {
    const { container } = render(
      <HandoffNotice data-testid="h" title="You are connected">
        Return to your terminal.
      </HandoffNotice>,
    );
    expect(
      screen.getByRole("heading", { name: "You are connected" }),
    ).toBeTruthy();
    expect(screen.getByText("Return to your terminal.")).toBeTruthy();
    expect(screen.getByTestId("h").getAttribute("data-min-viewport")).toBe(
      String(MIN_VIEWPORT),
    );
    expect(
      container
        .querySelector('[data-slot="handoff-notice-icon"]')
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("renders the command only when given", () => {
    const { rerender } = render(<HandoffNotice data-testid="h" title="Done" />);
    expect(screen.queryByTestId("h-command")).toBeNull();
    rerender(
      <HandoffNotice data-testid="h" title="Done" command="npm run next" />,
    );
    expect(screen.getByTestId("h-command").textContent).toContain(
      "npm run next",
    );
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <HandoffNotice data-testid="h" title="Done" command="npm run next" />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
