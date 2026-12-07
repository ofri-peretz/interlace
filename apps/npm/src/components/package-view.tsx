"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@interlace/ui/badge";
import { ChartFrame } from "@interlace/ui/charts/chart-frame";
import { SeriesTable } from "@interlace/ui/charts/series-table";
import { AreaChart, BarChart } from "@interlace/ui/charts/xy-chart";
import { StatGroup } from "@interlace/ui/patterns/stat-group";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { SearchForm } from "@/components/search-form";
import { useAsync } from "@/components/use-async";
import {
  rangeOfKey,
  TimeframeControl,
  GRAIN_LABEL,
  trendCaption,
  useTimeframe,
} from "@/components/window-toggle";
import {
  fmtBytes,
  fmtCompact,
  fmtCount,
  fmtDate,
  fmtPct,
  fmtSeconds,
  fmtSlot,
  UNAVAILABLE,
} from "@/lib/format";
import {
  growthOf,
  loadPackage,
  weeklyValue,
  type PackageFacts,
} from "@/lib/load";
import {
  downloadSeconds,
  fetchBundleHistory,
  fetchPackument,
  licenseOf,
  NETWORKS,
  sideEffectsOf,
  SRC,
  treeShakeable,
  type BundleVersion,
  type Packument,
} from "@/lib/npm";
import {
  authorHref,
  compareHref,
  isPackageName,
  packageHref,
} from "@/lib/params";
import type { Result } from "@/lib/result";
import { medianGapDays, momentum, releasesPerMonth } from "@/lib/series";
import { BadgesPanel } from "@/components/badges-panel";
import { readmeBadges } from "@/lib/badges";

interface Data {
  facts: PackageFacts;
  packument: Result<Packument>;
  history: Result<BundleVersion[]>;
}

async function load(key: string): Promise<Data> {
  const [name, start, end, daily] = key.split("|");
  const [facts, packument, history] = await Promise.all([
    loadPackage(fetch, name, rangeOfKey(start, end, daily), new Date()),
    fetchPackument(fetch, name),
    fetchBundleHistory(fetch, name),
  ]);
  return { facts, packument, history };
}

