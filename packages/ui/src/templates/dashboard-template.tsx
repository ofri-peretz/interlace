/**
 * @interlace/ui — DashboardTemplate
 *
 * Application dashboard surface. Topbar at top, persistent left sidebar
 * (nav links), main content area (children). The standard
 * "logged-in app" layout: every SaaS dashboard reaches for this shape.
 *
 * ## MIN_VIEWPORT — 480
 *
 * Below 480, the sidebar collapses (consumer wires a Sheet+Drawer for
 * the hamburger menu). Above 480 it stays persistent.
 */

import * as React from 'react';

import { cn } from '../lib/cn.js';
import { SectionBoundary } from '../primitives/section-boundary.js';
import { Topbar } from '../patterns/topbar.js';
import { Skeleton } from '../primitives/skeleton.js';
import { Stack } from '../primitives/stack.js';

export const MIN_VIEWPORT = 480 as const;

/** Whatever nav fills the sidebar, its `aria-current="page"` item carries the thread. */
const CURRENT_ITEM =
  "**:aria-[current=page]:relative **:aria-[current=page]:text-foreground **:aria-[current=page]:font-semibold **:aria-[current=page]:after:absolute **:aria-[current=page]:after:inset-y-2 **:aria-[current=page]:after:start-0 **:aria-[current=page]:after:border-s-2 **:aria-[current=page]:after:border-strand-a **:aria-[current=page]:after:content-['']";

interface DashboardTemplateProps extends React.ComponentProps<'div'> {
  topbar: React.ComponentProps<typeof Topbar>;
  /** Sidebar nav (typically a list of links). */
  sidebar: React.ReactNode;
  /** Page heading row (above the main content). */
  header?: React.ReactNode;
  /** Main content area. */
  children: React.ReactNode;
  /** Accessible name of the sidebar landmark. @default "Primary navigation" */
  sidebarLabel?: string;
}

function DashboardTemplate({
  topbar,
  sidebar,
  header,
  children,
  sidebarLabel = 'Primary navigation',
  className,
  ...props
}: DashboardTemplateProps) {
  return (
    <div
      data-slot="dashboard-template"
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn('bg-background text-foreground flex min-h-screen flex-col', className)}
      {...props}
    >
      <Topbar {...topbar} />

      <div className="flex flex-1">
        <aside
          className={cn(
            'border-border bg-card hidden w-60 shrink-0 border-e md:block',
            CURRENT_ITEM,
          )}
          aria-label={sidebarLabel}
        >
          <SectionBoundary name="dashboard-sidebar" skeletonVariant="card">
            {sidebar}
          </SectionBoundary>
        </aside>

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 sm:px-10 sm:py-10">
          {header ? (
            <SectionBoundary
              name="dashboard-header"
              skeletonVariant="page-header"
              className="mb-10"
            >
              {header}
            </SectionBoundary>
          ) : null}
          <SectionBoundary name="dashboard-body" skeletonVariant="card">
            {children}
          </SectionBoundary>
        </main>
      </div>
    </div>
  );
}
DashboardTemplate.displayName = 'DashboardTemplate';

/**
 * Page-level loading state — the full-page silhouette of
 * `<DashboardTemplate>`, not a single rect. Rendered by the consumer while
 * the whole route's data is in flight (`loading.tsx` in Next.js), or as
 * a `<SectionBoundary skeleton={…}>` override.
 *
 * Shapes mirror the real layout so the swap is CLS-neutral (R23). One
 * `role="status"` region for the page; inner skeletons pass
 * `label={null}` so screen readers hear one announcement, not ten.
 */
function DashboardTemplateSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dashboard-template-skeleton"
      data-min-viewport={String(MIN_VIEWPORT)}
      role="status"
      aria-busy="true"
      aria-label="Loading dashboard…"
      className={cn('bg-background text-foreground flex min-h-screen flex-col', className)}
      {...props}
    >
      <Skeleton variant="rect" className="h-14 w-full rounded-none" label={null} />
      <div className="flex flex-1">
        <div className="border-border hidden w-60 shrink-0 border-e p-6 md:block">
          <Skeleton variant="text" count={6} label={null} />
        </div>
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-10 sm:py-10">
          <Stack gap="lg">
            <Skeleton variant="page-header" label={null} />
            <Skeleton variant="card" count={2} label={null} />
          </Stack>
        </div>
      </div>
    </div>
  );
}
DashboardTemplateSkeleton.displayName = 'DashboardTemplateSkeleton';
DashboardTemplate.Skeleton = DashboardTemplateSkeleton;

export { DashboardTemplate };
export type { DashboardTemplateProps };
