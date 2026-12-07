"use client";
import { Toggle, ToggleGroup } from "@interlace/ui/toggle";
import { isDaily, WINDOWS, type WindowKey } from "@/lib/dates";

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

/** "Daily downloads, last month" / "Weekly downloads (complete Monday to Sunday weeks), last year". */
export const trendCaption = (window: WindowKey): string =>
  isDaily(window)
    ? `Daily downloads, ${WINDOW_LABEL[window][1]}`
    : `Weekly downloads (complete Monday to Sunday weeks), ${WINDOW_LABEL[window][1]}`;

export function WindowToggle({
  value,
  onChange,
}: {
  value: WindowKey;
  onChange: (next: WindowKey) => void;
}) {
  return (
    <ToggleGroup
      aria-label="Time range"
      value={[value]}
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
