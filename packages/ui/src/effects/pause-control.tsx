'use client';

/**
 * @interlace/ui — PauseControl
 *
 * The pause button for motion that never ends. WCAG 2.2.2 asks for one on
 * anything that moves by itself for more than five seconds, so every endless
 * effect here ships with it: `usePause` holds the state and `PauseControl` is
 * the button.
 *
 *   const { gateRef, control } = usePause();
 *   …
 *   <PauseControl {...control} />
 *
 * The button names what pressing it does ("Pause animation", then "Play
 * animation"), so it carries no `aria-pressed`: the two together would
 * announce the state twice.
 *
 * | Rule | Concept                 | Where in this file                                   |
 * | ---- | ----------------------- | ---------------------------------------------------- |
 * | R4   | Extends native el       | `button` props                                        |
 * | R6   | data-slot per part      | pause-control                                         |
 * | R7   | cn + ...rest            | `cn(…, className)` + `{...props}`                     |
 * | R19  | Tokens only             | `--border`, `--background`, `--foreground`, `--ring`  |
 * | R25  | Client component        | holds the paused state                                |
 * | R26  | A11y                    | real button, 44px target, visible focus ring          |
 */

import * as React from 'react';
import { PauseIcon, PlayIcon } from 'lucide-react';

import { cn } from '../lib/cn.js';
import { observeIntersection } from '../lib/observe.js';

export interface PauseLabels {
  /** Name of the button while the motion runs. @default 'Pause animation' */
  pauseLabel?: string;
  /** Name of the button while the motion is paused. @default 'Play animation' */
  playLabel?: string;
}

export interface PauseControlProps
  extends
    Omit<React.ComponentPropsWithoutRef<'button'>, 'children' | 'type' | 'aria-label'>,
    PauseLabels {
  /** Whether the motion is paused now. */
  paused: boolean;
  /** `corner` sits in the bottom corner of a positioned parent; `inline` flows with text. @default 'corner' */
  placement?: 'corner' | 'inline';
}

export function PauseControl({
  paused,
  pauseLabel = 'Pause animation',
  playLabel = 'Play animation',
  placement = 'corner',
  className,
  ...props
}: PauseControlProps) {
  const Icon = paused ? PlayIcon : PauseIcon;
  return (
    <button
      {...props}
      type="button"
      data-slot="pause-control"
      aria-label={paused ? playLabel : pauseLabel}
      className={cn(
        'pointer-events-auto border-border bg-background text-foreground hover:bg-muted focus-visible:ring-ring inline-flex size-11 items-center justify-center rounded-md border focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden motion-safe:transition-[color,background-color,scale] duration-(--duration-fast) ease-(--ease-move) motion-safe:active:scale-[0.97]',
        placement === 'corner' ? 'absolute end-4 bottom-4 z-sticky' : 'ms-2 align-middle',
        className,
      )}
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

/** What a running effect reads: whether it is paused, and what to call when that changes. */
export interface PauseGate {
  paused: boolean;
  sync: () => void;
}

/**
 * Paused state for an endless effect. The effect sets `gate.sync` and reads
 * `gate.paused`, so pausing holds the current frame instead of restarting.
 */
export function usePause() {
  const [paused, setPaused] = React.useState(false);
  const gateRef = React.useRef<PauseGate>({ paused: false, sync: () => {} });
  const toggle = React.useCallback(() => {
    const gate = gateRef.current;
    gate.paused = !gate.paused;
    setPaused(gate.paused);
    gate.sync();
  }, []);
  return { gateRef, control: { paused, onClick: toggle } };
}

/** Runs endless `animations` while `el` is on screen and not paused. Returns a cleanup that cancels them. */
export function playWhileVisible(
  el: Element,
  animations: readonly Animation[],
  gate: PauseGate,
): () => void {
  let visible = true;
  gate.sync = () => {
    for (const a of animations) {
      if (visible && !gate.paused) a.play();
      else a.pause();
    }
  };
  if (gate.paused) gate.sync();
  const stopIo = observeIntersection(el, (entry) => {
    visible = entry.isIntersecting;
    gate.sync();
  });
  return () => {
    stopIo();
    gate.sync = () => {};
    for (const a of animations) a.cancel();
  };
}
