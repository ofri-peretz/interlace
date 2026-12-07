/**
 * @interlace/ui — ChartTooltip
 *
 * The floating readout over a plot: a title (the slot, usually a date) and one
 * row per series, each with its colour swatch. It is `aria-hidden` because it
 * follows a pointer; the chart that owns it says the same words in a live
 * region, so a keyboard or screen-reader reader gets them too.
 *
 * `x` is a percentage of the plot's width. Past the middle the box flips to
 * the left of the crosshair, so it never runs off the plot's edge.
 *
 * | Rule | Concept           | Where in this file                         |
 * | ---- | ----------------- | ------------------------------------------ |
 * | R6   | data-slot         | `data-slot="chart-tooltip"`                |
 * | R7   | className + rest  | `cn(...)` + `{...props}`                   |
 * | R19  | Tokens only       | `bg-popover`, `text-popover-foreground`    |
 * | R26  | A11y              | `aria-hidden`; the owner announces         |
 */

import * as React from "react";

import { cn } from "../lib/cn.js";

export interface ChartTooltipRow {
  key: string;
  label: React.ReactNode;
  value: React.ReactNode;
  /** A `bg-*` class for the series swatch. */
  swatch?: string;
}

export interface ChartTooltipProps extends Omit<
  React.ComponentProps<"div">,
  "title"
> {
  /** Horizontal position, in percent of the plot width. */
  x: number;
  title: React.ReactNode;
  rows: readonly ChartTooltipRow[];
}

export function ChartTooltip({
  x,
  title,
  rows,
  className,
  style,
  ...props
}: ChartTooltipProps) {
  return (
    <div
      data-slot="chart-tooltip"
      aria-hidden
      className={cn(
        "pointer-events-none absolute top-2 min-w-36 max-w-64 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg",
        x > 50 ? "-translate-x-[calc(100%+0.75rem)]" : "translate-x-3",
        className,
      )}
      // ponytail: physical `left`, because the plot's x axis is physical in every direction.
      style={{ left: `${x}%`, ...style }}
      {...props}
    >
      <div className="mb-1.5 font-medium">{title}</div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
        {rows.map((row) => (
          <React.Fragment key={row.key}>
            <dt className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              {row.swatch ? (
                <span
                  className={cn("size-2 shrink-0 rounded-full", row.swatch)}
                />
              ) : null}
              <span className="truncate">{row.label}</span>
            </dt>
            <dd className="text-end font-medium tabular-nums">{row.value}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
}
