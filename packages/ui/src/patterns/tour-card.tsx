"use client";

/**
 * @interlace/ui — TourCard
 *
 * One step of a product tour: a stage (a live sample, an illustration) fills
 * the frame and a card sits at its bottom edge with the step's heading, a lead,
 * and Back / Skip / Continue. The heading can carry one `Marker`-highlighted
 * word; the lead can carry inline `TourChip`s. Continue can wait for the
 * step's sample action: the stage calls `markDone`, the button unlocks.
 *
 * ## Anatomy
 *
 *   TourCard                            (section — data-slot="tour-card")
 *     ├─ stage                          (data-slot="tour-card-stage": absolute, fills the frame)
 *     └─ card                           (data-slot="tour-card-body")
 *         ├─ h2 title (+ Marker)        (data-slot="tour-card-title")
 *         ├─ p lead                     (data-slot="tour-card-lead")
 *         ├─ hint                       (data-slot="tour-card-hint": while gated)
 *         └─ footer                     (data-slot="tour-card-actions": Back · Skip · Continue)
 *
 * ## State
 *
 * `actionDone` (+ `defaultActionDone`, `onActionDoneChange`) gates Continue
 * when `requireAction` is set. Changing `step` remounts the body and resets
 * an uncontrolled `actionDone`, so each step starts locked again.
 *
 * ## Keyboard
 *
 * | Key           | Action                                  |
 * | ------------- | --------------------------------------- |
 * | Tab           | Back, Skip, Continue in reading order   |
 * | Enter / Space | Activate; a gated Continue is disabled  |
 *
 * ## MIN_VIEWPORT — 320
 *
 * The card is `max-w-prose`; buttons wrap under the text on phones.
 *
 * | Rule | Concept                  | Where in this file                                  |
 * | ---- | ------------------------ | --------------------------------------------------- |
 * | R4   | Extends native el        | `section` props                                     |
 * | R5   | data-testid required     | `'data-testid'`; parts derive `{id}-{part}`         |
 * | R6   | data-slot per part       | tour-card / -stage / -body / -title / -lead / -actions |
 * | R9   | onXxxChange              | `onActionDoneChange`                                |
 * | R11  | Slots are ReactNode      | `stage`, `lead`, `actionHint`                       |
 * | R12  | Reuse primitives         | `Button`, `Marker`                                  |
 * | R14  | Controlled + uncontrolled| `actionDone` + `defaultActionDone`                  |
 * | R24  | Neutral copy             | labels are overridable structural words             |
 */

import * as React from "react";

import { cn } from "../lib/cn.js";
import { Marker } from "../effects/marker.js";
import { Button } from "../primitives/button.js";

export const MIN_VIEWPORT = 320 as const;

export interface TourCardStageApi {
  done: boolean;
  markDone: () => void;
}

export interface TourCardProps extends Omit<
  React.ComponentPropsWithoutRef<"section">,
  "title" | "children"
> {
  "data-testid": string;
  /** Fills the frame behind the card; a node, or a function given the action state. */
  stage?: React.ReactNode | ((api: TourCardStageApi) => React.ReactNode);
  title: string;
  /** First occurrence of this text in `title` is highlighted with `Marker`. */
  highlight?: string;
  lead?: React.ReactNode;
  /** Changing it starts a new step: remounts the body, resets uncontrolled state. */
  step?: string | number;
  /** Continue waits for the sample action. @default false */
  requireAction?: boolean;
  actionDone?: boolean;
  defaultActionDone?: boolean;
  onActionDoneChange?: (done: boolean) => void;
  /** Shown while Continue is locked. */
  actionHint?: React.ReactNode;
  onBack?: () => void;
  onSkip?: () => void;
  onContinue?: () => void;
  backLabel?: string;
  skipLabel?: string;
  continueLabel?: string;
}

/** A small inline chip for the lead text: an icon or key beside a word. */
export function TourChip({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"span">) {
  return (
    <span
      data-slot="tour-card-chip"
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 align-baseline text-sm font-medium text-foreground [&_svg]:size-3.5",
        className,
      )}
      {...props}
    />
  );
}

function Title({ title, highlight }: { title: string; highlight?: string }) {
  const at = highlight ? title.indexOf(highlight) : -1;
  if (!highlight || at < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <Marker>{highlight}</Marker>
      {title.slice(at + highlight.length)}
    </>
  );
}

export function TourCard({
  stage,
  title,
  highlight,
  lead,
  step,
  requireAction = false,
  actionDone,
  defaultActionDone = false,
  onActionDoneChange,
  actionHint,
  onBack,
  onSkip,
  onContinue,
  backLabel = "Back",
  skipLabel = "Skip",
  continueLabel = "Continue",
  className,
  "data-testid": testId,
  ...props
}: TourCardProps) {
  const [inner, setInner] = React.useState(defaultActionDone);
  React.useEffect(() => setInner(defaultActionDone), [step, defaultActionDone]);
  const done = actionDone ?? inner;
  const locked = requireAction && !done;
  const markDone = React.useCallback(() => {
    if (actionDone === undefined) setInner(true);
    onActionDoneChange?.(true);
  }, [actionDone, onActionDoneChange]);

  return (
    <section
      data-slot="tour-card"
      data-testid={testId}
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn(
        "relative isolate flex min-h-128 flex-col justify-end overflow-hidden",
        className,
      )}
      {...props}
    >
      <div
        data-slot="tour-card-stage"
        key={`stage-${step}`}
        className="absolute inset-0"
      >
        {typeof stage === "function" ? stage({ done, markDone }) : stage}
      </div>
      <div
        key={`body-${step}`}
        data-slot="tour-card-body"
        data-testid={`${testId}-body`}
        className="relative mx-auto flex w-full max-w-prose flex-col gap-4 rounded-t-xl border border-border bg-card p-6 text-card-foreground shadow-lg"
      >
        <h2
          data-slot="tour-card-title"
          className="text-2xl font-semibold tracking-tight text-balance"
        >
          <Title title={title} highlight={highlight} />
        </h2>
        {lead ? (
          <p data-slot="tour-card-lead" className="text-muted-foreground">
            {lead}
          </p>
        ) : null}
        {locked && actionHint ? (
          <p
            data-slot="tour-card-hint"
            data-testid={`${testId}-hint`}
            className="text-sm text-muted-foreground"
          >
            {actionHint}
          </p>
        ) : null}
        <div
          data-slot="tour-card-actions"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          {onBack ? (
            <Button
              variant="ghost"
              data-testid={`${testId}-back`}
              onClick={onBack}
            >
              {backLabel}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            {onSkip ? (
              <Button
                variant="ghost"
                data-testid={`${testId}-skip`}
                onClick={onSkip}
              >
                {skipLabel}
              </Button>
            ) : null}
            <Button
              data-testid={`${testId}-continue`}
              disabled={locked}
              onClick={onContinue}
            >
              {continueLabel}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
