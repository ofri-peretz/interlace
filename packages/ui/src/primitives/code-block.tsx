'use client';

/**
 * @interlace/ui — CodeBlock
 *
 * Fenced code block with a title bar (title left, language tag + copy button
 * right). The copy action shells out to `navigator.clipboard.writeText` and
 * flips an inline "Copied" affordance for 1.5s — the only piece of state
 * this primitive owns. Everything else is structural: a `<figure>` wrapping
 * a `<pre><code class="language-{lang}">`, ready for any downstream syntax
 * highlighter (Shiki, Prism, hand-rolled — we don't care).
 *
 * The header ALWAYS renders — the copy button needs a home even when
 * `title` and `language` are both absent. A snippet too small to deserve
 * the header bar is a snippet that should be a plain inline `<code>`,
 * not a CodeBlock.
 *
 * ## Anatomy
 *
 *   CodeBlock                          (figure — data-min-viewport=320)
 *     ├─ figcaption                    (header bar; always rendered)
 *     │   ├─ {title}                   (left)
 *     │   ├─ {language tag}            (right)
 *     │   └─ <button> "Copy" / "Copied" (right; client-only)
 *     └─ <pre>
 *         └─ <code class="language-{lang}">{children}</code>
 *
 * ## MIN_VIEWPORT — 320
 *
 * Code blocks are the load-bearing surface of a docs site and MUST work on
 * a 320 CSS-px phone. We never wrap content (would shred indentation) — we
 * `overflow-x-auto` instead, so a narrow viewport gets a horizontally
 * scrollable block rather than mangled syntax.
 *
 * ## Notation contract (highlighted / diff lines)
 *
 * Shiki's `transformerNotationHighlight` / `transformerNotationDiff` mark
 * line spans with `highlighted`, `diff add`, `diff remove`. The block does
 * no highlighting itself (unchanged), but it OWNS how those marks look:
 * token-backed washes that hold in both themes, a `+` / `-` gutter marker
 * so a diff is never color-alone (COLOR_PHILOSOPHY), and edge-to-edge
 * bleed through the pre's padding. Any highlighter emitting the same
 * classes gets the same treatment — the contract is the class names.
 *
 * Removed lines are the OLD code: the copy button yields the post-diff
 * state (`.diff.remove` is skipped), and `select-none` nudges
 * drag-selection the same way. The button is the guarantee — CSS
 * `user-select` is a hint engines apply unevenly (Ctrl+A still selects
 * everything), not a clipboard barrier.
 *
 * | Rule | Concept                          | Where in this file                                          |
 * | ---- | -------------------------------- | ----------------------------------------------------------- |
 * | R4   | Extends native el                | `React.ComponentProps<'figure'> & CodeBlockProps`           |
 * | R6   | data-slot per part               | code-block / code-block-header / code-block-title / code-block-language / code-block-copy / code-block-pre / code-block-code |
 * | R7   | className merged + ...rest       | `cn(BASE, className)` + `{...props}`                        |
 * | R8   | No isXxx; props are scalars      | `title?` / `language?` only — no boolean variants           |
 * | R10  | Composition seam                 | `title` / `language` slots accept ReactNode                 |
 * | R14  | Declares min viewport            | `data-min-viewport={String(MIN_VIEWPORT)}` + exported const |
 * | R18  | Tailwind only                    | Zero inline `style`; utility classes only                   |
 * | R19  | Tokens only                      | `bg-card` / `border-border` / `rounded-lg` / `p-6` / `text-code` |
 * | R20  | AA contrast                      | foreground on card surface (semantic tokens, AA-clean)      |
 * | R25  | Client component                 | Owns `useState` for the copy affordance                     |
 * | R26  | A11y                             | Copy button has accessible label + aria-live region for state |
 */

import * as React from 'react';
import { Check, Copy } from 'lucide-react';

import { cn } from '../lib/cn.js';
import { copyText } from '../lib/clipboard.js';
import { useTimeout } from '../lib/timers.js';
import { Skeleton } from './skeleton.js';

export const MIN_VIEWPORT = 320 as const;

const COPIED_RESET_MS = 1500;

/**
 * Notation line styles — see "Notation contract" in the header. Decorated
 * lines bleed through the pre's `p-6` padding via the inline-block +
 * negative-margin recipe (the same one VitePress ships); the bleed width
 * tracks the `--spacing-md` token so a padding change cannot desync it.
 * Diff markers sit absolutely in the bled padding gutter, so code
 * alignment across marked and unmarked lines is untouched.
 * `select-none` on removed lines is best-effort UX for drag-selection —
 * see the header note; the copy button is the reliable post-diff path.
 */
