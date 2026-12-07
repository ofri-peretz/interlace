"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@interlace/ui/alert";
import { ChartFrame } from "@interlace/ui/charts/chart-frame";
import { SeriesTable } from "@interlace/ui/charts/series-table";
import { TimeSeries } from "@interlace/ui/charts/time-series";
import {
  DataTable,
  type DataTableColumn,
} from "@interlace/ui/patterns/data-table";
import { Cluster, Stack } from "@interlace/ui/stack";
import { Toggle } from "@interlace/ui/toggle";
import { Typography } from "@interlace/ui/typography";
import { WithSource } from "@/components/head";
import { SearchForm } from "@/components/search-form";
import { useAsync } from "@/components/use-async";
import { WindowToggle } from "@/components/window-toggle";
import { isWindow, type WindowKey } from "@/lib/dates";
import {
  fmtBytes,
  fmtCompact,
  fmtCount,
  fmtDate,
  fmtPct,
  UNAVAILABLE,
} from "@/lib/format";
import {
  growthOf,
  loadPackage,
  weeklyValue,
  type PackageFacts,
} from "@/lib/load";
import { licenseOf, SRC } from "@/lib/npm";
import {
  compareHref,
  MAX_COMPARE,
  packageHref,
  parseNames,
} from "@/lib/params";
import { needsLog, normalizePeak, weeklyRows, type Point } from "@/lib/series";

async function load(key: string): Promise<PackageFacts[]> {
  const [names, window] = key.split("|");
  const now = new Date();
  return Promise.all(
    names
      .split(",")
      .map((name) => loadPackage(fetch, name, window as WindowKey, now)),
  );
}

const COLUMNS: DataTableColumn<PackageFacts>[] = [
  {
    id: "name",
    header: "Package",
    rowHeader: true,
    cell: (r) => (
      <Link className="underline underline-offset-2" href={packageHref(r.name)}>
        {r.name}
      </Link>
    ),
  },
  {
    id: "version",
    header: <WithSource source={SRC.registry}>Latest version</WithSource>,
    cell: (r) => (r.latest.ok ? r.latest.value.version : UNAVAILABLE),
  },
  {
    id: "published",
    header: <WithSource source={SRC.registry}>Last publish</WithSource>,
    cell: (r) => fmtDate(r.published.ok ? r.published.value : null),
  },
  {
    id: "weekly",
    header: <WithSource source={SRC.downloads}>Weekly downloads</WithSource>,
    align: "end",
    cell: (r) => fmtCount(weeklyValue(r.weekly)),
  },
  {
    id: "growth",
    header: <WithSource source={SRC.downloads}>4-week growth</WithSource>,
    align: "end",
    cell: (r) => fmtPct(growthOf(r.weekly)),
  },
  {
    id: "min",
    header: <WithSource source={SRC.bundle}>Bundle min</WithSource>,
    align: "end",
    cell: (r) => fmtBytes(r.bundle.ok ? r.bundle.value.size : null),
  },
  {
    id: "gzip",
    header: <WithSource source={SRC.bundle}>Bundle gzip</WithSource>,
    align: "end",
    cell: (r) => fmtBytes(r.bundle.ok ? r.bundle.value.gzip : null),
  },
  {
    id: "deps",
    header: <WithSource source={SRC.registry}>Dependencies</WithSource>,
    align: "end",
    cell: (r) =>
      fmtCount(
        r.latest.ok
          ? Object.keys(r.latest.value.dependencies ?? {}).length
          : null,
      ),
  },
  {
    id: "dependents",
    header: <WithSource source={SRC.dependents}>Dependents</WithSource>,
    align: "end",
    cell: (r) =>
      fmtCompact(r.dependents.ok ? r.dependents.value.packages : null),
  },
  {
    id: "license",
    header: <WithSource source={SRC.registry}>License</WithSource>,
    cell: (r) =>
      r.latest.ok ? (licenseOf(r.latest.value) ?? UNAVAILABLE) : UNAVAILABLE,
  },
];

