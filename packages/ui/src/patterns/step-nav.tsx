'use client';

// Adapted from PostHog (github.com/PostHog/posthog,
// frontend/src/scenes/onboarding/welcome/WelcomeSetupSteps.tsx), MIT.
// Structure only: Interlace tokens, copy and states. See packages/ui/NOTICE.

/**
 * @interlace/ui — StepNav
 *
 * The row of numbered steps at the top of a setup flow: where the reader is,
 * what is done, what was skipped, what is left. Steps are data, so a flow
 * that grows a step (a new integration, a new connector) adds an entry and
 * changes nothing else.
 *
 * ## Anatomy
 *
 *   StepNav                           (nav — data-min-viewport=320)
 *     └─ ol                           (data-slot="step-nav-list")
 *         └─ li × n                   (data-slot="step-nav-item", data-status; aria-current="step" when current)
 *             └─ button | span        (data-slot="step-nav-step" — a button only when it can be revisited)
 *                 ├─ marker           (data-slot="step-nav-marker", aria-hidden: number, check or dash)
 *                 ├─ title
 *                 └─ state text       (sr-only, from `labels`)
 *
 * ## States
 *
 * | `status`   | Marker                          | Row                    | Clickable with `onStepChange` |
 * | ---------- | ------------------------------- | ---------------------- | ----------------------------- |
 * | `upcoming` | number, muted fill              | default border         | no                            |
 * | `current`  | number, primary fill            | primary border, card   | no                            |
 * | `complete` | check, success fill             | default border         | yes                           |
 * | `skipped`  | dash, muted fill                | dashed border          | yes                           |
 *
 * `optional` adds the word "Optional" under the title. Every state is also in
 * words for assistive tech.
 *
 * ## Motion
 *
 * Colour and border only: `transition-colors` on `--duration-base` with
 * `ease-move`, the easing for a thing changing state in place. Hover and
 * keyboard focus get the same response. Nothing moves under reduced motion
 * that would not also be still without it.
 *
 * ## Keyboard
 *
 * | Key           | Action                                         |
 * | ------------- | ---------------------------------------------- |
 * | Tab           | Next revisitable step (others are not stops)   |
 * | Enter / Space | Jump to that step (`onStepChange(id)`)         |
 *
 * ## MIN_VIEWPORT — 320
 *
 * One column on phones; a row from `sm`.
 *
 * | Rule | Concept                  | Where in this file                                  |
 * | ---- | ------------------------ | --------------------------------------------------- |
 * | R4   | Extends native el        | `nav` props                                         |
 * | R6   | data-slot per part       | step-nav / -list / -item / -step / -marker          |
 * | R7   | cn + ...rest             | `cn(…, className)` + `{...props}`                   |
 * | R8   | No isXxx                 | `optional`, `status` enum                           |
 * | R9   | onXxxChange              | `onStepChange(id)`                                  |
 * | R18  | Tailwind only            | zero inline style                                   |
 * | R19  | Tokens only              | semantic colour + motion tokens                     |
 * | R24  | Neutral copy             | state words from `labels`, English defaults         |
 */

import * as React from 'react';
import { Check, Minus } from 'lucide-react';

import { cn } from '../lib/cn.js';

export const MIN_VIEWPORT = 320 as const;

export type StepNavStatus = 'upcoming' | 'current' | 'complete' | 'skipped';

export type StepNavStep = {
  /** Stable key, passed back to `onStepChange`. */
  id: string;
  title: React.ReactNode;
  status: StepNavStatus;
  /** Marks a step the reader may skip. @default false */
  optional?: boolean;
};

export type StepNavLabels = {
  complete: string;
  current: string;
  skipped: string;
  upcoming: string;
  optional: string;
};

const DEFAULT_LABELS: StepNavLabels = {
  complete: 'Completed',
  current: 'Current step',
  skipped: 'Skipped',
  upcoming: 'Not started',
  optional: 'Optional',
};

export type StepNavProps = Omit<React.ComponentProps<'nav'>, 'children'> & {
  steps: readonly StepNavStep[];
  /** Makes complete and skipped steps buttons that report their id. */
  onStepChange?: (id: string) => void;
  /** Words for each state, said to assistive tech. */
  labels?: Partial<StepNavLabels>;
};

const ROW: Record<StepNavStatus, string> = {
  upcoming: 'border-border',
  current:
    "border-border bg-card relative after:pointer-events-none after:absolute after:inset-x-(--radius) after:bottom-0 after:border-t-2 after:border-strand-a after:content-['']",
  complete: 'border-border',
  skipped: 'border-border border-dashed',
};

const MARKER: Record<StepNavStatus, string> = {
  upcoming: 'bg-muted text-muted-foreground',
  current: 'bg-primary text-primary-foreground',
  complete: 'bg-success text-success-foreground',
  skipped: 'bg-muted text-muted-foreground',
};

const REVISITABLE: ReadonlySet<StepNavStatus> = new Set(['complete', 'skipped']);

export function StepNav({ steps, onStepChange, labels, className, ...props }: StepNavProps) {
  const words = { ...DEFAULT_LABELS, ...labels };
  return (
    <nav
      data-slot="step-nav"
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn('w-full', className)}
      {...props}
    >
      <ol data-slot="step-nav-list" className="flex flex-col gap-2 sm:flex-row">
        {steps.map((step, index) => {
          const clickable = Boolean(onStepChange) && REVISITABLE.has(step.status);
          const inner = (
            <>
              <span
                data-slot="step-nav-marker"
                aria-hidden
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium',
                  'transition-colors duration-(--duration-base) ease-move',
                  MARKER[step.status],
                )}
              >
                {step.status === 'complete' ? (
                  <Check className="size-3.5" />
                ) : step.status === 'skipped' ? (
                  <Minus className="size-3.5" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="flex min-w-0 flex-col text-start">
                <span className="text-sm font-medium">{step.title}</span>
                {step.optional ? (
                  <span className="text-muted-foreground text-xs">{words.optional}</span>
                ) : null}
              </span>
              <span className="sr-only">{` (${words[step.status]})`}</span>
            </>
          );
          const stepClass = cn(
            'flex w-full items-center gap-2 rounded-lg border px-4 py-2',
            'transition-colors duration-(--duration-base) ease-move',
            ROW[step.status],
          );
          return (
            <li
              key={step.id}
              data-slot="step-nav-item"
              data-status={step.status}
              aria-current={step.status === 'current' ? 'step' : undefined}
              className="min-w-0 flex-1"
            >
              {clickable ? (
                <button
                  type="button"
                  data-slot="step-nav-step"
                  className={cn(
                    stepClass,
                    'hover:bg-muted focus-visible:bg-muted motion-safe:active:scale-[0.97] transition-[background-color,border-color,color,scale] cursor-pointer',
                  )}
                  onClick={() => onStepChange?.(step.id)}
                >
                  {inner}
                </button>
              ) : (
                <span data-slot="step-nav-step" className={stepClass}>
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
