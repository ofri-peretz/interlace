"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@interlace/ui/button";
import { Input } from "@interlace/ui/input";
import { Label } from "@interlace/ui/label";
import { Toggle, ToggleGroup } from "@interlace/ui/toggle";
import {
  addDays,
  NPM_EPOCH,
  spanOf,
  WINDOWS,
  yesterday,
  type Span,
  type WindowKey,
} from "@/lib/dates";

/** Short label on the button, the full phrase for screen readers and subtitles. */
export const WINDOW_LABEL: Record<WindowKey, [string, string]> = {
  "1w": ["1W", "last week"],
  "1m": ["1M", "last month"],
  "3m": ["3M", "last 3 months"],
  "6m": ["6M", "last 6 months"],
  "1y": ["1Y", "last year"],
  "3y": ["3Y", "last 3 years"],
  all: ["All", "all time"],
};

/** "Daily downloads, last month" / "Weekly downloads (complete Monday to Sunday weeks), 2025-01-01 to 2025-06-30". */
export const trendCaption = (span: Span): string =>
  span.daily
    ? `Daily downloads, ${span.label}`
    : `Weekly downloads (complete Monday to Sunday weeks), ${span.label}`;

export type Timeframe = ReturnType<typeof useTimeframe>;

/**
 * The page's timeframe, read from `?w=` (a preset) or `?from=&to=` (custom days, which win).
 * `key` changes only when the days do, so it can key a fetch.
 */
export function useTimeframe(base: string) {
  const params = useSearchParams();
  const router = useRouter();
  const span = spanOf(
    params.get("w"),
    params.get("from"),
    params.get("to"),
    new Date(),
    (w) => WINDOW_LABEL[w][1],
  );
  const go = (q: string) =>
    router.replace(`${base}${base.includes("?") ? "&" : "?"}${q}`);
  return {
    span,
    key: `${span.start}|${span.end}|${span.daily ? 1 : 0}`,
    /** Adds the timeframe to another href on this page, so it survives the change. */
    keep: (href: string) =>
      `${href}${href.includes("?") ? "&" : "?"}${span.window ? `w=${span.window}` : `from=${span.start}&to=${span.end}`}`,
    setWindow: (w: WindowKey) => go(`w=${w}`),
    setRange: (from: string, to: string) => go(`from=${from}&to=${to}`),
    /** Chart drag: a weekly slot's `t` is its Monday, so the range runs to that Sunday. */
    zoom: (from: string, to: string) =>
      go(`from=${from}&to=${span.daily ? to : addDays(to, 6)}`),
  };
}

/** Rebuilds the range a `key` names. */
export const rangeOfKey = (start: string, end: string, daily: string) => ({
  start,
  end,
  daily: daily === "1",
});

/** Presets, a custom from/to, and a reset. Dragging across a chart sets from/to too. */
export function TimeframeControl({ tf }: { tf: Timeframe }) {
  const { span } = tf;
  const max = yesterday(new Date());
  return (
    <div className="flex flex-wrap items-end gap-3">
      <WindowToggle value={span.window} onChange={tf.setWindow} />
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="tf-from" className="text-xs">
            From
          </Label>
          <Input
            id="tf-from"
            type="date"
            min={NPM_EPOCH}
            max={max}
            value={span.start}
            onChange={(e) =>
              e.target.value && tf.setRange(e.target.value, span.end)
            }
            className="h-8 w-auto"
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="tf-to" className="text-xs">
            To
          </Label>
          <Input
            id="tf-to"
            type="date"
            min={NPM_EPOCH}
            max={max}
            value={span.end}
            onChange={(e) =>
              e.target.value && tf.setRange(span.start, e.target.value)
            }
            className="h-8 w-auto"
          />
        </div>
        {span.window ? null : (
          <Button variant="ghost" size="sm" onClick={() => tf.setWindow("1y")}>
            Reset
          </Button>
        )}
      </div>
      <p className="w-full text-xs text-muted-foreground">
        Drag across the chart to zoom in.
      </p>
    </div>
  );
}

export function WindowToggle({
  value,
  onChange,
}: {
  value: WindowKey | null;
  onChange: (next: WindowKey) => void;
}) {
  return (
    <ToggleGroup
      aria-label="Time range"
      value={value ? [value] : []}
      onValueChange={(v) => v[0] && onChange(v[0] as WindowKey)}
    >
      {WINDOWS.map((w) => (
        <Toggle
          key={w}
          value={w}
          variant="outline"
          size="sm"
          aria-label={WINDOW_LABEL[w][1]}
        >
          {WINDOW_LABEL[w][0]}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