export function CompareView() {
  const params = useSearchParams();
  const router = useRouter();
  const names = parseNames(params.get("p"));
  const w = params.get("w");
  const window: WindowKey = isWindow(w) ? w : "1y";
  const { data, loading } = useAsync(`${names.join(",")}|${window}`, load);
  const [hidden, setHidden] = useState<string[]>([]);
  const [normalized, setNormalized] = useState(false);

  if (names.length === 0) {
    return (
      <Stack gap="md">
        <Typography variant="h1">Compare packages</Typography>
        <SearchForm />
      </Stack>
    );
  }

  const shown = (data ?? []).filter(
    (p) => p.weekly.ok && !hidden.includes(p.name),
  );
  const failed = (data ?? []).filter((p) => !p.weekly.ok);
  const series = shown.map((p) => {
    const points: Point[] = p.weekly.ok ? p.weekly.value : [];
    return {
      label: p.name,
      points: normalized ? normalizePeak(points) : points,
    };
  });
  const unit = normalized ? "% of peak" : "downloads";
  const log = needsLog(series.map((s) => s.points));

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">{names.join(" vs ")}</Typography>
        <Typography tone="muted">
          Up to {MAX_COMPARE} packages. Edit the list to change the comparison.
        </Typography>
      </Stack>
      <SearchForm initial={names.join(", ")} />

      <Cluster>
        <WindowToggle
          value={window}
          onChange={(next) => router.replace(`${compareHref(names)}&w=${next}`)}
        />
        <Toggle
          variant="outline"
          size="sm"
          pressed={normalized}
          onPressedChange={setNormalized}
        >
          Normalize (% of each package&apos;s peak)
        </Toggle>
      </Cluster>

      <Cluster aria-label="Show or hide a series">
        {names.map((name) => (
          <Toggle
            key={name}
            variant="pill"
            size="xs"
            pressed={!hidden.includes(name)}
            onPressedChange={(on) =>
              setHidden((h) =>
                on ? h.filter((n) => n !== name) : [...h, name],
              )
            }
          >
            {name}
          </Toggle>
        ))}
      </Cluster>

      {failed.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>
            Downloads unavailable for {failed.map((p) => p.name).join(", ")}
          </AlertTitle>
          <AlertDescription>
            {failed
              .map((p) => `${p.name}: ${p.weekly.ok ? "" : p.weekly.reason}`)
              .join("; ")}
            . Missing is not zero.
          </AlertDescription>
        </Alert>
      )}

      <ChartFrame
        title="Weekly downloads"
        subtitle={`Complete Monday to Sunday weeks, ${window === "all" ? "all time" : `last ${window === "1y" ? "year" : "3 years"}`}${log ? ", log scale (spread over 100x)" : ""}`}
        sources={[{ label: SRC.downloads.label, href: SRC.downloads.href }]}
        note="Downloads count package fetches, including CI runs and mirrors. They are not users."
        updated={new Date().toISOString().slice(0, 10)}
        download={{
          filename: "npm-weekly-downloads",
          rows: weeklyRows(series),
          columns: ["week", ...series.map((s) => s.label)],
        }}
        table={
          <SeriesTable
            series={series}
            caption="Weekly downloads by package"
            keyLabel="Week starting"
          />
        }
      >
        <TimeSeries
          points={series[0]?.points ?? []}
          compare={series
            .slice(1)
            .map((s) => ({ points: s.points, label: s.label, unit }))}
          label={series[0]?.label ?? "No series shown"}
          unit={unit}
          scale={log ? "log" : "linear"}
          loading={loading}
          height={280}
        />
      </ChartFrame>

      <DataTable
        caption="Side by side"
        columns={COLUMNS}
        rows={data ?? []}
        rowKey={(r) => r.name}
        loading={loading}
        empty="Nothing to compare."
      />
    </Stack>
  );
}
