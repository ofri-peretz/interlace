/**
 * @interlace/ui — Breadcrumb
 *
 * A server-rendered, semantically-tagged trail of ancestor links. The
 * compositional API mirrors the shadcn surface so consumers swap drop-in, and
 * `BreadcrumbLink` keeps a server-safe `asChild` seam (`React.cloneElement`,
 * NOT Base UI `useRender`) so the whole tree stays an RSC and composes with
 * `next/link` without forcing a client boundary.
 *
 * Anatomy:
 *   Breadcrumb (nav[aria-label="breadcrumb"], data-min-viewport)
 *     └─ BreadcrumbList (ol)
 *         ├─ BreadcrumbItem (li)
 *         │   └─ BreadcrumbLink (a, or asChild = cloned child)
 *         ├─ BreadcrumbSeparator (li[role="presentation"] · ChevronRight)
 *         ├─ BreadcrumbItem
 *         │   └─ BreadcrumbPage (span[aria-current="page"])
 *         └─ BreadcrumbEllipsis (span · MoreHorizontal + sr-only `label`, "More" by default)
 *
 * | Rule | Concept                          | Where in this file                                   |
 * | ---- | -------------------------------- | ---------------------------------------------------- |
 * | R4   | Extends native els               | Every part extends `React.ComponentProps<'…'>`       |
 * | R6   | data-slot on every part          | data-slot="breadcrumb" / "-list" / "-item" / …       |
 * | R7   | className merged + ...rest       | `cn(BASE, className)` + `{...props}` on every part   |
 * | R10  | Composition seam                 | BreadcrumbLink accepts `asChild` (server-safe slot)  |
 * | R13  | Ecosystem first                  | Lucide icons (ChevronRight / MoreHorizontal)         |
 * | R18  | Tailwind only                    | Zero inline style                                    |
 * | R19  | Tokens only                      | gap-2 / text-ui-sm / text-muted-foreground / size-4 |
 * | R20  | AA contrast                      | foreground vs muted-foreground; AA-cleared tokens    |
 * | R25  | Server component                 | No hooks → no 'use client'                           |
 * | R26  | A11y from native els             | `nav` + ordered list + `aria-current` + role         |
 *
 * MIN_VIEWPORT=480 rationale: a 3-segment trail with 24-32ch labels collapses
 * onto the next line under ~480px. Below that, the consumer is expected to
 * either truncate via `lineClamp` on the link text or collapse with
 * `<BreadcrumbEllipsis />` between the first and last items.
 */

import * as React from 'react';
import { ChevronRight, MoreHorizontal } from 'lucide-react';

import { cn } from '../lib/cn.js';

/** Minimum viable viewport width (px). Exposed so consumers can mirror it. */
export const MIN_VIEWPORT = 480;

// On a brand band (Section tone="brand") the page's muted and foreground
// greys sit on the primary fill at about 1.2:1. Every part takes the band's
// own text colour instead, which the theme already holds to AA on primary;
// the current page keeps its weight, and a link hover underlines rather than
// changing colour.
const ON_BAND = 'in-[[data-slot=section][data-tone=brand]]:text-current';

// ─────────────────────────────────────────────────────────────────
// Breadcrumb (root <nav>)
// ─────────────────────────────────────────────────────────────────
interface BreadcrumbProps extends React.ComponentProps<'nav'> {}

const Breadcrumb = React.forwardRef<HTMLElement, BreadcrumbProps>(
  ({ className, ...props }, ref) => {
    return (
      <nav
        ref={ref}
        aria-label="breadcrumb"
        data-slot="breadcrumb"
        data-min-viewport={String(MIN_VIEWPORT)}
        className={cn(className)}
        {...props}
      />
    );
  },
);
Breadcrumb.displayName = 'Breadcrumb';

// ─────────────────────────────────────────────────────────────────
// BreadcrumbList (<ol>)
// ─────────────────────────────────────────────────────────────────
interface BreadcrumbListProps extends React.ComponentProps<'ol'> {}

const BreadcrumbList = React.forwardRef<HTMLOListElement, BreadcrumbListProps>(
  ({ className, ...props }, ref) => {
    return (
      <ol
        ref={ref}
        data-slot="breadcrumb-list"
        className={cn(
          'text-muted-foreground flex flex-wrap items-center gap-2 text-ui-sm break-words',
          ON_BAND,
          className,
        )}
        {...props}
      />
    );
  },
);
BreadcrumbList.displayName = 'BreadcrumbList';

// ─────────────────────────────────────────────────────────────────
// BreadcrumbItem (<li>)
// ─────────────────────────────────────────────────────────────────
interface BreadcrumbItemProps extends React.ComponentProps<'li'> {}

const BreadcrumbItem = React.forwardRef<HTMLLIElement, BreadcrumbItemProps>(
  ({ className, ...props }, ref) => {
    return (
      <li
        ref={ref}
        data-slot="breadcrumb-item"
        className={cn('inline-flex items-center gap-2', className)}
        {...props}
      />
    );
  },
);
BreadcrumbItem.displayName = 'BreadcrumbItem';

