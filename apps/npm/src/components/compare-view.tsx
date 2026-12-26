'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@interlace/ui/alert';
import { ChartFrame } from '@interlace/ui/charts/chart-frame';
import { SeriesTable } from '@interlace/ui/charts/series-table';
import { AreaChart } from '@interlace/ui/charts/xy-chart';
import { StatGroup } from '@interlace/ui/patterns/stat-group';
import { DataTable, type DataTableColumn } from '@interlace/ui/patterns/data-table';
import {
  sortRows,
  type DataTableSort,
  type SortValue,
} from '@interlace/ui/patterns/data-table-model';
import { Cluster, Stack } from '@interlace/ui/stack';
import { Toggle } from '@interlace/ui/toggle';
import { Typography } from '@interlace/ui/typography';
import { WithSource } from '@/components/head';
import { SearchForm } from '@/components/search-form';
import { useAsync } from '@/components/use-async';
import {
  rangeOfKey,
  TimeframeControl,
  GRAIN_LABEL,
  trendCaption,
  useTimeframe,
} from '@/components/window-toggle';
import {
  fmtBytes,
  fmtCompact,
  fmtCount,
  fmtDate,
  fmtPct,
  fmtSlot,
  UNAVAILABLE,
} from '@/lib/format';
import {
  growthOf,
  loadMeta,
  loadWeekly,
  sizeOf,
  momentumOf,
  weeklyValue,
  type PackageFacts,
} from '@/lib/load';
import { fetchBundle, fetchBundleHistory, licenseOf, SRC } from '@/lib/npm';
import { compareHref, MAX_COMPARE, packageHref, parseNames } from '@/lib/params';
import {
  MOMENTUM_RANK,
  needsLog,
  normalizePeak,
  weeklyRows,
  type MomentumLabel,
  type Point,
} from '@/lib/series';

// Bundlephobia can take 30 seconds on one package, so its two answers load apart from the rest, and
// a new timeframe refetches downloads alone.
const each =
  <T,>(fn: (name: string) => Promise<T>) =>
  (names: string): Promise<T[]> =>
    Promise.all(names.split(',').map(fn));
const loadDownloads = (key: string) => {
  const [names, start, end, by] = key.split('|');
  const now = new Date();
  const range = rangeOfKey(start, end, by);
  return each((name) => loadWeekly(fetch, name, range, now))(names);
};
const loadMetas = each((name) => loadMeta(fetch, name));
const loadHistories = each((name) => fetchBundleHistory(fetch, name));
const loadBuilds = each((name) => fetchBundle(fetch, name));

const momentumTone = (label: MomentumLabel | null | undefined) =>
  label == null
    ? ('default' as const)
    : MOMENTUM_RANK[label] >= 3
      ? ('success' as const)
      : MOMENTUM_RANK[label] <= 1
        ? ('danger' as const)
        : ('default' as const);

const bundleOf = (r: PackageFacts) => (r.bundle?.ok ? r.bundle.value : null);

/** A size, named by its version when that is not the latest one. */
const sizeCell = (r: PackageFacts, k: 'size' | 'gzip'): string => {
  const b = bundleOf(r);
  if (!b) return r.bundle ? UNAVAILABLE : 'loading';
  const old = r.latest.ok && r.latest.value.version !== b.version;
  return `${fmtBytes(b[k])}${old ? ` (${b.version})` : ''}`;
};

