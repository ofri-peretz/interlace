'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Badge } from '@interlace/ui/badge';
import { ChartFrame } from '@interlace/ui/charts/chart-frame';
import { SeriesTable } from '@interlace/ui/charts/series-table';
import { AreaChart, BarChart } from '@interlace/ui/charts/xy-chart';
import { StatGroup } from '@interlace/ui/patterns/stat-group';
import { Stack } from '@interlace/ui/stack';
import { Typography } from '@interlace/ui/typography';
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
  fmtSeconds,
  fmtSlot,
  UNAVAILABLE,
} from '@/lib/format';
import { growthOf, loadWeekly, sizeOf, weekEndOf, weeklyValue } from '@/lib/load';
import {
  downloadSeconds,
  fetchBundle,
  fetchBundleHistory,
  fetchDependents,
  fetchLatest,
  fetchPackument,
  fetchPublished,
  licenseOf,
  NETWORKS,
  sideEffectsOf,
  SRC,
  treeShakeable,
  type BundleVersion,
} from '@/lib/npm';
import { authorHref, compareHref, isPackageName, packageHref } from '@/lib/params';
import { medianGapDays, momentum, releasesPerMonth } from '@/lib/series';
import { BadgesPanel } from '@/components/badges-panel';
import { readmeBadges } from '@/lib/badges';

// One load per source, so a slow one holds back only the numbers it owns, and a new timeframe
// refetches downloads alone.
const loadDownloads = (key: string) => {
  const [name, start, end, by] = key.split('|');
  return loadWeekly(fetch, name, rangeOfKey(start, end, by), new Date());
};
const loadRegistry = async (name: string) => {
  const [latest, published] = await Promise.all([
    fetchLatest(fetch, name),
    fetchPublished(fetch, name),
  ]);
  return { latest, published };
};
const loadDependents = (name: string) => fetchDependents(fetch, name);
const loadPackument = (name: string) => fetchPackument(fetch, name);
const loadHistory = (name: string) => fetchBundleHistory(fetch, name);
const loadBuild = (name: string) => fetchBundle(fetch, name);

