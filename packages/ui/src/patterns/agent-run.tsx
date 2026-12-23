'use client';

/**
 * @interlace/ui — AgentRun
 *
 * A coding agent at work, as a transcript: one line per step, a live status
 * line, and the size of each edit. It is driven only by props; the consumer
 * owns the run and renders each step as it happens.
 *
 * ## Anatomy
 *
 *   AgentRun                    (ol — data-min-viewport=320)
 *     ├─ AgentRun.Step × n      (li — data-status)
 *     │    ├─ icon              (svg, aria-hidden — one shape per status)
 *     │    ├─ status            (sr-only "Done", "Failed", …)
 *     │    └─ children          (what the agent did)
 *     │         └─ AgentRun.Diff  (span — "+9 -3")
 *     └─ AgentRun.Status        (li — data-status)
 *          ├─ icon
 *          ├─ status            (aria-live="polite" — "Running")
 *          └─ children          (elapsed time, step count: shown, not announced)
 *
 * The parts are also exported flat (`AgentRunStep`, …): a server component
 * cannot read a dotted name off a client module.
 *
 * ## States
 *
 * | `status`  | Icon           | Colour                         |
 * | --------- | -------------- | ------------------------------ |
 * | `queued`  | dashed circle  | muted                          |
 * | `running` | ringed dot     | strand a, the thread at work   |
 * | `done`    | check          | success                        |
 * | `failed`  | cross          | destructive                    |
 *
 * Shape and words carry the status; colour repeats it. Only the status line is
 * a live region, so a long run is not read out step by step. Keep it mounted
 * and change its `status`: a region added with its text is often not announced.
 *
 * ## Motion
 *
 * A step added after the run is on the page rises 4px and fades in over
 * `--duration-base` (150ms, `--ease-enter`), with no stagger. Steps the page
 * loaded with do not move, and nothing moves under reduced motion or loops.
 *
 * ## MIN_VIEWPORT — 320
 *
 * Step text wraps, long paths included.
 *
 * | Rule | Concept               | Where in this file                             |
 * | ---- | --------------------- | ---------------------------------------------- |
 * | R4   | Extends native el     | `ol` / `li` / `span` props                     |
 * | R6   | data-slot per part    | agent-run / -step / -status / -diff / -icon    |
 * | R7   | cn + ...rest          | `cn(…, className)` + `{...props}`              |
 * | R8   | Enums, not booleans   | `status`                                       |
 * | R14  | Declares min viewport | `data-min-viewport` + exported const           |
 * | R25  | Client component      | a new step's entry runs in the browser         |
 * | R26  | A11y                  | an ordered list; status in words; polite region |
 */

import { CircleCheck, CircleDashed, CircleDot, CircleX } from 'lucide-react';
import * as React from 'react';

import { cn } from '../lib/cn.js';
import { motionDuration, motionEase } from '../lib/motion-token.js';
import { useReducedMotion } from '../lib/use-reduced-motion.js';

export const MIN_VIEWPORT = 320 as const;

type AgentRunState = 'queued' | 'running' | 'done' | 'failed';

const STATE = {
  queued: { text: 'Queued', Icon: CircleDashed, color: 'text-muted-foreground' },
  running: { text: 'Running', Icon: CircleDot, color: 'text-strand-a' },
  done: { text: 'Done', Icon: CircleCheck, color: 'text-success' },
  failed: { text: 'Failed', Icon: CircleX, color: 'text-destructive' },
} as const;

/** Whether the run is already on the page, so a step mounting now is a new one. */
const OnPage = React.createContext<{ readonly current: boolean }>({ current: false });

const subscribeNever = () => () => {};
const isNotHydrating = () => false;
const isHydrating = () => true;

function StateIcon({ status }: { status: AgentRunState }) {
  const { Icon, color } = STATE[status];
  return (
    <span
      data-slot="agent-run-icon"
      aria-hidden
      className={cn('flex h-[1lh] shrink-0 items-center', color)}
    >
      <Icon className="size-4" />
    </span>
  );
}

