"use client";

/**
 * @interlace/ui — AreaChart, BarChart
 *
 * The two shapes a dashboard reaches for first, sharing one frame: HTML axis
 * labels (they never shrink with the plot or clip at 320px), a crosshair and
 * floating `ChartTooltip` on hover, the same readout on the keyboard (←/→,
 * Home/End, Escape) through a live region, and geometry that tweens when the
 * data, the range or the visible series change.
 *
 * `AreaChart` takes several series and draws a legend whose buttons hide and
 * show each one; a hidden series sinks to the baseline rather than vanishing,
 * and the y axis rescales to what is left. With `onZoom`, dragging across the
 * plot selects a range of slots and hands its first and last `t` back; the
 * caller owns the range (put it in the URL) and should offer a keyboard way
 * to set it too, such as date inputs.
 *
 * `BarChart` takes one series, or several drawn in front of each other at the
 * same slot, first behind: a part inside its whole (gzip inside minified).
 * `highlight` names one slot to keep at full strength while the rest dim.
 *
 * ## Motion
 *
 * Geometry moves through `useTween`, which does nothing under
 * `prefers-reduced-motion: reduce`; colour and opacity changes are CSS
 * transitions on the motion tokens, which the preflight clamp stills.
 *
 * ## MIN_VIEWPORT — 320
 *
 * | Rule | Concept                | Where in this file                                  |
 * | ---- | ---------------------- | --------------------------------------------------- |
 * | R6   | data-slot              | `data-slot="area-chart"` / `"bar-chart"`            |
 * | R7   | className + rest       | `cn(...)` + `{...props}` on the root                |
 * | R13  | Ecosystem first        | no charting dep: SVG + `axis()` is the engine       |
 * | R14  | Declares min viewport  | `data-min-viewport={String(MIN_VIEWPORT)}`          |
 * | R19  | Tokens only            | `stroke-chart-N`, `fill-chart-N`, `bg-chart-N`      |
 * | R23  | Absence                | `loading` skeleton; `empty` text; null is a gap     |
 * | R26  | A11y                   | focusable group, live readout, `aria-pressed` legend |
 */

import * as React from "react";

import { cn } from "../lib/cn.js";
import { Skeleton } from "../primitives/skeleton.js";
import { ChartTooltip } from "./chart-tooltip.js";
import { axisSlots, keepAtNarrow, type Point } from "./scale.js";
import { useTween } from "./use-tween.js";

export const MIN_VIEWPORT = 320 as const;

/** Five hues; a sixth series and on are told apart by a dash, never a new hue. */
const TONE = [
  {
    line: "stroke-chart-1",
    area: "fill-chart-1/15",
    bar: "fill-chart-1",
    swatch: "bg-chart-1",
  },
  {
    line: "stroke-chart-2",
    area: "fill-chart-2/15",
    bar: "fill-chart-2",
    swatch: "bg-chart-2",
  },
  {
    line: "stroke-chart-3",
    area: "fill-chart-3/15",
    bar: "fill-chart-3",
    swatch: "bg-chart-3",
  },
  {
    line: "stroke-chart-4",
    area: "fill-chart-4/15",
    bar: "fill-chart-4",
    swatch: "bg-chart-4",
  },
  {
    line: "stroke-chart-5",
    area: "fill-chart-5/15",
    bar: "fill-chart-5",
    swatch: "bg-chart-5",
  },
] as const;
const tone = (i: number) => TONE[i % TONE.length]!;

export interface ChartSeries {
  name: string;
  points: readonly Point[];
}

export interface Axis {
  /** A value's position, in percent from the top of the plot. */
  y: (value: number) => number;
  ticks: number[];
}

/** A step of 1, 2, 2.5 or 5 times a power of ten, at least `raw`. */
const niceStep = (raw: number): number => {
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};

/**
 * The y axis for a set of values: zero-based with at most five round ticks on
 * `linear`, powers of ten on `log` (values below the lowest tick sit on it).
 */