const NOTATION_LINES = cn(
  '[&_.line.highlighted]:relative [&_.line.highlighted]:inline-block [&_.line.highlighted]:-mx-6 [&_.line.highlighted]:px-6 [&_.line.highlighted]:w-[calc(100%_+_--spacing(12))]',
  '[&_.line.diff]:relative [&_.line.diff]:inline-block [&_.line.diff]:-mx-6 [&_.line.diff]:px-6 [&_.line.diff]:w-[calc(100%_+_--spacing(12))]',
  '[&_.line.highlighted]:bg-accent',
  '[&_.line.diff.add]:bg-success/15',
  '[&_.line.diff.remove]:bg-destructive/10 [&_.line.diff.remove]:select-none',
  '[&_.line.diff]:before:absolute [&_.line.diff]:before:start-2',
  "[&_.line.diff.add]:before:content-['+'] [&_.line.diff.add]:before:text-success",
  "[&_.line.diff.remove]:before:content-['-'] [&_.line.diff.remove]:before:text-destructive",
);

/**
 * textContent minus `.diff.remove` lines — copying a diff must yield the
 * post-diff (fixed) code, never the removed line someone is being told to
 * delete.
 *
 * Newline handling is shape-tolerant, not Shiki-specific: Shiki emits the
 * line's newline as a SIBLING text node after the span, so when that shape
 * is present the leading `\n` is trimmed off the sibling and no blank line
 * survives the removal. A highlighter that instead embeds the newline
 * inside the line span needs no cleanup — removing the span removes its
 * newline — and the guard simply never fires.
 */
function copyableText(code: HTMLElement | null): string {
  if (!code) return '';
  if (!code.querySelector('.line.diff.remove')) return code.textContent ?? '';
  const clone = code.cloneNode(true) as HTMLElement;
  for (const line of clone.querySelectorAll('.line.diff.remove')) {
    const next = line.nextSibling;
    if (next?.nodeType === Node.TEXT_NODE && next.textContent?.startsWith('\n')) {
      next.textContent = next.textContent.slice(1);
    }
    line.remove();
  }
  return clone.textContent ?? '';
}

/**
 * Line numbers sit in their own gutter, outside the tint of a diff row, so a
 * `+` or `-` keeps its place. They are CSS counters: never selected, never
 * copied, and silent to a screen reader (the empty alt after the slash). A
 * removed line has no number, so the numbers match the file after the diff.
 */
const LINE_NUMBERS = cn(
  'ps-18 [counter-reset:line]',
  '[&_.line]:relative [&_.line:not(.remove)]:[counter-increment:line]',
  "[&_.line]:after:content-[counter(line)_/_''] [&_.line]:after:absolute [&_.line]:after:top-0 [&_.line]:after:-start-16",
  '[&_.line]:after:w-8 [&_.line]:after:text-end [&_.line]:after:tabular-nums [&_.line]:after:text-muted-foreground',
  // A decorated row starts 6 units further out, so its number moves 6 back in.
  '[&_.line.diff]:after:-start-10 [&_.line.highlighted]:after:-start-10',
  '[&_.line.diff.remove]:after:content-none',
);

/** A plain string has no `.line` spans to number, so give it the ones Shiki would. */
function numbered(source: string): React.ReactNode {
  return source
    .replace(/\n$/, '')
    .split('\n')
    .map((line, i) => (
      <React.Fragment key={i}>
        {i > 0 ? '\n' : null}
        <span className="line">{line}</span>
      </React.Fragment>
    ));
}

type CodeBlockProps = Omit<React.ComponentProps<'figure'>, 'title' | 'children'> & {
  /** Optional header title — usually a filename like `eslint.config.mjs`. */
  title?: React.ReactNode;
  /** Optional language tag — lowercases into `language-{lang}` on `<code>`. */
  language?: string;
  /**
   * The fenced code source — a string, JSX, or pre-highlighted markup.
   * Optional when `loading={true}` (the skeleton has no content to render).
   */
  children?: React.ReactNode;
  /**
   * Number the lines. Works on a plain string and on Shiki-shaped markup
   * (one `.line` per line).
   * @default false
   */
  lineNumbers?: boolean;
  /**
   * When true, render a `<Skeleton variant="code-block" />` (multi-line
   * monospace silhouette) in place of the figure. Useful while a Shiki
   * highlight or fetch resolves.
   */
  loading?: boolean;
  /**
   * Fired after a SUCCESSFUL clipboard write, with the exact text that
   * was copied — the measurement seam for consumers (a copy affordance
   * that can't be measured contradicts the receipts doctrine).
   *
   * Named `onCopied` (past tense), not `onCopy` (R17 — documented
   * deviation): the native `onCopy` clipboard event already reaches the
   * root `<figure>` via `...props` and fires on selection-copy too;
   * this seam reports only the button's completed write.
   */
  onCopied?: (text: string) => void;
};

