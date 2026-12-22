/**
 * @interlace/ui — FeatureGrid
 *
 * Grid of small "feature" cards: icon + title + 1-2 line description.
 * The shape every landing page reaches for to spell out "what we do" in
 * 3-6 cells. Server component, no hooks.
 *
 * ## Anatomy
 *
 *   <section data-slot="feature-grid" data-min-viewport="320">
 *     <Container><Grid cols={3}>{features.map(...)}</Grid></Container>
 *   </section>
 *
 * | Rule | Concept                          | Where in this file                                          |
 * | ---- | -------------------------------- | ----------------------------------------------------------- |
 * | R4   | Extends native el                | `React.ComponentProps<'section'>` + FeatureGrid props       |
 * | R6   | data-slot on root                | `data-slot="feature-grid"` + `data-slot="feature"` per cell |
 * | R7   | className merged + ...rest       | `cn(BASE, className)` + `{...props}`                        |
 * | R10  | Composition seam (slots)         | `features` array of {icon, title, description}              |
 * | R14  | Declares min viewport            | `data-min-viewport={String(MIN_VIEWPORT)}` + exported const |
 * | R18  | Tailwind only                    | Zero inline `style`                                         |
 * | R19  | Tokens only                      | spacing + radius + token colours                            |
 * | R20  | AA contrast                      | foreground on background                                    |
 * | R25  | Server component                 | No hooks                                                    |
 * | R26  | A11y                             | `<section>` landmark; icons aria-hidden, titles as h3       |
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';
import { Container } from '../primitives/container.js';
import { Grid } from '../primitives/grid.js';
import { Skeleton } from '../primitives/skeleton.js';
import { Stack } from '../primitives/stack.js';
import { Typography } from '../primitives/typography.js';

export const MIN_VIEWPORT = 320 as const;

interface FeatureItem {
  /** Decorative icon — typically a lucide icon, marked aria-hidden. */
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Optional CTA inside the card. */
  action?: React.ReactNode;
}

interface FeatureGridProps extends Omit<React.ComponentProps<'section'>, 'title'> {
  /** Section title (renders as h2 above the grid). */
  title?: React.ReactNode;
  /** One-line lead under the title. */
  lead?: React.ReactNode;
  /** Feature cells. */
  features?: FeatureItem[];
  /**
   * Grid column count at md+. Defaults to 3 (one of 2 / 3 / 4 — same as
   * the Grid primitive's closed enum). Mobile is always 1 column.
   */
  cols?: 2 | 3 | 4;
  /**
   * How much air the collection has: the gap between cards, the section's
   * padding and each card's padding.
   * `compact` for dashboards and sidebars, `relaxed` for a landing page.
   * @default 'default'
   */
  density?: 'compact' | 'default' | 'relaxed';
  /** When true, render a placeholder grid of card skeletons. */
  loading?: boolean;
  /** Skeleton count when loading. Defaults to `cols`. */
  loadingCount?: number;
}

/**
 * Mobile-first track counts per desktop `cols`. Handed to Grid unqualified,
 * `cols` holds N narrow tracks at every width — at 375px a `cols={3}` board
 * gives each feature card ~98px and its copy overflows the viewport.
 *
 * The counts key on this component's own width (its root is the
 * `@container`), not the viewport, so a feature grid dropped into a sidebar
 * collapses as it would on a phone: two tracks from 28rem, the full count
 * from 56rem. Written out statically because Tailwind cannot scan a
 * runtime-built `@4xl:grid-cols-${n}`.
 */
const FEATURE_GRID_COLS: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-1 @md:grid-cols-2',
  3: 'grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-3',
  4: 'grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4',
};

/** Card gap per `density`, on the Grid primitive's closed gap scale. */
const DENSITY_GAP = { compact: 'sm', default: 'md', relaxed: 'lg' } as const;
/** Section padding per `density`. */
const DENSITY_SECTION = { compact: 'py-10', default: 'py-16', relaxed: 'py-24' } as const;
/** Card padding per `density`. */
const DENSITY_CARD = { compact: 'py-4', default: 'py-6', relaxed: 'py-8' } as const;

function FeatureGrid({
  title,
  lead,
  features = [],
  cols = 3,
  density = 'default',
  loading,
  loadingCount,
  className,
  ...props
}: FeatureGridProps) {
  const skeletonCount = loadingCount ?? cols;
  return (
    <section
      data-slot="feature-grid"
      data-min-viewport={String(MIN_VIEWPORT)}
      data-density={density}
      className={cn('@container', DENSITY_SECTION[density], className)}
      {...props}
    >
      <Container size="content">
        <Stack gap="lg">
          {(title || lead) && (
            <Stack gap="sm" align="start">
              {title ? (
                <Typography variant="h2" as="h2" className="text-balance">
                  {title}
                </Typography>
              ) : null}
              {lead ? (
                <Typography variant="long" tone="muted" className="max-w-prose">
                  {lead}
                </Typography>
              ) : null}
            </Stack>
          )}
          {loading ? (
            <Grid cols={cols} gap={DENSITY_GAP[density]} className={FEATURE_GRID_COLS[cols]}>
              {Array.from({ length: skeletonCount }).map((_, i) => (
                <Skeleton key={i} variant="card" label={null} />
              ))}
            </Grid>
          ) : features.length > 0 ? (
            <Grid cols={cols} gap={DENSITY_GAP[density]} className={FEATURE_GRID_COLS[cols]}>
              {features.map((f, i) => (
                <article
                  key={i}
                  data-slot="feature"
                  className={cn(
                    'border-border flex flex-col gap-4 border-t',
                    DENSITY_CARD[density],
                  )}
                >
                  <div
                    data-slot="feature-index"
                    aria-hidden
                    className="text-muted-foreground flex items-center justify-between font-mono text-caption"
                  >
                    {String(i + 1).padStart(2, '0')}
                    {f.icon ? <span className="text-primary">{f.icon}</span> : null}
                  </div>
                  <Typography variant="h4" as="h3">
                    {f.title}
                  </Typography>
                  {f.description ? (
                    <Typography variant="body" tone="muted">
                      {f.description}
                    </Typography>
                  ) : null}
                  {f.action ? <div className="mt-2">{f.action}</div> : null}
                </article>
              ))}
            </Grid>
          ) : null}
        </Stack>
      </Container>
    </section>
  );
}
FeatureGrid.displayName = 'FeatureGrid';

export { FeatureGrid };
export type { FeatureGridProps, FeatureItem };