export function axis(
  values: readonly number[],
  scale: "linear" | "log" = "linear",
): Axis {
  const max = Math.max(0, ...values);
  if (scale === "log") {
    const positive = values.filter((v) => v > 0);
    const lo = Math.floor(Math.log10(Math.min(...positive, max || 1)));
    const hi = Math.max(lo + 1, Math.ceil(Math.log10(max || 1)));
    return {
      y: (v) =>
        100 - ((Math.log10(Math.max(v, 10 ** lo)) - lo) / (hi - lo)) * 100,
      ticks: Array.from({ length: hi - lo + 1 }, (_, i) => 10 ** (lo + i)),
    };
  }
  if (max === 0) return { y: () => 100, ticks: [0] };
  const step = niceStep(max / 4);
  const n = Math.ceil(max / step);
  return {
    y: (v) => 100 - (v / (n * step)) * 100,
    ticks: Array.from({ length: n + 1 }, (_, i) => i * step),
  };
}

/** Runs of consecutive drawn points, so a null breaks the line instead of diving to zero. */
const runs = (xs: readonly number[], ys: readonly (number | null)[]) => {
  const out: [number, number][][] = [];
  let run: [number, number][] = [];
  ys.forEach((y, i) => {
    if (y === null) {
      if (run.length) out.push(run);
      run = [];
    } else run.push([xs[i]! * 10, y]);
  });
  if (run.length) out.push(run);
  return out;
};
const line = (run: [number, number][]) =>
  `M${run.map(([x, y]) => `${x},${y}`).join("L")}`;
const area = (run: [number, number][]) =>
  `${line(run)}L${run[run.length - 1]![0]},100L${run[0]![0]},100Z`;

const defaultFormat = (v: number) =>
  new Intl.NumberFormat(undefined, { notation: "compact" }).format(v);

interface CartesianProps extends Omit<React.ComponentProps<"div">, "children"> {
  series: readonly ChartSeries[];
  /** Accessible name of the plot. */
  label: string;
  /** Plot height in px. @default 280 */
  height?: number;
  scale?: "linear" | "log";
  /** Axis and tooltip numbers. @default compact */
  format?: (value: number) => string;
  /** Tooltip and axis slot labels. @default the raw `t` */
  formatTime?: (t: string) => string;
  loading?: boolean;
  /** Shown in the plot when there is nothing to draw. */
  empty?: React.ReactNode;
  /** Accessible name of the legend. */
  legendLabel?: string;
  /** Drag across the plot to pick a range; receives the first and last slot's `t`. */
  onZoom?: (from: string, to: string) => void;
}