const CodeBlock = React.forwardRef<HTMLElement, CodeBlockProps>(
  (
    { className, title, language, children, lineNumbers = false, loading, onCopied, ...props },
    ref,
  ) => {
    // Hooks must run unconditionally per React rules — the loading
    // early-return goes AFTER hook declarations so the call order is
    // stable across renders when `loading` flips.
    const [copied, setCopied] = React.useState(false);
    const reset = useTimeout();
    const codeRef = React.useRef<HTMLElement>(null);

    // `useTimeout` clears the pending reset timer on unmount so we don't setState on a
    // detached node (R25 — client component must clean up its own side-effects).

    const handleCopy = React.useCallback(async () => {
      // Pull the raw text out of children. Strings copy directly; for nodes
      // we fall back to the textContent of the rendered <code>. We capture
      // it lazily here so a pre-highlighted JSX child still copies cleanly.
      const text = typeof children === 'string' ? children : copyableText(codeRef.current);

      // No clipboard API, or it rejected (insecure context, sandboxed iframe):
      // do NOT flip "Copied". An affordance that claims success without a
      // write happening is a lie — the snippet stays selectable and manual
      // copy still works. `copyText` resolves false rather than throwing.
      if (!(await copyText(text))) return;
      setCopied(true);
      onCopied?.(text);
      reset.set(() => setCopied(false), COPIED_RESET_MS);
    }, [children, onCopied, reset]);

    // Loading early-return AFTER all hooks (useState, useEffect,
    // useCallback, useRef) so hook order stays stable across renders.
    if (loading) {
      return (
        <Skeleton
          variant="code-block"
          data-slot="code-block"
          data-min-viewport={String(MIN_VIEWPORT)}
          className={className}
        />
      );
    }

    const langClass = language ? `language-${language}` : undefined;

    return (
      <figure
        ref={ref}
        data-slot="code-block"
        data-min-viewport={String(MIN_VIEWPORT)}
        data-language={language ?? undefined}
        data-line-numbers={lineNumbers ? '' : undefined}
        className={cn('bg-card border-border overflow-hidden rounded-lg border', className)}
        {...props}
      >
        {/* Always rendered — the copy button needs a home (see the
            header docs above). */}
        <figcaption
          data-slot="code-block-header"
          className={cn(
            'border-border flex items-center justify-between gap-4 border-b px-6 py-2',
            'text-ui-sm text-muted-foreground',
          )}
        >
          <span
            data-slot="code-block-title"
            className="min-w-0 truncate font-medium text-foreground"
          >
            {title}
          </span>
          <div className="flex items-center gap-4">
            {language ? (
              <span data-slot="code-block-language" className="font-mono uppercase tracking-wide">
                {language}
              </span>
            ) : null}
            <button
              type="button"
              data-slot="code-block-copy"
              onClick={handleCopy}
              aria-label={copied ? 'Copied' : 'Copy code to clipboard'}
              className={cn(
                'motion-safe:active:scale-[0.97] inline-flex items-center gap-2 rounded-lg px-2 py-2',
                'text-ui-sm text-muted-foreground hover:text-foreground',
                'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                'transition-[color,background-color,border-color,scale]',
              )}
            >
              {copied ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </figcaption>
        <pre
          data-slot="code-block-pre"
          // tabIndex=0 keeps overflow scroll keyboard-reachable per axe
          // `scrollable-region-focusable` (WCAG 2.1.1). On narrow viewports
          // this lets keyboard users scroll the snippet sideways with arrow
          // keys; the focus-visible ring is the standard DS contract.
          tabIndex={0}
          className={cn(
            'overflow-x-auto p-6',
            'text-code font-mono text-foreground',
            'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            NOTATION_LINES,
            lineNumbers && LINE_NUMBERS,
          )}
        >
          <code ref={codeRef} data-slot="code-block-code" className={langClass}>
            {lineNumbers && typeof children === 'string' ? numbered(children) : children}
          </code>
        </pre>
      </figure>
    );
  },
);
CodeBlock.displayName = 'CodeBlock';

export { CodeBlock };
export type { CodeBlockProps };
