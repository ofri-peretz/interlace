/**
 * @interlace/ui — TimeSeries constants shared with RadialWeave.
 *
 * No "use client": RadialWeave is a server component, and a plain value imported
 * from a client module is a client reference (undefined) on the server.
 */

import type { DeltaLabels } from "./delta.js";
import { seriesSentence, type SeriesSummary } from "./scale.js";

export const MIN_VIEWPORT = 320 as const;

/**
 * Series identity is a DASH PATTERN first and a hue second — the same rule the
 * annotation marks follow, for the same reason. Two lines separated only by
 * `--chart-1` vs `--chart-2` are one line in a greyscale print, in a screenshot
 * pasted into Slack, and to a red-green colour-blind reader.
 *
 * Exported: `RadialWeave` draws the SAME series in another form, and series
 * three keeping its dash across forms is what makes the two charts one
 * instrument rather than two charts.
 */
export const SERIES_STYLE: readonly {
  stroke: string;
  fill: string;
  dash?: string;
}[] = [
  { stroke: "stroke-chart-1", fill: "fill-chart-1" },
  { stroke: "stroke-chart-2", fill: "fill-chart-2", dash: "12 6" },
  { stroke: "stroke-chart-3", fill: "fill-chart-3", dash: "2 6" },
  { stroke: "stroke-chart-4", fill: "fill-chart-4", dash: "18 6 2 6" },
  { stroke: "stroke-chart-5", fill: "fill-chart-5", dash: "12 6 2 6 2 6" },
];

/** Every fixed word in TimeSeries and RadialWeave. Pass only the ones to change. */
export interface TimeSeriesLabels {
  /** The name of a series with no label, in the legend, readout and table. */
  value: string;
  /** The chart's name in the table caption when it has no label. */
  series: string;
  /** The empty note, given how many points there are (0 or 1). */
  empty: (count: number) => string;
  /** The readout for a series with no value at the pointed-at date. */
  missing: string;
  /** The legend note for series past the drawing limit. */
  notPlotted: (count: number) => string;
  /** How to use the chart from the keyboard, read after the summary. */
  instructions: string;
  /** The table caption, given the series names and, for one series, its unit. */
  tableCaption: (names: readonly string[], unit?: string) => string;
  /** The table's first column header. */
  date: string;
  /** The word in an empty table cell. */
  noData: string;
  /** The sentence read for each series. */
  summary: (summary: SeriesSummary) => string;
  /** Words for the comparison's change. */
  delta: Partial<DeltaLabels>;
}

export const TIME_SERIES_LABELS: TimeSeriesLabels = {
  value: "Value",
  series: "Series",
  empty: (count) =>
    `${count === 0 ? "No data yet." : `Only ${count} point so far.`} ` +
    "A trend needs at least two observations, and history cannot be back-filled.",
  missing: "no data",
  notPlotted: (count) => `${count} more not plotted — see the data table`,
  instructions:
    "Focus this chart and use the left and right arrow keys to read individual values. " +
    "Press Enter or Space to mark a point, then again on a second point to compare the two.",
  tableCaption: (names, unit) =>
    names.length === 1
      ? `${names[0]} — full data${unit ? ` (${unit})` : ""}`
      : `${names.join(", ")} — full data`,
  date: "Date",
  noData: "No data",
  summary: seriesSentence,
  delta: {},
};
