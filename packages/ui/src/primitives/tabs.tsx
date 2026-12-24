'use client';

/**
 * @interlace/ui — Tabs
 *
 * A tab bar and its panels. Wraps @base-ui/react/tabs: Base UI owns which tab
 * is selected, arrow-key roving focus and the tablist/tab/tabpanel ARIA; we
 * own the ruled list and the strand drawn under the selected tab.
 *
 * ## Anatomy
 *
 *   Tabs                             (Tabs.Root — flex-col gap-2, data-min-viewport=320)
 *     ├─ TabsList                    (Tabs.List — flat, one rule below, min-h-control, grows to hold its triggers)
 *     │    └─ TabsTrigger            (Tabs.Tab — flex-1, strand-a drawn on data-[active])
 *     └─ TabsContent                 (Tabs.Panel)
 *
 * The selected tab is drawn by `data-[active]` state attributes rather than
 * by a prop, so selection stays entirely upstream's — nothing in this file
 * reads or stores it.
 *
 * ## The strand
 *
 * One strand, `strand-a`, drawn from the inline start under the selected tab
 * (BRAND_PHILOSOPHY: draw, never slide). It is a border, not a fill, so forced
 * colours keep it.
 *
 * ## No overflow strategy
 *
 * `TabsList` is `w-fit` and every trigger is `flex-1 whitespace-nowrap`. A bar
 * with many tabs or long labels does not scroll, wrap or truncate — it grows.
 * Wrap the list in a horizontally scrollable container at the call site.
 *
 * ## MIN_VIEWPORT — 320
 *
 * Two or three short tabs fit 320px. The floor assumes that shape; long
 * labels are the caller's problem per the note above, not a reason to raise it.
 *
 * | Rule | Concept                          | Where in this file                                          |
 * | ---- | -------------------------------- | ----------------------------------------------------------- |
 * | R4   | Extends Base UI part props       | `React.ComponentProps<typeof BaseTabs.Root/List/Tab/Panel>` |
 * | R6   | data-slot per part               | tabs / tabs-list / tabs-trigger / tabs-content              |
 * | R7   | cn + ...rest                     | `cn('…', className)` + `{...props}` on every part           |
 * | R12  | Reuse over wrap                  | Base UI owns selection, roving focus and ARIA               |
 * | R14  | Declares min viewport            | `data-min-viewport={String(MIN_VIEWPORT)}` + exported const |
 * | R19  | Tokens only                      | `border-strand-a`, `text-muted-foreground`, `ring-ring`  |
 * | R25  | Client component                 | Required — Base UI Tabs ships client hooks                  |
 * | R26  | Keyboard contract                | arrow-key flow asserted by `Tabs.stories.tsx`, locked by `overlay-nav-keyboard-lock` |
 */

import * as React from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';

import { cn } from '../lib/cn.js';

/**
 * Minimum viable viewport (CSS px) — DESIGN_PRINCIPLES #14. The list is
 * `w-fit` with `flex-1` triggers, so a two- or three-tab bar fits 320px.
 * Consumers with long labels should wrap the list in a horizontally
 * scrollable container rather than raise this floor.
 */
export const MIN_VIEWPORT = 320 as const;

function Tabs({ className, ...props }: React.ComponentProps<typeof BaseTabs.Root>) {
  return (
    <BaseTabs.Root
      data-slot="tabs"
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn('flex flex-col gap-2', className)}
      {...props}
    />
  );
}

function TabsList({ className, ...props }: React.ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List
      data-slot="tabs-list"
      className={cn(
        'border-border text-muted-foreground inline-flex min-h-control w-fit flex-wrap items-stretch justify-center border-b',
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof BaseTabs.Tab>) {
  return (
    <BaseTabs.Tab
      data-slot="tabs-trigger"
      className={cn(
        "text-muted-foreground hover:text-foreground focus-visible:text-foreground data-[active]:text-foreground focus-visible:ring-ring focus-visible:outline-ring relative inline-flex min-h-target flex-1 items-center justify-center gap-2 rounded-sm px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-1 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-t-2 after:border-strand-a after:origin-left after:scale-x-0 after:transition-transform after:duration-(--duration-base) after:ease-move after:content-[''] rtl:after:origin-right motion-reduce:after:transition-none data-[active]:after:scale-x-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof BaseTabs.Panel>) {
  return (
    <BaseTabs.Panel
      data-slot="tabs-content"
      className={cn(
        // The panel takes focus (Tab from the list lands here), so it shows it.
        'flex-1 rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
