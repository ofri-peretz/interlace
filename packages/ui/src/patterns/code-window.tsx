'use client';

/**
 * @interlace/ui — CodeWindow + CodeWindowTitleBar
 *
 * Editor chrome for wrapping editor, terminal, or code-preview content: a
 * bordered `bg-card` box plus an optional title bar with the open file as a
 * tab and an actions slot.
 *
 * It is chrome only — it renders whatever you nest inside it and has no
 * opinion about the content.
 *
 * The strand on the tab marks the open file, the same way it marks the active
 * tab in `Tabs`. It is a still container: no typing animation, no prompt.
 *
 * ## Anatomy
 *
 *   CodeWindow                       (div — data-slot="code-window")
 *     ├─ CodeWindowTitleBar          (div — data-slot="code-window-title-bar")
 *     │   ├─ span                    (title — data-slot="code-window-tab")
 *     │   └─ span                    (actions — ms-auto)
 *     └─ children                    (the body: editor, <pre>, anything)
 *
 * ## No accessible name, deliberately
 *
 * The root is a bare `<div>`: no role, no label. That is the correct shape for
 * this component rather than a gap in it. It claims no role, so ARIA requires
 * it to expose no name — and an `aria-label` on a roleless `<div>` is ignored
 * by most of the mapping specs anyway, so adding one would buy a false sense
 * of coverage. Nothing is hidden either: the `title` slot is an ordinary
 * `<span>` whose text is read in document order like any other text, and the
 * body renders whatever you nest with its own semantics intact.
 *
 * If a particular window needs to be announced AS a region — a labelled
 * landmark a screen-reader user can jump to — that is a call-site decision
 * about that page's structure, so give it a role and a name there. Baking one
 * in would make every code sample on a docs page a landmark.
 *
 * There is also no `MIN_VIEWPORT`: the chrome is one border and a 40px bar, so
 * it inherits whatever width its container gives it.
 *
 * | Rule | Concept                     | Where in this file                                        |
 * | ---- | --------------------------- | --------------------------------------------------------- |
 * | R4   | Extends native el           | `React.ComponentProps<'div'>` on both parts               |
 * | R6   | data-slot per part          | `code-window` / `-title-bar` / `-tab`                     |
 * | R7   | className merged + ...rest  | `cn(BASE, className)` + `{...props}`                      |
 * | R10  | Composition seams           | `title` and `actions` are `ReactNode`, not strings        |
 * | R18  | Tailwind only               | zero inline `style`                                       |
 * | R19  | Tokens only                 | the tab uses `--strand-a`, `--card` and `--border`        |
 * | R25  | Client directive            | `'use client'` is declared although neither part uses a hook |
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';

function CodeWindow({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="code-window"
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card shadow-sm',
        // Code reads left to right on every page; the title bar follows the page.
        '[&_pre]:[direction:ltr]',
        // The frame clips, so a focusable body (a <pre tabIndex=0>) cannot show
        // its own ring. The frame shows it instead, 2px outside. Direct
        // children only: a nested editor draws its own.
        'ring-offset-background has-[>:focus-visible]:ring-2 has-[>:focus-visible]:ring-ring has-[>:focus-visible]:ring-offset-2',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface CodeWindowTitleBarProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /**
   * Optional title to display in the bar (typically a filename or rule id).
   * If omitted, the bar holds only the actions, for cases where a separate
   * header already names the content. Typed as
   * `ReactNode` (not the native HTML `title` attribute) so callers can
   * pass JSX such as a styled filename.
   */
  title?: React.ReactNode;
  /**
   * Optional trailing slot (right-aligned). Useful for a "copy" button or
   * a status indicator. Renders inside the title-bar row.
   */
  actions?: React.ReactNode;
}

function CodeWindowTitleBar({ className, title, actions, ...props }: CodeWindowTitleBarProps) {
  return (
    <div
      data-slot="code-window-title-bar"
      className={cn(
        'flex min-h-10 items-center gap-4 border-b border-border bg-muted/50',
        className,
      )}
      {...props}
    >
      {title && (
        <span
          data-slot="code-window-tab"
          className="flex min-w-0 items-center self-stretch border-e border-t-2 border-border border-t-strand-a bg-card px-4 font-mono text-xs text-foreground"
        >
          <span className="truncate">{title}</span>
        </span>
      )}
      {actions && <span className="ms-auto flex shrink-0 items-center gap-2 pe-4">{actions}</span>}
    </div>
  );
}

export { CodeWindow, CodeWindowTitleBar };
export type { CodeWindowTitleBarProps };