function Cartesian({
  kind,
  series,
  label,
  height = 280,
  scale = "linear",
  format = defaultFormat,
  formatTime = (t) => t,
  loading = false,
  empty = "No data",
  legendLabel = "Show or hide a series",
  onZoom,
  highlight,
  className,
  ...props
}: CartesianProps & { kind: "area" | "bar"; highlight?: string }) {
  const plot = React.useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = React.useState<readonly string[]>([]);
  const [active, setActive] = React.useState<number | null>(null);
  const [drag, setDrag] = React.useState<{ a: number; b: number } | null>(null);

  const slots = [
    ...new Set(series.flatMap((s) => s.points.map((p) => p.t))),
  ].sort();
  const n = slots.length;
  const rows = series.map((s) => {
    const at = new Map(s.points.map((p) => [p.t, p.v]));
    return slots.map((t) => at.get(t) ?? null);
  });
  const visible = series.map((s) => !hidden.includes(s.name));
  const ax = axis(
    rows.flatMap((r, i) =>
      visible[i] ? r.filter((v): v is number => v !== null) : [],
    ),
    scale,
  );
  const ys = useTween(
    rows.flatMap((r, i) =>
      r.map((v) => (visible[i] && v !== null ? ax.y(v) : 100)),
    ),
    100,
    plot,
  );
  const xs = slots.map((_, i) =>
    kind === "bar" ? ((i + 0.5) / n) * 100 : n === 1 ? 50 : (i / (n - 1)) * 100,
  );
  const slot = active !== null && active < n ? active : null;

  const readout =
    slot === null
      ? []
      : series
          .map((s, i) => ({ s, i, v: rows[i]![slot] ?? null }))
          .filter((r) => visible[r.i] && r.v !== null)
          .sort((a, b) => b.v! - a.v!);

  const clamp = (i: number) => Math.min(n - 1, Math.max(0, i));
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setActive(null);
    const next = {
      ArrowRight: (slot ?? -1) + 1,
      ArrowLeft: (slot ?? n) - 1,
      Home: 0,
      End: n - 1,
    }[e.key];
    if (next === undefined || n === 0) return;
    e.preventDefault();
    setActive(clamp(next));
  };
  const slotAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / r.width;
    return clamp(kind === "bar" ? Math.floor(f * n) : Math.round(f * (n - 1)));
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (n === 0) return;
    const i = slotAt(e);
    setActive(i);
    if (drag) setDrag({ a: drag.a, b: i });
  };
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onZoom || n < 2 || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const i = slotAt(e);
    setDrag({ a: i, b: i });
  };
  const onPointerUp = () => {
    if (!drag) return;
    const [lo, hi] = [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)];
    setDrag(null);
    if (hi > lo) onZoom?.(slots[lo]!, slots[hi]!);
  };
  const lit = highlight === undefined ? -1 : slots.indexOf(highlight);

  if (loading)
    return (
      <Skeleton
        variant="chart"
        data-slot={`${kind}-chart`}
        className={className}
      />
    );

  const longest = ax.ticks
    .map(format)
    .reduce((a, b) => (b.length > a.length ? b : a), "");
  const ticks = axisSlots(n, 5);

  return (
    <div
      data-slot={`${kind}-chart`}
      data-min-viewport={String(MIN_VIEWPORT)}
      className={cn("grid gap-3", className)}
      {...props}
    >
      {series.length > 1 ? (
        <div
          role="group"
          aria-label={legendLabel}
          className="flex flex-wrap gap-2"
        >
          {series.map((s, i) => (
            <button
              key={s.name}
              type="button"
              aria-pressed={visible[i]}
              onClick={() =>
                setHidden((h) =>
                  h.includes(s.name)
                    ? h.filter((x) => x !== s.name)
                    : [...h, s.name],
                )
              }
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-[opacity,background-color] duration-(--duration-base) ease-move hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring aria-[pressed=false]:opacity-50"
            >
              <span
                className={cn(
                  "size-2.5 rounded-full",
                  tone(i).swatch,
                  i >= TONE.length && "ring-1 ring-foreground",
                )}
              />
              {s.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-[auto_1fr] gap-x-2" dir="ltr">
        <div
          className="relative text-xs text-muted-foreground tabular-nums"
          style={{ height }}
          aria-hidden
        >
          <span className="invisible">{longest}</span>
          {ax.ticks.map((t) => (
            <span
              key={t}
              className="absolute end-0 -translate-y-1/2"
              style={{ top: `${ax.y(t)}%` }}
            >
              {format(t)}
            </span>
          ))}
        </div>

        <div
          ref={plot}
          tabIndex={0}
          role="group"
          aria-roledescription="chart"
          aria-label={label}
          onKeyDown={onKeyDown}
          onPointerMove={onPointerMove}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setDrag(null)}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          className={cn(
            "relative touch-pan-y rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
            onZoom && "cursor-crosshair select-none",
          )}
          style={{ height }}
        >
          <svg
            viewBox="0 0 1000 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            {ax.ticks.map((t) => (
              <line
                key={t}
                x1={0}
                x2={1000}
                y1={ax.y(t)}
                y2={ax.y(t)}
                className="stroke-border"
                strokeDasharray={t === 0 ? undefined : "4 4"}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {kind === "bar"
              ? series.flatMap((s, k) =>
                  slots.map((t, i) => {
                    const y = ys[k * n + i] ?? 100;
                    const dim =
                      slot !== null ? slot !== i : lit >= 0 && lit !== i;
                    return (
                      <rect
                        key={`${s.name}-${t}`}
                        x={(xs[i]! - 40 / n) * 10}
                        width={(80 / n) * 10}
                        y={y}
                        height={100 - y}
                        className={cn(
                          tone(k).bar,
                          "transition-opacity duration-(--duration-fast) ease-move",
                          dim && "opacity-40",
                        )}
                      />
                    );
                  }),
                )
              : series.map((s, k) => {
                  const segs = runs(
                    xs,
                    rows[k]!.map((v, i) =>
                      v === null ? null : (ys[k * n + i] ?? 100),
                    ),
                  );
                  return (
                    <g
                      key={s.name}
                      className={cn(
                        "transition-opacity duration-(--duration-base) ease-move",
                        !visible[k] && "opacity-0",
                      )}
                    >
                      {segs.map((run) => (
                        <path
                          key={`a${run[0]![0]}`}
                          d={area(run)}
                          className={tone(k).area}
                        />
                      ))}
                      {segs.map((run) => (
                        <path
                          key={`l${run[0]![0]}`}
                          d={line(run)}
                          fill="none"
                          strokeWidth={2}
                          strokeLinejoin="round"
                          strokeDasharray={k >= TONE.length ? "6 4" : undefined}
                          vectorEffect="non-scaling-stroke"
                          className={tone(k).line}
                        />
                      ))}
                    </g>
                  );
                })}
          </svg>

          {drag && drag.a !== drag.b ? (
            <div
              aria-hidden
              data-slot="chart-zoom-band"
              className="pointer-events-none absolute inset-y-0 bg-foreground/10"
              style={{
                left: `${xs[Math.min(drag.a, drag.b)]}%`,
                width: `${Math.abs(xs[drag.b]! - xs[drag.a]!)}%`,
              }}
            />
          ) : null}

          {n === 0 ? (
            <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
              {empty}
            </div>
          ) : null}

          {slot !== null ? (
            <>
              {kind === "area" ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-foreground/30"
                  style={{ left: `${xs[slot]}%` }}
                />
              ) : null}
              {kind === "area"
                ? readout.map((r) => (
                    <span
                      key={r.s.name}
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background",
                        tone(r.i).swatch,
                      )}
                      style={{
                        left: `${xs[slot]}%`,
                        top: `${ys[r.i * n + slot]}%`,
                      }}
                    />
                  ))
                : null}
              <ChartTooltip
                x={xs[slot]!}
                title={formatTime(slots[slot]!)}
                rows={readout.map((r) => ({
                  key: r.s.name,
                  label: r.s.name,
                  value: format(r.v!),
                  swatch: tone(r.i).swatch,
                }))}
              />
            </>
          ) : null}
        </div>

        <div />
        <div
          className="relative mt-1 h-4 text-xs text-muted-foreground"
          aria-hidden
        >
          {ticks.map((i, j) => (
            <span
              key={i}
              className={cn(
                "absolute whitespace-nowrap",
                j === 0
                  ? ""
                  : j === ticks.length - 1
                    ? "-translate-x-full"
                    : "-translate-x-1/2",
                !keepAtNarrow(j, ticks.length) && "max-sm:hidden",
              )}
              style={{
                left: `${j === 0 ? 0 : j === ticks.length - 1 ? 100 : xs[i]}%`,
              }}
            >
              {formatTime(slots[i]!)}
            </span>
          ))}
        </div>
      </div>

      <div role="status" className="sr-only">
        {slot === null
          ? ""
          : `${formatTime(slots[slot]!)}: ${readout.map((r) => `${r.s.name} ${format(r.v!)}`).join(", ")}`}
      </div>
    </div>
  );
}

export type AreaChartProps = CartesianProps;

/** Several series over shared time slots, with a legend that toggles each one. */
export function AreaChart(props: AreaChartProps) {
  return <Cartesian kind="area" {...props} />;
}

export interface BarChartProps extends Omit<
  CartesianProps,
  "series" | "onZoom"
> {
  points?: readonly Point[];
  /** The series name, shown in the tooltip. @default `label` */
  name?: string;
  /**
   * Several series at the same slots, drawn in front of each other, first
   * behind; pass the whole before its part. Wins over `points`.
   */
  series?: readonly ChartSeries[];
  /** One slot's `t` to keep at full strength while the others dim. */
  highlight?: string;
}

/** Bars: counts per period, or a part inside its whole per slot. */
export function BarChart({
  points = [],
  name,
  label,
  series,
  ...props
}: BarChartProps) {
  return (
    <Cartesian
      kind="bar"
      series={series ?? [{ name: name ?? label, points }]}
      label={label}
      {...props}
    />
  );
}
