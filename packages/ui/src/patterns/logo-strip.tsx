/**
 * @interlace/ui — LogoStrip
 *
 * The row of customer or integration logos that follows a hero (Clerk, Port,
 * Claude Code). Static on purpose: a marquee breaks the 200ms entry ceiling,
 * moves forever under reduced motion, and hides most logos most of the time.
 *
 * ## Anatomy
 *
 *   <section data-slot="logo-strip" aria-labelledby>
 *     <p data-slot="logo-strip-label">{label}</p>
 *     <ul data-slot="logo-strip-list">
 *       <li data-slot="logo-strip-item">[<a>] <img alt={name}> | {mark} <span sr-only>{name}</span> [</a>]</li> …
 *     </ul>
 *   </section>
 *
 * Logos sit muted so the strip reads as evidence, not as competing calls to
 * action; a logo lifts to full strength on hover only when it is a link.
 *
 * ## Motion
 *
 * None.
 *
 * ## MIN_VIEWPORT — 320
 *
 * The list wraps; at 320px it is two or three logos a row.
 *
 * | Rule | Concept                 | Where in this file                    |
 * | ---- | ----------------------- | ------------------------------------- |
 * | R4   | Extends native el       | `React.ComponentProps<'section'>`     |
 * | R6   | data-slot per part      | logo-strip, -label, -list, -item      |
 * | R14  | Declares min viewport   | `data-min-viewport` + exported const  |
 * | R26  | A11y                    | every logo has a name: alt or sr-only |
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';

export const MIN_VIEWPORT = 320 as const;

interface Logo {
  /** The company or product name; the logo's accessible name. */
  name: string;
  /** An image URL. Give `src` or `mark`. */
  src?: string;
  /** An inline mark (an SVG component) instead of an image. */
  mark?: React.ReactNode;
  /** Makes the logo a link, e.g. to a case study. */
  href?: string;
}

interface LogoStripProps extends React.ComponentProps<'section'> {
  logos: Logo[];
  /** The line above the logos. @default 'Trusted by teams at' */
  label?: React.ReactNode;
}

function LogoStrip({ logos, label = 'Trusted by teams at', className, ...props }: LogoStripProps) {
  const labelId = React.useId();
  return (
    <section
      data-slot="logo-strip"
      data-min-viewport={String(MIN_VIEWPORT)}
      aria-labelledby={labelId}
      className={cn('flex w-full flex-col items-center gap-6 py-8', className)}
      {...props}
    >
      <p id={labelId} data-slot="logo-strip-label" className="text-ui-sm text-muted-foreground">
        {label}
      </p>
      <ul
        data-slot="logo-strip-list"
        className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6"
      >
        {logos.map((logo) => {
          const face = logo.src ? (
            <img src={logo.src} alt={logo.name} className="h-6 w-auto max-w-32 object-contain" />
          ) : (
            <>
              <span aria-hidden className="flex h-6 items-center [&_svg]:h-full [&_svg]:w-auto">
                {logo.mark}
              </span>
              <span className="sr-only">{logo.name}</span>
            </>
          );
          return (
            <li
              key={logo.name}
              data-slot="logo-strip-item"
              className="flex items-center text-muted-foreground opacity-80 grayscale"
            >
              {logo.href ? (
                <a
                  href={logo.href}
                  className="flex items-center rounded-sm transition-[opacity,filter] hover:opacity-100 hover:grayscale-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {face}
                </a>
              ) : (
                face
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
LogoStrip.displayName = 'LogoStrip';

export { LogoStrip };
export type { Logo, LogoStripProps };
