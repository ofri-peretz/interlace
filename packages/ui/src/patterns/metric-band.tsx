/**
 * @interlace/ui — MetricBand
 *
 * A band of headline numbers between landing sections (Port, Vercel,
 * Contour): "40% fewer incidents", "2.1s builds". Built on `StatGroup` with
 * hairline (`plain`) stats and the value read first, so a number leads and
 * the band reads as one strip rather than a dashboard of cards.
 *
 * ## Anatomy
 *
 *   <section data-slot="metric-band" aria-labelledby?>
 *     <h2 data-slot="metric-band-heading">{heading}</h2>?
 *     <section data-slot="stat-group"> <StatCard surface="plain" layout="value-first"/> … </section>
 *   </section>
 *
 * ## Motion
 *
 * None. Numbers do not count up: a count-up shows a wrong number first.
 *
 * ## MIN_VIEWPORT — 320
 *
 * StatGroup collapses to one column in a narrow container.
 *
 * | Rule | Concept                 | Where in this file                     |
 * | ---- | ----------------------- | -------------------------------------- |
 * | R4   | Extends native el       | `React.ComponentProps<'section'>`      |
 * | R6   | data-slot per part      | metric-band, -heading                  |
 * | R12  | Reuse over wrap         | StatGroup + StatCard own the stat      |
 * | R14  | Declares min viewport   | `data-min-viewport` + exported const   |
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';
import { Typography } from '../primitives/typography.js';
import { StatGroup } from './stat-group.js';

export const MIN_VIEWPORT = 320 as const;

type Metric = NonNullable<React.ComponentProps<typeof StatGroup>['stats']>[number];

interface MetricBandProps extends React.ComponentProps<'section'> {
  /** Each metric: `value` (the number), `label` (what it counts), optional `footnote` (its source). */
  metrics: Metric[];
  /** An optional heading that names the band. */
  heading?: React.ReactNode;
  /** @default the number of metrics, at most 4 */
  cols?: 2 | 3 | 4;
}

function MetricBand({ metrics, heading, cols, className, ...props }: MetricBandProps) {
  const headingId = React.useId();
  const columns = cols ?? (Math.min(Math.max(metrics.length, 2), 4) as 2 | 3 | 4);
  return (
    <section
      data-slot="metric-band"
      data-min-viewport={String(MIN_VIEWPORT)}
      aria-labelledby={heading ? headingId : undefined}
      className={cn('flex w-full flex-col gap-8 py-12', className)}
      {...props}
    >
      {heading ? (
        <Typography id={headingId} as="h2" variant="h3" data-slot="metric-band-heading">
          {heading}
        </Typography>
      ) : null}
      <StatGroup stats={metrics} cols={columns} surface="plain" layout="value-first" />
    </section>
  );
}
MetricBand.displayName = 'MetricBand';

export { MetricBand };
export type { Metric, MetricBandProps };