const cleanRepo = (url: string) =>
  url
    .replace(/^git\+/, '')
    .replace(/\.git$/, '')
    .replace(/^git:\/\//, 'https://');

export function PackageView() {
  const params = useSearchParams();
  const name = (params.get('name') ?? '').trim().toLowerCase();
  const tf = useTimeframe(packageHref(name));
  const router = useRouter();
  const valid = isPackageName(name);
  const key = valid ? name : '';
  const downloads = useAsync(key && `${name}|${tf.key}`, loadDownloads);
  const registry = useAsync(key, loadRegistry);
  const dependents = useAsync(key, loadDependents);
  const packument = useAsync(key, loadPackument);
  const sizes = useAsync(key, loadHistory);
  const build = useAsync(key, loadBuild);

  if (!valid) {
    return (
      <Stack gap="md">
        <Typography variant="h1">Package</Typography>
        <SearchForm />
      </Stack>
    );
  }

  const latest = registry.data?.latest.ok ? registry.data.latest.value : null;
  const published = registry.data?.published;
  const repo = latest?.repository
    ? cleanRepo(
        typeof latest.repository === 'string' ? latest.repository : (latest.repository.url ?? ''),
      )
    : null;
  const weekly = downloads.data?.weekly ?? null;
  const weekEnd = weekEndOf(weekly);
  const trendResult = downloads.data?.trend;
  const trend = trendResult?.ok ? trendResult.value : [];
  const growth = growthOf(weekly);
  const mom = weekly?.ok ? momentum(weekly.value) : null;
  const unit = tf.by;
  const bundle = build.data?.ok ? build.data.value : null;
  const sizeResult = sizeOf(latest?.version ?? null, build.data, sizes.data);
  const size = sizeResult?.ok ? sizeResult.value : null;
  const sizeNote = !size
    ? SRC.bundle.label
    : latest && size.version !== latest.version
      ? `${SRC.bundle.label}, version ${size.version} (${latest.version} not built yet)`
      : `${SRC.bundle.label}, version ${size.version}`;
  const history = sizes.data?.ok ? sizes.data.value : [];
  // The chart sorts slots as strings, so a zero-padded rank keeps version order.
  const slotOf = (v: BundleVersion) =>
    `${String(history.indexOf(v)).padStart(3, '0')}|${v.version}`;
  const current = history.find((v) => v.version === latest?.version);
  const sideEffects = bundle ? sideEffectsOf(bundle) : null;
  const times = packument.data?.ok ? (packument.data.value.time ?? null) : null;
  const releases = times ? releasesPerMonth(times, new Date()) : [];
  const versionCount = times
    ? Object.keys(times).filter((v) => v !== 'created' && v !== 'modified').length
    : null;
  const gap = times ? medianGapDays(times) : null;

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">{name}</Typography>
        {latest?.description && <Typography tone="muted">{latest.description}</Typography>}
      </Stack>
      <div className="max-w-xl">
        <SearchForm
          initial={[name]}
          onChange={(names) => names.length > 1 && router.push(tf.keep(compareHref(names)))}
        />
      </div>

      <StatGroup
        aria-label="Facts"
        cols={3}
        layout="value-first"
        stats={[
          {
            label: 'Weekly downloads',
            loading: downloads.loading,
            value: fmtCount(weeklyValue(weekly)),
            delta: growth == null ? undefined : `${fmtPct(growth)} over 4 weeks`,
            tone: growth == null ? 'default' : growth >= 0 ? 'success' : 'danger',
            footnote: weekEnd
              ? `${SRC.downloads.label}, 7 days to ${fmtSlot(weekEnd)}`
              : SRC.downloads.label,
          },
          {
            label: 'Dependents',
            loading: dependents.loading,
            value: dependents.data?.ok ? fmtCompact(dependents.data.value.packages) : UNAVAILABLE,
            footnote: SRC.dependents.label,
          },
          {
            label: 'Latest version',
            loading: registry.loading,
            value: latest?.version ?? UNAVAILABLE,
            delta: `published ${fmtDate(published?.ok ? published.value : null)}`,
            footnote: SRC.registry.label,
          },
          {
            label: 'Dependencies',
            loading: registry.loading,
            value: latest ? fmtCount(Object.keys(latest.dependencies ?? {}).length) : UNAVAILABLE,
            footnote: SRC.registry.label,
          },
          {
            label: 'License',
            loading: registry.loading,
            value: (latest && licenseOf(latest)) || UNAVAILABLE,
            footnote: SRC.registry.label,
          },
        ]}
      />

      <TimeframeControl tf={tf} />
      <ChartFrame
        title="Downloads"
        subtitle={trendCaption(tf.span, tf.by)}
        sources={[{ label: SRC.downloads.label, href: SRC.downloads.href }]}
        note="Downloads count package fetches, including CI runs and mirrors. They are not users."
        updated={new Date().toISOString().slice(0, 10)}
        download={{
          filename: `${name}-downloads`,
          rows: trend.map((p) => ({ [unit]: p.t, downloads: p.v })),
        }}
        table={
          <SeriesTable
            series={[{ label: name, points: trend }]}
            caption={`Downloads of ${name}`}
            keyLabel={GRAIN_LABEL[tf.by]}
          />
        }
      >
        <AreaChart
          series={[{ name, points: trend }]}
          label={`Downloads of ${name}`}
          formatTime={fmtSlot}
          onZoom={tf.zoom}
          loading={downloads.loading}
          empty={
            trendResult && !trendResult.ok
              ? `Downloads unavailable: ${trendResult.reason}`
              : 'No downloads in this range'
          }
          height={260}
        />
      </ChartFrame>

      <Stack gap="sm">
        <Typography variant="h3" as="h2">
          Bundle size
        </Typography>
        <StatGroup
          aria-label="Bundle size"
          cols={4}
          layout="value-first"
          loading={sizeResult === null}
          stats={[
            {
              label: 'Minified',
              value: fmtBytes(size?.size),
              footnote: sizeNote,
            },
            {
              label: 'Minified + gzip',
              value: fmtBytes(size?.gzip),
              footnote: sizeNote,
            },
            ...Object.entries(NETWORKS).map(([net, rate]) => ({
              label: `Download on ${net}`,
              value: size ? fmtSeconds(downloadSeconds(size.gzip, rate)) : UNAVAILABLE,
              footnote: `${rate / 1000} kB/s, gzip size`,
            })),
          ]}
        />
        {bundle && (
          <ul aria-label="Bundle traits" className="flex flex-wrap gap-2">
            <li>
              <Badge variant={treeShakeable(bundle) ? 'success' : 'secondary'}>
                {treeShakeable(bundle) ? 'Tree-shakeable' : 'Not tree-shakeable'}
              </Badge>
            </li>
            {sideEffects && (
              <li>
                <Badge variant={sideEffects === 'Side-effect free' ? 'success' : 'warning'}>
                  {sideEffects}
                </Badge>
              </li>
            )}
            <li>
              <Badge variant="outline">
                {bundle.dependencyCount === 1
                  ? '1 dependency bundled'
                  : `${fmtCount(bundle.dependencyCount)} dependencies bundled`}
              </Badge>
            </li>
          </ul>
        )}
      </Stack>

      <ChartFrame
        title="Size by version"
        subtitle={`Minified and minified + gzip, the last ${history.length || 15} versions bundlephobia has built${current ? `; ${current.version} (latest) highlighted` : ''}.`}
        sources={[{ label: SRC.bundle.label, href: SRC.bundle.href }]}
        table={
          <SeriesTable
            series={[
              {
                label: 'Minified',
                points: history.map((v) => ({ t: v.version, v: v.size })),
              },
              {
                label: 'Minified + gzip',
                points: history.map((v) => ({ t: v.version, v: v.gzip })),
              },
            ]}
            caption={`Bundle size of ${name} by version`}
            keyLabel="Version"
          />
        }
      >
        <BarChart
          series={[
            {
              name: 'Minified',
              points: history.map((v) => ({ t: slotOf(v), v: v.size })),
            },
            {
              name: 'Minified + gzip',
              points: history.map((v) => ({ t: slotOf(v), v: v.gzip })),
            },
          ]}
          highlight={current ? slotOf(current) : undefined}
          label={`Bundle size of ${name} by version`}
          legendLabel="Size"
          format={fmtBytes}
          formatTime={(t) => t.split('|')[1] ?? t}
          loading={sizes.loading}
          empty={
            sizes.data && !sizes.data.ok
              ? `Size history unavailable: ${sizes.data.reason}`
              : 'Bundlephobia has not built any version yet'
          }
          height={220}
        />
      </ChartFrame>

      <ChartFrame
        title="Release cadence"
        subtitle={`Releases per month, last 24 months. ${versionCount == null ? 'Version history unavailable.' : `${versionCount} versions in total`}${gap == null ? '' : `, median ${gap.toFixed(1)} days between releases`}.`}
        sources={[{ label: SRC.registry.label, href: SRC.registry.href }]}
      >
        <BarChart
          points={releases}
          label="Releases per month"
          name="Releases"
          formatTime={fmtSlot}
          loading={packument.loading}
          empty="Version history unavailable"
          height={200}
        />
      </ChartFrame>

      <Stack gap="xs">
        <Typography variant="h3" as="h2">
          Maintainers
        </Typography>
        {latest?.maintainers?.length ? (
          <ul className="list-disc ps-6">
            {latest.maintainers.map((m) => (
              <li key={m.name}>
                <Link className="underline underline-offset-2" href={authorHref(m.name)}>
                  {m.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Typography tone="muted">
            {UNAVAILABLE} ({SRC.registry.label})
          </Typography>
        )}
      </Stack>

      <Stack gap="xs">
        <Typography variant="h3" as="h2">
          Docs and context
        </Typography>
        <Typography tone="muted">
          Context7 documentation: coming with the daily snapshot.
        </Typography>
      </Stack>

      <Stack gap="xs">
        <Typography variant="h3" as="h2">
          Links
        </Typography>
        <ul className="list-disc ps-6">
          <li>
            <a
              className="underline underline-offset-2"
              href={`https://www.npmjs.com/package/${name}`}
            >
              npm
            </a>
          </li>
          {repo && (
            <li>
              <a className="underline underline-offset-2" href={repo}>
                Repository
              </a>
            </li>
          )}
          {latest?.homepage && (
            <li>
              <a className="underline underline-offset-2" href={latest.homepage}>
                Homepage
              </a>
            </li>
          )}
          <li>
            <a
              className="underline underline-offset-2"
              href={`https://bundlephobia.com/package/${name}`}
            >
              Bundlephobia
            </a>
          </li>
          <li>
            <Link className="underline underline-offset-2" href={compareHref([name])}>
              Compare with others
            </Link>
          </li>
        </ul>
      </Stack>
      <BadgesPanel
        badges={readmeBadges(
          name,
          size,
          mom?.label ? { label: mom.label, g4: mom.g4 } : null,
          new Date(),
        )}
      />
    </Stack>
  );
}