/** Every column sorts; `value` is what it sorts by, `cell` what it prints. */
type Column = DataTableColumn<PackageFacts> & {
  value: (r: PackageFacts) => SortValue;
};
const COLUMNS: Column[] = (
  [
    {
      id: 'name',
      header: 'Package',
      rowHeader: true,
      value: (r) => r.name,
      cell: (r) => (
        <Link className="underline underline-offset-2" href={packageHref(r.name)}>
          {r.name}
        </Link>
      ),
    },
    {
      id: 'version',
      name: 'latest version',
      header: <WithSource source={SRC.registry}>Latest version</WithSource>,
      value: (r) => (r.latest.ok ? r.latest.value.version : null),
      cell: (r) => (r.latest.ok ? r.latest.value.version : UNAVAILABLE),
    },
    {
      id: 'published',
      name: 'last publish',
      header: <WithSource source={SRC.registry}>Last publish</WithSource>,
      value: (r) => (r.published.ok ? r.published.value : null),
      cell: (r) => fmtDate(r.published.ok ? r.published.value : null),
    },
    {
      id: 'weekly',
      name: 'weekly downloads',
      header: <WithSource source={SRC.downloads}>Weekly downloads</WithSource>,
      align: 'end',
      value: (r) => weeklyValue(r.weekly),
      cell: (r) => fmtCount(weeklyValue(r.weekly)),
    },
    ...(
      [
        ['g4', '4 weeks'],
        ['g13', '3 months'],
        ['g52', '1 year'],
      ] as const
    ).map(([k, label]): Column => ({
      id: k,
      name: `growth, ${label}`,
      header: <WithSource source={SRC.downloads}>{`Growth, ${label}`}</WithSource>,
      align: 'end' as const,
      value: (r: PackageFacts) => momentumOf(r.weekly)?.[k] ?? null,
      cell: (r: PackageFacts) => fmtPct(momentumOf(r.weekly)?.[k]),
    })),
    {
      id: 'trend',
      name: 'trend',
      header: <WithSource source={SRC.downloads}>Trend</WithSource>,
      value: (r) => {
        const l = momentumOf(r.weekly)?.label;
        return l ? MOMENTUM_RANK[l] : null;
      },
      cell: (r) => momentumOf(r.weekly)?.label ?? UNAVAILABLE,
    },
    {
      id: 'min',
      name: 'bundle min',
      header: <WithSource source={SRC.bundle}>Bundle min</WithSource>,
      align: 'end',
      value: (r) => bundleOf(r)?.size,
      cell: (r) => sizeCell(r, 'size'),
    },
    {
      id: 'gzip',
      name: 'bundle gzip',
      header: <WithSource source={SRC.bundle}>Bundle gzip</WithSource>,
      align: 'end',
      value: (r) => bundleOf(r)?.gzip,
      cell: (r) => sizeCell(r, 'gzip'),
    },
    {
      id: 'deps',
      name: 'dependencies',
      header: <WithSource source={SRC.registry}>Dependencies</WithSource>,
      align: 'end',
      value: (r) => depsOf(r),
      cell: (r) => fmtCount(depsOf(r)),
    },
    {
      id: 'dependents',
      name: 'dependents',
      header: <WithSource source={SRC.dependents}>Dependents</WithSource>,
      align: 'end',
      value: (r) => (r.dependents.ok ? r.dependents.value.packages : null),
      cell: (r) => fmtCompact(r.dependents.ok ? r.dependents.value.packages : null),
    },
    {
      id: 'license',
      name: 'license',
      header: <WithSource source={SRC.registry}>License</WithSource>,
      value: (r) => (r.latest.ok ? licenseOf(r.latest.value) : null),
      cell: (r) => (r.latest.ok ? (licenseOf(r.latest.value) ?? UNAVAILABLE) : UNAVAILABLE),
    },
  ] satisfies Column[]
).map((c) => ({ ...c, sortable: true }));

const valueOf = (r: PackageFacts, id: string): SortValue =>
  COLUMNS.find((c) => c.id === id)?.value(r);

const depsOf = (p: PackageFacts): number | null =>
  p.latest.ok ? Object.keys(p.latest.value.dependencies ?? {}).length : null;

