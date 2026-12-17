/**
 * @interlace/ui — HandoffNotice
 *
 * The "done here, carry on over there" screen: a browser tab that finished
 * its part of a flow (consent granted, sign-in complete) and tells the reader
 * where to go next: back to their terminal or their app, with the command to
 * run when there is one.
 *
 * ## Anatomy
 *
 *   HandoffNotice                       (section — data-slot="handoff-notice")
 *     ├─ icon                           (data-slot="handoff-notice-icon", aria-hidden)
 *     ├─ h1 title
 *     ├─ body                           (children)
 *     └─ CodeBlock                      (only with `command`)
 *
 * Server component: nothing here is interactive except the `CodeBlock`'s own
 * copy button.
 *
 * ## MIN_VIEWPORT — 320
 *
 * One centred column, `max-w-prose`; the command scrolls inside its block.
 *
 * | Rule | Concept                  | Where in this file                                  |
 * | ---- | ------------------------ | --------------------------------------------------- |
 * | R4   | Extends native el        | `section` props                                     |
 * | R5   | data-testid required     | `'data-testid'`; command derives `{id}-command`     |
 * | R6   | data-slot per part       | handoff-notice / -icon                              |
 * | R11  | Slots are ReactNode      | `icon`, `title`, `children`                         |
 * | R12  | Reuse primitives         | `CodeBlock`                                         |
 * | R24  | Neutral copy             | no default words; the product writes them           |
 */

import * as React from "react";
import { CircleCheck } from "lucide-react";

import { cn } from "../lib/cn.js";
import { CodeBlock } from "../primitives/code-block.js";

export const MIN_VIEWPORT = 320 as const;

export interface HandoffNoticeProps extends Omit<
  React.ComponentPropsWithoutRef<"section">,
  "title"
> {
  "data-testid": string;
  /** The mark above the title. @default a check */
  icon?: React.ReactNode;
  title: React.ReactNode;
  /** One or two sentences: where to go next. Children are the body. */
  /** A command to run next, shown in a copyable block. */
  command?: string;
  /** Language of `command`. @default 'bash' */
  commandLanguage?: string;
}

export function HandoffNotice({
  icon,
  title,
  command,
  commandLanguage = "bash",
  children,
  className,
  "data-testid": testId,
  ...props
}: HandoffNoticeProps) {
  return (
    <section
      data-slot="handoff-notice"
      data-testid={testId}
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn(
        "mx-auto flex w-full max-w-prose flex-col items-center gap-4 px-4 text-center sm:px-6",
        className,
      )}
      {...props}
    >
      <span
        data-slot="handoff-notice-icon"
        aria-hidden
        className="flex size-12 items-center justify-center rounded-full bg-success/10 text-success [&_svg]:size-6"
      >
        {icon ?? <CircleCheck />}
      </span>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">
        {title}
      </h1>
      {children ? (
        <div className="text-muted-foreground">{children}</div>
      ) : null}
      {command ? (
        <div data-testid={`${testId}-command`} className="w-full text-start">
          <CodeBlock language={commandLanguage}>{command}</CodeBlock>
        </div>
      ) : null}
    </section>
  );
}