// ─────────────────────────────────────────────────────────────────
// BreadcrumbLink (<a>, or cloned child when asChild)
// ─────────────────────────────────────────────────────────────────
type BreadcrumbLinkProps = React.ComponentProps<'a'> & {
  /**
   * Render as the passed child element (e.g. `<Link href="…">`) — useful when
   * composing with a routing primitive. Server-safe slot: we `cloneElement`
   * the single React element child and merge our data-slot + className onto
   * it. NOT Base UI useRender (which would flip this tree to client).
   */
  asChild?: boolean;
};

const BreadcrumbLink = React.forwardRef<HTMLAnchorElement, BreadcrumbLinkProps>(
  ({ asChild, className, children, ...props }, ref) => {
    const baseClass = cn(
      // The link stays text-sized; an invisible pad takes the tap, at least
      // --spacing-target (24px, or 44px under data-density="comfortable").
      "hover:text-foreground in-[[data-slot=section][data-tone=brand]]:hover:text-current in-[[data-slot=section][data-tone=brand]]:hover:underline underline-offset-4 relative transition-colors after:absolute after:top-1/2 after:left-1/2 after:min-h-target after:min-w-target after:size-full after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']",
      className,
    );

    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<{
        className?: string;
      }>;
      return React.cloneElement(child, {
        ...props,
        ...child.props,
        ref,
        'data-slot': 'breadcrumb-link',
        className: cn(baseClass, child.props.className),
      } as React.HTMLAttributes<HTMLElement>);
    }

    return (
      <a ref={ref} data-slot="breadcrumb-link" className={baseClass} {...props}>
        {children}
      </a>
    );
  },
);
BreadcrumbLink.displayName = 'BreadcrumbLink';

// ─────────────────────────────────────────────────────────────────
// BreadcrumbPage (<span aria-current="page">) — the current node.
// ─────────────────────────────────────────────────────────────────
interface BreadcrumbPageProps extends React.ComponentProps<'span'> {}

const BreadcrumbPage = React.forwardRef<HTMLSpanElement, BreadcrumbPageProps>(
  ({ className, ...props }, ref) => {
    return (
      <span
        ref={ref}
        role="link"
        aria-disabled="true"
        aria-current="page"
        data-slot="breadcrumb-page"
        className={cn('text-foreground font-medium', ON_BAND, className)}
        {...props}
      />
    );
  },
);
BreadcrumbPage.displayName = 'BreadcrumbPage';

// ─────────────────────────────────────────────────────────────────
// BreadcrumbSeparator (<li role="presentation">) — decorative chevron.
// ─────────────────────────────────────────────────────────────────
interface BreadcrumbSeparatorProps extends React.ComponentProps<'li'> {}

const BreadcrumbSeparator = React.forwardRef<
  HTMLLIElement,
  BreadcrumbSeparatorProps
>(({ className, children, ...props }, ref) => {
  return (
    <li
      ref={ref}
      role="presentation"
      aria-hidden="true"
      data-slot="breadcrumb-separator"
      className={cn(
        'text-muted-foreground inline-flex items-center [&>svg]:size-4 rtl:[&>svg]:-scale-x-100',
        ON_BAND,
        className,
      )}
      {...props}
    >
      {children ?? <ChevronRight />}
    </li>
  );
});
BreadcrumbSeparator.displayName = 'BreadcrumbSeparator';

// ─────────────────────────────────────────────────────────────────
// BreadcrumbEllipsis (<span>) — collapsed-trail marker.
// ─────────────────────────────────────────────────────────────────
interface BreadcrumbEllipsisProps extends React.ComponentProps<'span'> {
  /** The word for the hidden segments. Translate it with the page. @default 'More' */
  label?: string;
}

const BreadcrumbEllipsis = React.forwardRef<
  HTMLSpanElement,
  BreadcrumbEllipsisProps
>(({ className, label = 'More', ...props }, ref) => {
  return (
    // `aria-hidden` sits on the glyph, not the wrapper, as in
    // PaginationEllipsis: on the wrapper it silenced `label` too, so the
    // collapsed segments (and a menu trigger wrapping this) had no name.
    <span
      ref={ref}
      data-slot="breadcrumb-ellipsis"
      className={cn(
        'text-muted-foreground inline-flex size-4 items-center justify-center',
        className,
      )}
      {...props}
    >
      <MoreHorizontal aria-hidden className="size-4" />
      <span className="sr-only">{label}</span>
    </span>
  );
});
BreadcrumbEllipsis.displayName = 'BreadcrumbEllipsis';

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
};
export type {
  BreadcrumbProps,
  BreadcrumbListProps,
  BreadcrumbItemProps,
  BreadcrumbLinkProps,
  BreadcrumbPageProps,
  BreadcrumbSeparatorProps,
  BreadcrumbEllipsisProps,
};
