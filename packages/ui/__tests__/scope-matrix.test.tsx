/** ScopeMatrix: one level per group, expandable detail, controlled + uncontrolled. */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  MIN_VIEWPORT,
  ScopeMatrix,
  type ScopeGroup,
} from "../src/patterns/scope-matrix.js";

afterEach(cleanup);

const GROUPS: ScopeGroup[] = [
  {
    id: "repos",
    label: "Repositories",
    permissions: [
      { id: "a", label: "Contents" },
      { id: "b", label: "Metadata" },
    ],
  },
  { id: "checks", label: "Checks", permissions: [{ id: "c", label: "Runs" }] },
  { id: "misc", label: "Misc" },
];

describe("ScopeMatrix", () => {
  it("counts permissions per group and defaults every group to No access", () => {
    render(<ScopeMatrix data-testid="m" groups={GROUPS} />);
    expect(screen.getByTestId("m").getAttribute("data-min-viewport")).toBe(
      String(MIN_VIEWPORT),
    );
    expect(screen.getByText("2 permissions")).toBeTruthy();
    expect(screen.getByText("1 permission")).toBeTruthy();
    for (const g of GROUPS)
      expect(screen.getByTestId(`m-${g.id}`).getAttribute("data-level")).toBe(
        "none",
      );
  });

  it("opens a row with aria-expanded and Expand all opens every row", async () => {
    const user = userEvent.setup();
    render(<ScopeMatrix data-testid="m" groups={GROUPS} />);
    const toggle = screen.getByTestId("m-repos-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Contents")).toBeTruthy();
    await user.click(screen.getByTestId("m-expand-all"));
    expect(screen.getByText("Runs")).toBeTruthy();
    expect(screen.getByTestId("m-expand-all").textContent).toBe("Collapse all");
  });

  it("uncontrolled: choosing a level sets it and reports the record", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ScopeMatrix
        data-testid="m"
        groups={GROUPS}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByTestId("m-repos-write"));
    expect(screen.getByTestId("m-repos").getAttribute("data-level")).toBe(
      "write",
    );
    expect(onValueChange).toHaveBeenCalledWith({ repos: "write" });
  });

  it("controlled: the level follows `value`, and pressing the active level keeps it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ScopeMatrix
        data-testid="m"
        groups={GROUPS}
        value={{ repos: "read" }}
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByTestId("m-repos").getAttribute("data-level")).toBe(
      "read",
    );
    await user.click(screen.getByTestId("m-repos-read"));
    expect(onValueChange).not.toHaveBeenCalled();
    await user.click(screen.getByTestId("m-repos-write"));
    expect(onValueChange).toHaveBeenCalledWith({ repos: "write" });
    expect(screen.getByTestId("m-repos").getAttribute("data-level")).toBe(
      "read",
    );
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <ScopeMatrix data-testid="m" groups={GROUPS} />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