function AgentRun({ className, ...props }: React.ComponentProps<'ol'>) {
  const onPage = React.useRef(false);
  // A parent's effects run after its children's, so the first steps see `false`.
  React.useLayoutEffect(() => {
    onPage.current = true;
  }, []);
  return (
    <OnPage.Provider value={onPage}>
      {/* Safari drops the list role from an `ol` without markers. */}
      <ol
        role="list"
        data-slot="agent-run"
        data-min-viewport={String(MIN_VIEWPORT)}
        className={cn('m-0 flex min-w-0 list-none flex-col gap-2 p-0 text-sm', className)}
        {...props}
      />
    </OnPage.Provider>
  );
}

interface AgentRunStepProps extends React.ComponentProps<'li'> {
  status: AgentRunState;
  /** The status in words, for translation. @default the English word */
  label?: string;
}

function AgentRunStep({ ref, status, label, className, children, ...props }: AgentRunStepProps) {
  const stepRef = React.useRef<HTMLLIElement>(null);
  React.useImperativeHandle(ref, () => stepRef.current!, []);
  const settled = React.useRef(false);
  const onPage = React.useContext(OnPage);
  const reduce = useReducedMotion();
  // True while this step takes over server HTML, which can be after the run did (Suspense).
  const hydrating = React.useSyncExternalStore(subscribeNever, isNotHydrating, isHydrating);

  React.useLayoutEffect(() => {
    // Once, on arrival: a later change of the preference must not replay it.
    if (settled.current) return;
    settled.current = true;
    const el = stepRef.current;
    if (!onPage.current || hydrating || reduce || !el?.animate) return;
    el.animate(
      [
        { opacity: 0, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: motionDuration(el, 'base'), easing: motionEase(el, 'enter') },
    );
  }, [onPage, hydrating, reduce]);

  return (
    <li
      ref={stepRef}
      data-slot="agent-run-step"
      data-status={status}
      className={cn('flex min-w-0 items-start gap-2', className)}
      {...props}
    >
      <StateIcon status={status} />
      <span className="sr-only">{label ?? STATE[status].text}</span>
      <div
        className={cn(
          'min-w-0 flex-1 wrap-anywhere',
          status === 'queued' ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {children}
      </div>
    </li>
  );
}

interface AgentRunStatusProps extends React.ComponentProps<'li'> {
  status: AgentRunState;
  /** The status in words, shown and announced. @default the English word */
  label?: string;
}

function AgentRunStatus({ status, label, className, children, ...props }: AgentRunStatusProps) {
  return (
    <li
      data-slot="agent-run-status"
      data-status={status}
      className={cn('flex min-w-0 items-start gap-2', className)}
      {...props}
    >
      <StateIcon status={status} />
      <span aria-live="polite" className="font-medium text-foreground">
        {label ?? STATE[status].text}
      </span>
      {children == null ? null : (
        <div className="min-w-0 flex-1 text-muted-foreground wrap-anywhere">{children}</div>
      )}
    </li>
  );
}

interface AgentRunDiffProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  /** Lines added. */
  added: number;
  /** Lines removed. */
  removed: number;
  /** The counts in words, for assistive tech. @default "9 added, 3 removed" */
  label?: string;
}

function AgentRunDiff({
  added,
  removed,
  label = `${added} added, ${removed} removed`,
  className,
  ...props
}: AgentRunDiffProps) {
  return (
    <span
      data-slot="agent-run-diff"
      className={cn('font-mono whitespace-nowrap tabular-nums', className)}
      {...props}
    >
      <span aria-hidden dir="ltr">
        <span className="text-success">+{added}</span>{' '}
        <span className="text-destructive">-{removed}</span>
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

const AgentRunWithDot = Object.assign(AgentRun, {
  Step: AgentRunStep,
  Status: AgentRunStatus,
  Diff: AgentRunDiff,
});

export { AgentRunWithDot as AgentRun, AgentRunDiff, AgentRunStatus, AgentRunStep };
export type { AgentRunDiffProps, AgentRunState, AgentRunStatusProps, AgentRunStepProps };
