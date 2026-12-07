"use client";
import { Toggle, ToggleGroup } from "@interlace/ui/toggle";
import { WINDOWS, type WindowKey } from "@/lib/dates";

const LABEL: Record<WindowKey, string> = {
  "1y": "1 year",
  "3y": "3 years",
  all: "All time",
};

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
        <Toggle key={w} value={w} variant="outline" size="sm">
          {LABEL[w]}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
