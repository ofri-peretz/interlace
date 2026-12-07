"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@interlace/ui/button";
import { Input } from "@interlace/ui/input";
import { Label } from "@interlace/ui/label";
import { Toggle, ToggleGroup } from "@interlace/ui/toggle";
import type { Grain } from "@/lib/series";
import {
  addDays,
  addMonths,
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

export const GRAINS: Grain[] = ["day", "week", "month", "year"];
const isGrain = (v: string | null): v is Grain => GRAINS.includes(v as Grain);

/** Column header for a slot of each grain. */
export const GRAIN_LABEL: Record<Grain, string> = {
  day: "Day",
  week: "Week starting",
  month: "Month",
  year: "Year",
};

const GRAIN_CAPTION: Record<Grain, string> = {
  day: "Daily downloads",
  week: "Weekly downloads (complete Monday to Sunday weeks)",
  month: "Monthly downloads (the first and last month may be partial)",
  year: "Yearly downloads (the first and last year may be partial)",
};

/** "Daily downloads, last month" / "Monthly downloads (…), 2025-01-01 to 2025-06-30". */
export const trendCaption = (span: Span, by: Grain): string =>
  `${GRAIN_CAPTION[by]}, ${span.label}`;

/** A slot's `t` (`2026`, `2026-03`, a day) as its first and last day. */
const slotStart = (t: string) =>
  t.length === 4 ? `${t}-01-01` : t.length === 7 ? `${t}-01` : t;
const slotEnd = (t: string, by: Grain) =>
  by === "week"
    ? addDays(t, 6)
    : by === "month"
      ? addDays(addMonths(slotStart(t), 1), -1)
      : by === "year"
        ? `${t}-12-31`
        : t;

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
  const raw = params.get("by");
  // An explicit `?by=` sticks across timeframe changes; without one the span picks day or week.
  const pinned = isGrain(raw) ? raw : null;
  const by: Grain = pinned ?? (span.daily ? "day" : "week");
  const withBy = (q: string) => (pinned ? `${q}&by=${pinned}` : q);
  const go = (q: string) =>
    router.replace(`${base}${base.includes("?") ? "&" : "?"}${q}`);
  const when = span.window
    ? `w=${span.window}`
    : `from=${span.start}&to=${span.end}`;
  return {
    span,
    by,
    key: `${span.start}|${span.end}|${by}`,
    /** Adds the timeframe to another href on this page, so it survives the change. */
    keep: (href: string) =>
      `${href}${href.includes("?") ? "&" : "?"}${withBy(when)}`,
    setWindow: (w: WindowKey) => go(withBy(`w=${w}`)),
    setRange: (from: string, to: string) => go(withBy(`from=${from}&to=${to}`)),
    setBy: (next: Grain) => go(`${when}&by=${next}`),
    /** Chart drag: a slot's `t` is its first day, so the range runs to the slot's last day. */
    zoom: (from: string, to: string) =>
      go(withBy(`from=${slotStart(from)}&to=${slotEnd(to, by)}`)),
  };
}

/** Rebuilds the range a `key` names. */
export const rangeOfKey = (start: string, end: string, by: string) => ({
  start,
  end,
  by: (isGrain(by) ? by : "week") as Grain,
});

/** Presets, a custom from/to, and a reset. Dragging across a chart sets from/to too. */
export function TimeframeControl({ tf }: { tf: Timeframe }) {
  const { span } = tf;
  const max = yesterday(new Date());
  return (
    <div className="flex flex-wrap items-end gap-3">
      <WindowToggle value={span.window} onChange={tf.setWindow} />
      <ToggleGroup
        aria-label="Group downloads by"
        value={[tf.by]}
        onValueChange={(v) => v[0] && tf.setBy(v[0] as Grain)}
      >
        {GRAINS.map((g) => (
          <Toggle key={g} value={g} variant="outline" size="sm">
            {g === "day" ? "Daily" : `${g[0].toUpperCase()}${g.slice(1)}ly`}
          </Toggle>
        ))}
      </ToggleGroup>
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