/** Each head-to-head metric: how to read it, which way wins, how to print it. */
const METRICS: {
  label: string;
  of: (p: PackageFacts) => number | null;
  low?: boolean;
  fmt: (v: number) => string;
}[] = [
  {
    label: 'Most downloaded',
    of: (p) => weeklyValue(p.weekly),
    fmt: (v) => `${fmtCompact(v)} a week`,
  },
  {
    label: 'Fastest growing',
    of: (p) => growthOf(p.weekly),
    fmt: (v) => `${fmtPct(v)} over 4 weeks`,
  },
  {
    label: 'Most momentum',
    of: (p) => momentumOf(p.weekly)?.accel ?? null,
    fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} pts against its 3-month pace`,
  },
  {
    label: 'Smallest bundle',
    of: (p) => bundleOf(p)?.gzip ?? null,
    low: true,
    fmt: (v) => `${fmtBytes(v)} gzip`,
  },
  {
    label: 'Fewest dependencies',
    of: depsOf,
    low: true,
    fmt: (v) => `${fmtCount(v)} deps`,
  },
];

/** The leader and runner-up of one metric; packages without the number sit out. */
export function podium(rows: PackageFacts[], m: (typeof METRICS)[number]) {
  const ranked = rows
    .map((p) => ({ name: p.name, v: m.of(p) }))
    .filter((r): r is { name: string; v: number } => r.v != null)
    .sort((a, b) => (m.low ? a.v - b.v : b.v - a.v));
  return { first: ranked[0], second: ranked[1] };
}

export function CompareView() {
  const params = useSearchParams();
  const router = useRouter();
  const names = parseNames(params.get('p'));
  const tf = useTimeframe(compareHref(names));
  const key = names.join(',');
  const downloads = useAsync(key && `${key}|${tf.key}`, loadDownloads);
  const metas = useAsync(key, loadMetas);
  const histories = useAsync(key, loadHistories);
  const builds = useAsync(key, loadBuilds);
  const [normalized, setNormalized] = useState(false);
  const [sort, setSort] = useState<DataTableSort | null>(null);

  if (names.length === 0) {
    return (
      <Stack gap="md">
        <Typography variant="h1">Compare packages</Typography>
        <SearchForm onChange={(next) => router.replace(compareHref(next))} />
      </Stack>
    );
  }

  const loading = downloads.loading || metas.loading;
  const data: PackageFacts[] | null =
    downloads.data && metas.data
      ? names.map((name, i) => {
          const meta = metas.data![i];
          return {
            name,
            ...downloads.data![i],
            ...meta,
            bundle: sizeOf(
              meta.latest.ok ? meta.latest.value.version : null,
              builds.data?.[i] ?? null,
              histories.data?.[i] ?? null,
            ),
          };
        })
      : null;
  const shown = (data ?? []).filter((p) => p.trend.ok);
  const failed = (data ?? []).filter((p) => !p.trend.ok);
  const series = shown.map((p) => {
    const points: Point[] = p.trend.ok ? p.trend.value : [];
    return {
      label: p.name,
      points: normalized ? normalizePeak(points) : points,
    };
  });
  const log = needsLog(series.map((s) => s.points));
  const slot = tf.by;

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">{names.join(' vs ')}</Typography>
        <Typography tone="muted">Add up to {MAX_COMPARE} packages; type to search npm.</Typography>
      </Stack>
      <SearchForm
        initial={names}
        onChange={(next) => router.replace(next.length ? tf.keep(compareHref(next)) : '/compare')}
      />

      <TimeframeControl tf={tf} />
      <Cluster>
        <Toggle variant="outline" size="sm" pressed={normalized} onPressedChange={setNormalized}>
          Normalize (% of each package&apos;s peak)
        </Toggle>
      </Cluster>

      <StatGroup
        aria-label="Weekly downloads per package"
        cols={names.length >= 4 ? 4 : names.length === 3 ? 3 : 2}
        layout="value-first"
        loading={loading}
        stats={(data ?? []).map((p) => {
          const m = momentumOf(p.weekly);
          const b = bundleOf(p);
          return {
            label: `${p.name} a week`,
            value: fmtCompact(weeklyValue(p.weekly)),
            delta: m?.label
              ? `${m.label}: ${fmtPct(m.g4)} 4w, ${fmtPct(m.g13)} 3m, ${fmtPct(m.g52)} 1y`
              : undefined,
            tone: momentumTone(m?.label),
            footnote: `${b ? `${sizeCell(p, 'size')} min, ${fmtBytes(b.gzip)} gzip` : p.bundle ? 'bundle unavailable' : 'bundle loading'}, ${fmtCount(depsOf(p))} deps`,
          };
        })}
      />

      {shown.length > 1 && (
        <StatGroup
          aria-label="Head to head"
          cols={4}
          stats={METRICS.map((m) => {
            const { first, second } = podium(data ?? [], m);
            return {
              label: m.label,
              value: first?.name ?? UNAVAILABLE,
              delta: first && m.fmt(first.v),
              tone: 'success' as const,
              footnote: second && `next: ${second.name}, ${m.fmt(second.v)}`,
            };
          })}
        />
      )}

      {failed.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>Downloads unavailable for {failed.map((p) => p.name).join(', ')}</AlertTitle>
          <AlertDescription>
            {failed.map((p) => `${p.name}: ${p.trend.ok ? '' : p.trend.reason}`).join('; ')}.
            Missing is not zero.
          </AlertDescription>
        </Alert>
      )}

      <ChartFrame
        title="Downloads"
        subtitle={`${trendCaption(tf.span, tf.by)}${normalized ? ", as % of each package's peak" : ''}${log ? ', log scale (spread over 100x)' : ''}`}
        sources={[{ label: SRC.downloads.label, href: SRC.downloads.href }]}
        note="Downloads count package fetches, including CI runs and mirrors. They are not users."
        updated={new Date().toISOString().slice(0, 10)}
        download={{
          filename: 'npm-downloads',
          rows: weeklyRows(series, slot),
          columns: [slot, ...series.map((s) => s.label)],
        }}
        table={
          <SeriesTable
            series={series}
            caption="Downloads by package"
            keyLabel={GRAIN_LABEL[slot]}
          />
        }
      >
        <AreaChart
          series={series.map((x) => ({ name: x.label, points: x.points }))}
          label={`Downloads of ${names.join(', ')}`}
          scale={log ? 'log' : 'linear'}
          format={normalized ? (v) => `${Math.round(v)}%` : undefined}
          formatTime={fmtSlot}
          onZoom={tf.zoom}
          loading={loading}
          empty="No downloads in this range"
          height={320}
        />
      </ChartFrame>

      <div className="overflow-x-auto">
        <DataTable
          caption="Side by side"
          columns={COLUMNS}
          rows={sortRows(data ?? [], sort, valueOf)}
          sort={sort}
          onSortChange={setSort}
          rowKey={(r) => r.name}
          loading={loading}
          empty="Nothing to compare."
        />
      </div>
    </Stack>
  );
}
