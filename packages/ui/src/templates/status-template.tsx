/**
 * @interlace/ui — StatusTemplate
 *
 * Full-page public status surface: one summary line, the list of monitored
 * components with their state, and the incident history. Presentational
 * only — the consumer fetches its own data (a JSON file, an API, a static
 * export) and passes it in, so the template works with any probe source.
 *
 * ## API parity
 * Atlassian Statuspage / Instatus show the same three regions (overall
 * banner, component list, past incidents); this template keeps that shape
 * and drops scheduled maintenance and uptime bars — add them as props when
 * a consumer has the data.
 *
 * ## MIN_VIEWPORT — 320
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';
import { Badge } from '../primitives/badge.js';
import { Container } from '../primitives/container.js';
import { SectionBoundary } from '../primitives/section-boundary.js';
import { Skeleton } from '../primitives/skeleton.js';
import { Stack } from '../primitives/stack.js';
import { Typography } from '../primitives/typography.js';

export const MIN_VIEWPORT = 320 as const;

/** One monitored part of the product. */
interface StatusComponent {
  /** Stable key; incidents point at it through `componentId`. */
  id: string;
  /** Display name. */
  name: React.ReactNode;
  /** `true` when the last probe passed. */
  operational: boolean;
  /** ISO time the current state began. */
  since?: string;
}

/** A period during which one component was down. */
interface StatusIncident {
  /** Stable key. */
  id: string;
  /** The `StatusComponent.id` this incident belongs to. */
  componentId: string;
  /** ISO start time. */
  started: string;
  /** ISO end time; omit while the incident is ongoing. */
  resolved?: string;
  /** What the probe saw. */
  detail?: React.ReactNode;
}

interface StatusTemplateProps extends Omit<React.ComponentProps<'main'>, 'title'> {
  /** Page heading. @default 'Status' */
  title?: React.ReactNode;
  /** Line under the heading (what is checked, how often). */
  description?: React.ReactNode;
  /** Monitored components, in display order. */
  components: StatusComponent[];
  /** Incident history, newest first. @default [] */
  incidents?: StatusIncident[];
  /** Overrides the summary line computed from `components`. */
  summary?: React.ReactNode;
  /** Footer slot (data source, last check time, links). */
  footer?: React.ReactNode;
  /**
   * Formats an ISO time for display. The default is deterministic UTC so
   * server and client render the same string.
   * @default iso => 'YYYY-MM-DD HH:MM UTC'
   */
  formatTime?: (iso: string) => string;
}

const utc = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
};

function StatusTemplate({
  title = 'Status',
  description,
  components,
  incidents = [],
  summary,
  footer,
  formatTime = utc,
  className,
  ...props
}: StatusTemplateProps) {
  const down = components.filter((c) => !c.operational).length;
  const nameOf = (id: string) => components.find((c) => c.id === id)?.name ?? id;
  return (
    <main
      id="main"
      tabIndex={-1}
      data-slot="status-template"
      data-min-viewport={String(MIN_VIEWPORT)}
      data-state={down ? 'degraded' : 'operational'}
      className={cn('bg-background min-h-screen py-16 md:py-20', className)}
      {...props}
    >
      <Container size="prose">
        <Stack gap="lg">
          <Stack gap="sm">
            <Typography variant="h1">{title}</Typography>
            {description ? <Typography tone="muted">{description}</Typography> : null}
          </Stack>

          <SectionBoundary name="status-components" skeletonVariant="card">
            <Stack gap="md">
              <Typography
                data-slot="status-summary"
                role="status"
                variant="h3"
                as="p"
                tone={down ? 'destructive' : 'foreground'}
              >
                {summary ??
                  (down
                    ? `${down} of ${components.length} components down`
                    : 'All systems operational')}
              </Typography>
              <ul
                data-slot="status-components"
                className="divide-border border-border divide-y rounded-lg border"
              >
                {components.map((c) => (
                  <li
                    key={c.id}
                    data-slot="status-component"
                    data-state={c.operational ? 'operational' : 'down'}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-4"
                  >
                    <Stack gap="xs">
                      <Typography as="span" className="font-medium">
                        {c.name}
                      </Typography>
                      {c.since ? (
                        <Typography as="span" variant="caption" tone="muted">
                          since {formatTime(c.since)}
                        </Typography>
                      ) : null}
                    </Stack>
                    <Badge variant={c.operational ? 'success' : 'destructive'}>
                      {c.operational ? 'Operational' : 'Down'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Stack>
          </SectionBoundary>

          <SectionBoundary name="status-incidents" skeletonVariant="card">
            <Stack gap="md">
              <Typography variant="h2">Incident history</Typography>
              {incidents.length === 0 ? (
                <Typography tone="muted" data-slot="status-incidents-empty">
                  No incidents recorded.
                </Typography>
              ) : (
                <ol data-slot="status-incidents" className="flex flex-col gap-4">
                  {incidents.map((i) => (
                    <li
                      key={i.id}
                      data-slot="status-incident"
                      data-state={i.resolved ? 'resolved' : 'ongoing'}
                      className="border-border rounded-lg border px-4 py-4"
                    >
                      <Stack gap="xs">
                        <Typography as="span" className="font-medium">
                          {nameOf(i.componentId)}{' '}
                          <Badge variant={i.resolved ? 'secondary' : 'destructive'}>
                            {i.resolved ? 'Resolved' : 'Ongoing'}
                          </Badge>
                        </Typography>
                        <Typography as="span" variant="caption" tone="muted">
                          {formatTime(i.started)}
                          {i.resolved ? ` – ${formatTime(i.resolved)}` : ''}
                        </Typography>
                        {i.detail ? (
                          <Typography as="span" variant="caption">
                            {i.detail}
                          </Typography>
                        ) : null}
                      </Stack>
                    </li>
                  ))}
                </ol>
              )}
            </Stack>
          </SectionBoundary>

          {footer ? (
            <Typography data-slot="status-footer" variant="caption" tone="muted" as="div">
              {footer}
            </Typography>
          ) : null}
        </Stack>
      </Container>
    </main>
  );
}
StatusTemplate.displayName = 'StatusTemplate';

/**
 * Page-level loading state — the silhouette of `<StatusTemplate>` for a
 * consumer that fetches its data on the client. One `role="status"`
 * region; inner skeletons pass `label={null}`.
 */
function StatusTemplateSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="status-template-skeleton"
      data-min-viewport={String(MIN_VIEWPORT)}
      role="status"
      aria-busy="true"
      aria-label="Loading…"
      className={cn('bg-background min-h-screen py-16 md:py-20', className)}
      {...props}
    >
      <Container size="prose">
        <Stack gap="lg">
          <Skeleton variant="page-header" label={null} />
          <Skeleton variant="card" label={null} />
          <Skeleton variant="card" label={null} />
        </Stack>
      </Container>
    </div>
  );
}
StatusTemplateSkeleton.displayName = 'StatusTemplateSkeleton';
StatusTemplate.Skeleton = StatusTemplateSkeleton;

export { StatusTemplate };
export type { StatusComponent, StatusIncident, StatusTemplateProps };
