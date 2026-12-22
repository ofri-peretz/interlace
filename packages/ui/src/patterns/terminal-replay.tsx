'use client';

/**
 * @interlace/ui — TerminalReplay
 *
 * A scripted terminal session that plays one command at a time, the
 * transcript-beside-the-product view on Claude Code's and Codex's pages. It is
 * driven entirely by props: a list of `{ prompt, output }` steps.
 *
 * ## Anatomy
 *
 *   <figure data-slot="terminal-replay" data-state="playing|paused|done">
 *     <div data-slot="code-window-title-bar">{title} [Pause|Play|Replay]</div>
 *     <pre data-slot="terminal-replay-screen" aria-hidden>       (what plays)
 *       <div data-slot="terminal-replay-step">$ {prompt}\n{output}</div> …
 *     </pre>
 *     <figcaption class="sr-only">{every step, in full}</figcaption>
 *   </figure>
 *
 * Assistive tech reads the whole transcript from the caption at once rather
 * than a screen that grows under it; the playing screen is hidden from it.
 *
 * ## Motion
 *
 * Each step rises 4px and fades in over `--duration-base` (150ms,
 * `--ease-enter`), through Web Animations so the motion budget lock can
 * measure it. Steps are paced `stepDelay` apart; that is playback, not an
 * entry stagger. Under reduced motion every step is shown at once and nothing
 * plays, so there is nothing to pause. The Pause control meets WCAG 2.2.2
 * for content that moves for more than five seconds.
 *
 * ## MIN_VIEWPORT — 320
 *
 * Long lines scroll inside the screen; they never widen the page.
 *
 * | Rule | Concept                 | Where in this file                          |
 * | ---- | ----------------------- | ------------------------------------------- |
 * | R4   | Extends native el       | `React.ComponentProps<'figure'>`            |
 * | R6   | data-slot per part      | terminal-replay, -screen, -step, -control   |
 * | R14  | Declares min viewport   | `data-min-viewport` + exported const        |
 * | R26  | A11y                    | sr-only full transcript, aria-pressed pause |
 */

import { Pause, Play, RotateCcw } from 'lucide-react';
import * as React from 'react';

import { cn } from '../lib/cn.js';
import { motionDuration, motionEase } from '../lib/motion-token.js';
import { after } from '../lib/timers.js';
import { useReducedMotion } from '../lib/use-reduced-motion.js';
import { CodeWindow, CodeWindowTitleBar } from './code-window.js';

export const MIN_VIEWPORT = 320 as const;

interface TerminalStep {
  /** The command typed, without the `$`. */
  prompt: string;
  /** What the command printed; newlines are kept. */
  output?: string;
  /** The status it exited with: `0` reads as success, anything else as failure. */
  exitCode?: number;
}

interface TerminalReplayProps extends Omit<React.ComponentProps<'figure'>, 'title'> {
  steps: TerminalStep[];
  /** Title bar text, e.g. the working directory. */
  title?: React.ReactNode;
  /** Milliseconds between steps. @default 900 */
  stepDelay?: number;
  /** Spoken names of the control, for translation. */
  labels?: Partial<TerminalReplayLabels>;
}

interface TerminalReplayLabels {
  pause: string;
  replay: string;
}

const exitText = (code: number) => `exit ${code}`;

function Step({ step, animate }: { step: TerminalStep; animate: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!animate || !el?.animate) return;
    const animation = el.animate(
      [
        { opacity: 0, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: motionDuration(el, 'base'), easing: motionEase(el, 'enter') },
    );
    return () => animation.cancel();
  }, [animate]);
  return (
    <div ref={ref} data-slot="terminal-replay-step">
      <span className="select-none text-muted-foreground">$ </span>
      <span className="text-foreground">{step.prompt}</span>
      {step.output ? <div className="text-muted-foreground">{step.output}</div> : null}
      {step.exitCode === undefined ? null : (
        <div
          data-slot="terminal-replay-exit"
          className={step.exitCode === 0 ? 'text-success' : 'text-destructive'}
        >
          {exitText(step.exitCode)}
        </div>
      )}
    </div>
  );
}

function TerminalReplay({
  steps,
  title,
  stepDelay = 900,
  labels,
  className,
  ...props
}: TerminalReplayProps) {
  const { pause = 'Pause', replay = 'Replay' } = labels ?? {};
  const reduce = useReducedMotion();
  const [count, setCount] = React.useState(1);
  const [playing, setPlaying] = React.useState(true);

  const shown = reduce ? steps.length : Math.min(count, steps.length);
  const done = shown >= steps.length;

  React.useEffect(() => {
    if (reduce || !playing || done) return;
    return after(stepDelay, () => setCount((c) => c + 1));
  }, [reduce, playing, done, count, stepDelay]);

  const state = done ? 'done' : playing ? 'playing' : 'paused';
  const control = reduce ? null : done ? (
    <button
      type="button"
      data-slot="terminal-replay-control"
      onClick={() => {
        setCount(1);
        setPlaying(true);
      }}
      aria-label={replay}
      className={CONTROL}
    >
      <RotateCcw aria-hidden className="size-4" />
    </button>
  ) : (
    <button
      type="button"
      data-slot="terminal-replay-control"
      onClick={() => setPlaying((p) => !p)}
      aria-label={pause}
      aria-pressed={!playing}
      className={CONTROL}
    >
      {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
    </button>
  );

  return (
    <figure
      data-slot="terminal-replay"
      data-state={state}
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn('m-0 min-w-0', className)}
      {...props}
    >
      <CodeWindow>
        <CodeWindowTitleBar title={title} actions={control} />
        <pre
          data-slot="terminal-replay-screen"
          dir="ltr"
          aria-hidden
          className="m-0 min-h-48 overflow-x-auto whitespace-pre p-4 font-mono text-code leading-relaxed"
        >
          {steps.slice(0, shown).map((step, i) => (
            <Step key={i} step={step} animate={!reduce} />
          ))}
          {/* The session is over and the prompt waits. Still, not blinking: a
              blink would be a loop, and every loop needs a pause control. */}
          {done ? (
            <div>
              <span className="select-none text-muted-foreground">$ </span>
              <span
                data-slot="terminal-replay-caret"
                className="inline-block h-[1lh] w-[1ch] align-bottom bg-strand-a"
              />
            </div>
          ) : null}
        </pre>
      </CodeWindow>
      <figcaption className="sr-only">
        {steps
          .flatMap((s) => [
            `$ ${s.prompt}`,
            ...(s.output ? [s.output] : []),
            ...(s.exitCode === undefined ? [] : [exitText(s.exitCode)]),
          ])
          .join('\n')}
      </figcaption>
    </figure>
  );
}
TerminalReplay.displayName = 'TerminalReplay';

const CONTROL = cn(
  'inline-flex size-control items-center justify-center rounded-md text-muted-foreground hover:text-foreground',
  'transition-[color,scale] duration-(--duration-fast) motion-safe:active:scale-[0.97]',
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
);

export { TerminalReplay };
export type { TerminalReplayLabels, TerminalReplayProps, TerminalStep };
