"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChartFrame } from "@interlace/ui/charts/chart-frame";
import { SeriesTable } from "@interlace/ui/charts/series-table";
import { AreaChart, BarChart } from "@interlace/ui/charts/xy-chart";
import { StatGroup } from "@interlace/ui/patterns/stat-group";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { SearchForm } from "@/components/search-form";
import { useAsync } from "@/components/use-async";
import { trendCaption, WindowToggle } from "@/components/window-toggle";
import { isDaily, isWindow, type WindowKey } from "@/lib/dates";
import {
  fmtBytes,
  fmtCompact,
  fmtCount,
  fmtDate,
  fmtPct,
  fmtSlot,
  UNAVAILABLE,
} from "@/lib/format";
import {
  growthOf,
  loadPackage,
  weeklyValue,
  type PackageFacts,
} from "@/lib/load";
import { fetchPackument, licenseOf, SRC, type Packument } from "@/lib/npm";
import {
  authorHref,
  compareHref,
  isPackageName,
  packageHref,
} from "@/lib/params";
import type { Result } from "@/lib/result";
import { medianGapDays, releasesPerMonth } from "@/lib/series";

interface Data {
  facts: PackageFacts;
  packument: Result<Packument>;
}

async function load(key: string): Promise<Data> {
  const [name, window] = key.split("|");
  const [facts, packument] = await Promise.all([
    loadPackage(fetch, name, window as WindowKey, new Date()),
    fetchPackument(fetch, name),
  ]);
  return { facts, packument };
}

const cleanRepo = (url: string) =>
  url
    .replace(/^git\+/, "")
    .replace(/\.git$/, "")
    .replace(/^git:\/\//, "https://");

export function PackageView() {
  const params = useSearchParams();
  const router = useRouter();
  const name = (params.get("name") ?? "").trim().toLowerCase();
  const w = params.get("w");
  const window: WindowKey = isWindow(w) ? w : "1y";
  const valid = isPackageName(name);
  const { data, loading } = useAsync(valid ? `${name}|${window}` : "", load);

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
  const unit = isDaily(window) ? "day" : "week";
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
            label: "Minified + gzip",
            value: f?.bundle.ok ? fmtBytes(f.bundle.value.gzip) : UNAVAILABLE,
            delta: f?.bundle.ok
              ? `${fmtBytes(f.bundle.value.size)} minified`
              : undefined,
            footnote: SRC.bundle.label,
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

      <WindowToggle
        value={window}
        onChange={(next) => router.replace(`${packageHref(name)}&w=${next}`)}
      />
      <ChartFrame
        title="Downloads"
        subtitle={trendCaption(window)}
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
            keyLabel={isDaily(window) ? "Day" : "Week starting"}
          />
        }
      >
        <AreaChart
          series={[{ name, points: trend }]}
          label={`Downloads of ${name}`}
          formatTime={fmtSlot}
          loading={loading}
          empty={
            f && !f.trend.ok
              ? `Downloads unavailable: ${f.trend.reason}`
              : "No downloads in this range"
          }
          height={260}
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
    </Stack>
  );
}
