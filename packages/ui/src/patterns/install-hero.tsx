'use client';

/**
 * @interlace/ui — InstallHero
 *
 * A developer-tool hero whose primary action is the install command itself,
 * with the docs as the secondary action (the pattern on Vercel, Clerk and
 * Claude Code's pages). Built on `Hero`: the command row and docs link are
 * its `actions`, and `visual` is its media slot (a terminal replay, a
 * screenshot, an agent run).
 *
 * The headline is a promise in twelve words or fewer; a longer one warns in
 * development, since it wraps to a third line at 320px.
 *
 * ## Anatomy
 *
 *   <section data-slot="hero">                       (Hero)
 *     <h1>{headline}</h1> <p>{body}</p>
 *     <div data-slot="install-hero-command">
 *       <code>$ {command}</code> <button data-slot="install-hero-copy">Copy</button>
 *     </div>
 *     <a data-slot="install-hero-docs" href={docsHref}>{docsLabel}</a>
 *     [visual]
 *   </section>
 *
 * ## Motion
 *
 * None on entry: the hero is the first paint. The copy button's press scale
 * is `motion-safe` only.
 *
 * ## MIN_VIEWPORT — 320
 *
 * The command scrolls inside its own row instead of widening the page.
 *
 * | Rule | Concept                 | Where in this file                         |
 * | ---- | ----------------------- | ------------------------------------------ |
 * | R4   | Extends native el       | Hero's `React.ComponentProps<'section'>`   |
 * | R6   | data-slot per part      | install-hero-command, -copy, -docs         |
 * | R14  | Declares min viewport   | `MIN_VIEWPORT` (Hero writes the attribute) |
 * | R26  | A11y                    | copy button names its state, aria-live     |
 */

import { Check, Copy } from 'lucide-react';
import * as React from 'react';

import { copyText } from '../lib/clipboard.js';
import { cn } from '../lib/cn.js';
import { useTimeout } from '../lib/timers.js';
import { Button } from '../primitives/button.js';
import { Hero } from './hero.js';

// Bundlers replace `process.env.NODE_ENV` at build time; this only types it, with no @types/node.
declare const process: { env: { NODE_ENV?: string } };

export const MIN_VIEWPORT = 320 as const;

/** The most words a headline holds before it wraps to a third line at 320px. */
export const HEADLINE_MAX_WORDS = 12;

const COPIED_RESET_MS = 1500;

type InstallHeroProps = Omit<
  React.ComponentProps<typeof Hero>,
  'headline' | 'actions' | 'media'
> & {
  /** The promise, twelve words or fewer. */
  headline: string;
  /** The exact command a reader pastes into a terminal, without the `$`. */
  command: string;
  /** Where the docs live; the secondary action. */
  docsHref: string;
  /** @default 'Read the docs' */
  docsLabel?: React.ReactNode;
  /** Right-column visual: a terminal replay, a screenshot, an agent run. */
  visual?: React.ReactNode;
  /** Fired after a successful clipboard write, with the text copied. */
  onCopied?: (text: string) => void;
};

function InstallHero({
  headline,
  command,
  docsHref,
  docsLabel = 'Read the docs',
  visual,
  onCopied,
  ...props
}: InstallHeroProps) {
  const [copied, setCopied] = React.useState(false);
  const reset = useTimeout();

  if (
    process.env.NODE_ENV !== 'production' &&
    headline.trim().split(/\s+/).length > HEADLINE_MAX_WORDS
  ) {
    console.warn(`InstallHero: headline has more than ${HEADLINE_MAX_WORDS} words: "${headline}"`);
  }

  const handleCopy = async () => {
    // No clipboard (insecure context): stay on "Copy"; the command is still selectable.
    if (!(await copyText(command))) return;
    setCopied(true);
    onCopied?.(command);
    reset.set(() => setCopied(false), COPIED_RESET_MS);
  };

  return (
    <Hero
      data-min-viewport={String(MIN_VIEWPORT)}
      headline={headline}
      media={visual}
      actions={
        <>
          <div
            data-slot="install-hero-command"
            className="flex min-w-0 max-w-full items-center gap-2 rounded-lg border border-border bg-muted/50 ps-4 pe-2"
          >
            <code dir="ltr" className="min-w-0 break-all py-2 font-mono text-code">
              <span aria-hidden className="select-none text-muted-foreground">
                ${' '}
              </span>
              {command}
            </code>
            <button
              type="button"
              data-slot="install-hero-copy"
              onClick={handleCopy}
              aria-label={copied ? 'Copied' : 'Copy install command'}
              className={cn(
                'inline-flex size-control shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground',
                'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                'transition-[color,scale] motion-safe:active:scale-[0.97]',
              )}
            >
              {copied ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              <span aria-live="polite" className="sr-only">
                {copied ? 'Copied' : ''}
              </span>
            </button>
          </div>
          <Button variant="link" data-slot="install-hero-docs" render={<a href={docsHref} />}>
            {docsLabel}
          </Button>
        </>
      }
      {...props}
    />
  );
}
InstallHero.displayName = 'InstallHero';

export { InstallHero };
export type { InstallHeroProps };
