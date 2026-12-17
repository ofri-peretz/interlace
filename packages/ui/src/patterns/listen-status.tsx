// Adapted from PostHog (github.com/PostHog/posthog,
// frontend/src/scenes/onboarding/flows/control/sdks/RealtimeCheckIndicator.tsx), MIT.
// Structure only: Interlace tokens, copy and states. See packages/ui/NOTICE.

/**
 * @interlace/ui — ListenStatus
 *
 * The "we are listening" line of a setup flow: after the reader installs
 * something, it waits for the first signal back, then says it arrived, or
 * says what went wrong. It renders a state; the consumer decides which one.
 *
 * ## Anatomy
 *
 *   ListenStatus                      (div role="status" aria-live="polite" — data-min-viewport=320)
 *     ├─ indicator                    (data-slot="listen-status-indicator", aria-hidden)
 *     ├─ children                     (data-slot="listen-status-text" — the sentence)
 *     └─ detail                       (data-slot="listen-status-detail" — optional: the latest event, a fix)
 *
 * ## States
 *
 * | `status`   | Indicator                                   | Border      |
 * | ---------- | ------------------------------------------- | ----------- |
 * | `waiting`  | primary dot with a ring pinging behind it   | primary     |
 * | `received` | success check                               | success     |
 * | `error`    | destructive alert icon                      | destructive |
 *
 * `indicator` replaces the default for any state (a Spinner, say).
 *
 * ## Motion
 *
 * The waiting ring is `animate-ping` behind `motion-safe:` (1s, scales to 2
 * and fades, loops). It is the only motion, and it stops the moment the state
 * leaves `waiting`. Under reduced motion the dot is still.
 *
 * ## Layout
 *
 * The row reserves a control-height minimum, so swapping waiting for received
 * does not move what is below it (CLS 0).
 *
 * ## MIN_VIEWPORT — 320
 *
 * | Rule | Concept                  | Where in this file                                  |
 * | ---- | ------------------------ | --------------------------------------------------- |
 * | R4   | Extends native el        | `div` props                                         |
 * | R6   | data-slot per part       | listen-status / -indicator / -text / -detail        |
 * | R7   | cn + ...rest             | `cn(…, className)` + `{...props}`                   |
 * | R11  | ReactNode slots          | `children`, `indicator`, `detail`                   |
 * | R19  | Tokens only              | semantic colour tokens                              |
 * | R25  | Server component         | no hooks → no `'use client'`                        |
 */

import * as React from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';

import { cn } from '../lib/cn.js';

export const MIN_VIEWPORT = 320 as const;

export type ListenStatusState = 'waiting' | 'received' | 'error';

export type ListenStatusProps = React.ComponentProps<'div'> & {
  status: ListenStatusState;
  /** The sentence, e.g. "Waiting for the first event". */
  children: React.ReactNode;
  /** Replaces the default indicator for this state, e.g. `<Spinner decorative />`. */
  indicator?: React.ReactNode;
  /** Shown under the sentence: the latest event, or how to fix an error. */
  detail?: React.ReactNode;
};

const BORDER: Record<ListenStatusState, string> = {
  waiting: 'border-primary',
  received: 'border-success',
  error: 'border-destructive',
};

function DefaultIndicator({ status }: { status: ListenStatusState }) {
  if (status === 'received') return <CircleCheck className="text-success size-4" />;
  if (status === 'error') return <CircleAlert className="text-destructive size-4" />;
  return (
    <span className="relative flex size-3 items-center justify-center">
      <span className="border-primary absolute inline-flex size-3 rounded-full border-2 opacity-75 motion-safe:animate-ping" />
      <span className="bg-primary relative inline-flex size-2 rounded-full" />
    </span>
  );
}

export function ListenStatus({
  status,
  children,
  indicator,
  detail,
  className,
  ...props
}: ListenStatusProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="listen-status"
      data-status={status}
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn('flex flex-col gap-2', className)}
      {...props}
    >
      <div
        className={cn(
          'min-h-control inline-flex w-fit max-w-full items-center gap-2 rounded-md border px-3 py-1.5 text-sm',
          BORDER[status],
        )}
      >
        <span data-slot="listen-status-indicator" aria-hidden className="flex shrink-0">
          {indicator ?? <DefaultIndicator status={status} />}
        </span>
        <span data-slot="listen-status-text" className="min-w-0">
          {children}
        </span>
      </div>
      {detail ? (
        <div data-slot="listen-status-detail" className="text-muted-foreground min-w-0 text-sm">
          {detail}
        </div>
      ) : null}
    </div>
  );
}