const cleanRepo = (url: string) =>
  url
    .replace(/^git\+/, "")
    .replace(/\.git$/, "")
    .replace(/^git:\/\//, "https://");

export function PackageView() {
  const params = useSearchParams();
  const name = (params.get("name") ?? "").trim().toLowerCase();
  const tf = useTimeframe(packageHref(name));
  const router = useRouter();
  const valid = isPackageName(name);
  const { data, loading } = useAsync(valid ? `${name}|${tf.key}` : "", load);

  if (!valid) {
    return (
      <Stack gap="md">
        <Typography variant="h1">Package</Typography>
        <SearchForm />
      </Stack>
    );
  }

  const f = data?.facts;
  const latest = f?.latest.ok ? f.latest.value : null;
  const repo = latest?.repository
    ? cleanRepo(
        typeof latest.repository === "string"
          ? latest.repository
          : (latest.repository.url ?? ""),
      )
    : null;
  const trend = f?.trend.ok ? f.trend.value : [];
  const growth = f ? growthOf(f.weekly) : null;
  const mom = f?.weekly.ok ? momentum(f.weekly.value) : null;
  const unit = tf.by;
  const bundle = f?.bundle.ok ? f.bundle.value : null;
  const history = data?.history.ok ? data.history.value : [];
  // The chart sorts slots as strings, so a zero-padded rank keeps version order.
  const slotOf = (v: BundleVersion) =>
    `${String(history.indexOf(v)).padStart(3, "0")}|${v.version}`;
  const current = history.find((v) => v.version === latest?.version);
  const sideEffects = bundle ? sideEffectsOf(bundle) : null;
  const times = data?.packument.ok ? (data.packument.value.time ?? null) : null;
  const releases = times ? releasesPerMonth(times, new Date()) : [];
  const versionCount = times
    ? Object.keys(times).filter((v) => v !== "created" && v !== "modified")
        .length
    : null;
  const gap = times ? medianGapDays(times) : null;

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">{name}</Typography>
        {latest?.description && (
          <Typography tone="muted">{latest.description}</Typography>
        )}
      </Stack>
      <div className="max-w-xl">
        <SearchForm
          initial={[name]}
          onChange={(names) =>
            names.length > 1 && router.push(tf.keep(compareHref(names)))
          }
        />
      </div>

      <StatGroup
        aria-label="Facts"
        cols={3}
        layout="value-first"
        loading={loading}
        stats={[
          {
            label: "Weekly downloads",
            value: f ? fmtCount(weeklyValue(f.weekly)) : UNAVAILABLE,
            delta:
              growth == null ? undefined : `${fmtPct(growth)} over 4 weeks`,
            tone:
              growth == null ? "default" : growth >= 0 ? "success" : "danger",
            footnote: SRC.downloads.label,
          },
          {
            label: "Dependents",
            value: f?.dependents.ok
              ? fmtCompact(f.dependents.value.packages)
              : UNAVAILABLE,
            footnote: SRC.dependents.label,
          },
          {
            label: "Latest version",
            value: latest?.version ?? UNAVAILABLE,
            delta: `published ${fmtDate(f?.published.ok ? f.published.value : null)}`,
            footnote: SRC.registry.label,
          },
          {
            label: "Dependencies",
            value: latest
              ? fmtCount(Object.keys(latest.dependencies ?? {}).length)
              : UNAVAILABLE,
            footnote: SRC.registry.label,
          },
          {
            label: "License",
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
          loading={loading}
          empty={
            f && !f.trend.ok
              ? `Downloads unavailable: ${f.trend.reason}`
              : "No downloads in this range"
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
          loading={loading}
          stats={[
            {
              label: "Minified",
              value: bundle ? fmtBytes(bundle.size) : UNAVAILABLE,
              footnote: SRC.bundle.label,
            },
            {
              label: "Minified + gzip",
              value: bundle ? fmtBytes(bundle.gzip) : UNAVAILABLE,
              footnote: SRC.bundle.label,
            },
            ...Object.entries(NETWORKS).map(([net, rate]) => ({
              label: `Download on ${net}`,
              value: bundle
                ? fmtSeconds(downloadSeconds(bundle.gzip, rate))
                : UNAVAILABLE,
              footnote: `${rate / 1000} kB/s, gzip size`,
            })),
          ]}
        />
        {bundle && (
          <ul aria-label="Bundle traits" className="flex flex-wrap gap-2">
            <li>
              <Badge variant={treeShakeable(bundle) ? "success" : "secondary"}>
                {treeShakeable(bundle)
                  ? "Tree-shakeable"
                  : "Not tree-shakeable"}
              </Badge>
            </li>
            {sideEffects && (
              <li>
                <Badge
                  variant={
                    sideEffects === "Side-effect free" ? "success" : "warning"
                  }
                >
                  {sideEffects}
                </Badge>
              </li>
            )}
            <li>
              <Badge variant="outline">
                {bundle.dependencyCount === 1
                  ? "1 dependency bundled"
                  : `${fmtCount(bundle.dependencyCount)} dependencies bundled`}
              </Badge>
            </li>
          </ul>
        )}
      </Stack>

      <ChartFrame
        title="Size by version"
        subtitle={`Minified and minified + gzip, the last ${history.length || 15} versions bundlephobia has built${current ? `; ${current.version} (latest) highlighted` : ""}.`}
        sources={[{ label: SRC.bundle.label, href: SRC.bundle.href }]}
        table={
          <SeriesTable
            series={[
              {
                label: "Minified",
                points: history.map((v) => ({ t: v.version, v: v.size })),
              },
              {
                label: "Minified + gzip",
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
              name: "Minified",
              points: history.map((v) => ({ t: slotOf(v), v: v.size })),
            },
            {
              name: "Minified + gzip",
              points: history.map((v) => ({ t: slotOf(v), v: v.gzip })),
            },
          ]}
          highlight={current ? slotOf(current) : undefined}
          label={`Bundle size of ${name} by version`}
          legendLabel="Size"
          format={fmtBytes}
          formatTime={(t) => t.split("|")[1] ?? t}
          loading={loading}
          empty={
            data && !data.history.ok
              ? `Size history unavailable: ${data.history.reason}`
              : "Bundlephobia has not built any version yet"
          }
          height={220}
        />
      </ChartFrame>

      <ChartFrame
        title="Release cadence"
        subtitle={`Releases per month, last 24 months. ${versionCount == null ? "Version history unavailable." : `${versionCount} versions in total`}${gap == null ? "" : `, median ${gap.toFixed(1)} days between releases`}.`}
        sources={[{ label: SRC.registry.label, href: SRC.registry.href }]}
      >
        <BarChart
          points={releases}
          label="Releases per month"
          name="Releases"
          formatTime={fmtSlot}
          loading={loading}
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
                <Link
                  className="underline underline-offset-2"
                  href={authorHref(m.name)}
                >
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
              <a
                className="underline underline-offset-2"
                href={latest.homepage}
              >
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
            <Link
              className="underline underline-offset-2"
              href={compareHref([name])}
            >
              Compare with others
            </Link>
          </li>
        </ul>
      </Stack>
      <BadgesPanel
        badges={readmeBadges(
          name,
          bundle && latest
            ? { version: latest.version, size: bundle.size, gzip: bundle.gzip }
            : null,
          mom?.label ? { label: mom.label, g4: mom.g4 } : null,
          new Date(),
        )}
      />
    </Stack>
  );
}
