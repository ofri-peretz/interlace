/** TourCard: heading highlight, gated Continue, per-step reset, controlled + uncontrolled. */
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MIN_VIEWPORT, TourCard } from "../src/patterns/tour-card.js";

afterEach(cleanup);

const stage = ({ markDone }: { markDone: () => void }) => (
  <button type="button" onClick={markDone}>
    Try it
  </button>
);

describe("TourCard", () => {
  it("highlights the first match in the title with Marker", () => {
    const { container } = render(
      <TourCard
        data-testid="t"
        title="Watch the flow"
        highlight="flow"
        lead="Lead"
      />,
    );
    expect(screen.getByTestId("t").getAttribute("data-min-viewport")).toBe(
      String(MIN_VIEWPORT),
    );
    expect(container.querySelector("h2 mark")?.textContent).toBe("flow");
    expect(container.querySelector("h2")?.textContent).toBe("Watch the flow");
  });

  it("shows Back and Skip only with handlers, and fires them", async () => {
    const user = userEvent.setup();
    const [b, s, c] = [vi.fn(), vi.fn(), vi.fn()];
    const { rerender } = render(
      <TourCard data-testid="t" title="T" onContinue={c} />,
    );
    expect(screen.queryByTestId("t-back")).toBeNull();
    expect(screen.queryByTestId("t-skip")).toBeNull();
    rerender(
      <TourCard
        data-testid="t"
        title="T"
        onBack={b}
        onSkip={s}
        onContinue={c}
      />,
    );
    await user.click(screen.getByTestId("t-back"));
    await user.click(screen.getByTestId("t-skip"));
    await user.click(screen.getByTestId("t-continue"));
    expect([b, s, c].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it("gates Continue until the stage marks the action done", async () => {
    const user = userEvent.setup();
    const onActionDoneChange = vi.fn();
    render(
      <TourCard
        data-testid="t"
        title="T"
        stage={stage}
        requireAction
        actionHint="Try it first"
        onActionDoneChange={onActionDoneChange}
      />,
    );
    const cont = screen.getByTestId("t-continue") as HTMLButtonElement;
    expect(cont.disabled).toBe(true);
    expect(screen.getByTestId("t-hint")).toBeTruthy();
    await user.click(screen.getByText("Try it"));
    expect(cont.disabled).toBe(false);
    expect(screen.queryByTestId("t-hint")).toBeNull();
    expect(onActionDoneChange).toHaveBeenCalledWith(true);
  });

  it("controlled actionDone wins over the stage, and a new step re-locks", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <TourCard
        data-testid="t"
        title="T"
        step={1}
        stage={stage}
        requireAction
        actionDone={false}
      />,
    );
    await user.click(screen.getByText("Try it"));
    expect(
      (screen.getByTestId("t-continue") as HTMLButtonElement).disabled,
    ).toBe(true);
    rerender(
      <TourCard
        data-testid="t"
        title="T"
        step={1}
        stage={stage}
        requireAction
        actionDone
      />,
    );
    expect(
      (screen.getByTestId("t-continue") as HTMLButtonElement).disabled,
    ).toBe(false);

    rerender(
      <TourCard
        data-testid="u"
        title="T"
        step={2}
        stage={stage}
        requireAction
      />,
    );
    await user.click(screen.getByText("Try it"));
    expect(
      (screen.getByTestId("u-continue") as HTMLButtonElement).disabled,
    ).toBe(false);
    await act(async () =>
      rerender(
        <TourCard
          data-testid="u"
          title="T"
          step={3}
          stage={stage}
          requireAction
        />,
      ),
    );
    expect(
      (screen.getByTestId("u-continue") as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <TourCard
        data-testid="t"
        title="T"
        lead="Lead"
        onBack={() => {}}
        onContinue={() => {}}
      />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
