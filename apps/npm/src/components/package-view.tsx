"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChartFrame } from "@interlace/ui/charts/chart-frame";
import { SeriesTable } from "@interlace/ui/charts/series-table";
import { TimeSeries } from "@interlace/ui/charts/time-series";
import { Stack } from "@interlace/ui/stack";
import { StatStrip } from "@interlace/ui/stat-strip";
import { Typography } from "@interlace/ui/typography";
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
  const weekly = f?.weekly.ok ? f.weekly.value : [];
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

      <StatStrip
        caption="Facts"
        loading={loading}
        items={[
          {
            key: "version",
            label: "Latest version",
            value: latest?.version ?? UNAVAILABLE,
            note: SRC.registry.label,
          },
          {
            key: "published",
            label: "Last publish",
            value: fmtDate(f?.published.ok ? f.published.value : null),
            note: SRC.registry.label,
          },
          {
            key: "weekly",
            label: "Weekly downloads",
            value: f ? fmtCount(weeklyValue(f.weekly)) : UNAVAILABLE,
            note: SRC.downloads.label,
          },
          {
            key: "growth",
            label: "4-week growth",
            value: f ? fmtPct(growthOf(f.weekly)) : UNAVAILABLE,
            note: SRC.downloads.label,
          },
          {
            key: "dependents",
            label: "Dependents",
            value: f?.dependents.ok
              ? fmtCompact(f.dependents.value.packages)
              : UNAVAILABLE,
            note: SRC.dependents.label,
          },
          {
            key: "license",
            label: "License",
            value: (latest && licenseOf(latest)) || UNAVAILABLE,
            note: SRC.registry.label,
          },
        ]}
      />

      <WindowToggle
        value={window}
        onChange={(next) => router.replace(`${packageHref(name)}&w=${next}`)}
      />
      <ChartFrame
        title="Weekly downloads"
        subtitle="Complete Monday to Sunday weeks"
        sources={[{ label: SRC.downloads.label, href: SRC.downloads.href }]}
        note="Downloads count package fetches, including CI runs and mirrors. They are not users."
        updated={new Date().toISOString().slice(0, 10)}
        download={{
          filename: `${name}-weekly-downloads`,
          rows: weekly.map((p) => ({ week: p.t, downloads: p.v })),
        }}
        table={
          <SeriesTable
            series={[{ label: name, points: weekly }]}
            caption={`Weekly downloads of ${name}`}
            keyLabel="Week starting"
          />
        }
      >
        <TimeSeries
          points={weekly}
          label={name}
          unit="downloads"
          loading={loading}
          error={f && !f.weekly.ok ? f.weekly.reason : undefined}
          height={260}
        />
      </ChartFrame>

      <ChartFrame
        title="Release cadence"
        subtitle={`Releases per month, last 24 months. ${versionCount == null ? "Version history unavailable." : `${versionCount} versions in total`}${gap == null ? "" : `, median ${gap.toFixed(1)} days between releases`}.`}
        sources={[{ label: SRC.registry.label, href: SRC.registry.href }]}
      >
        <TimeSeries
          points={releases}
          label="Releases"
          unit="releases"
          loading={loading}
          error={!loading && !times ? "unavailable" : undefined}
          height={200}
        />
      </ChartFrame>

      <StatStrip
        caption="Bundle size (latest version)"
        loading={loading}
        items={[
          {
            key: "min",
            label: "Minified",
            value: f?.bundle.ok ? fmtBytes(f.bundle.value.size) : UNAVAILABLE,
            note: SRC.bundle.label,
          },
          {
            key: "gzip",
            label: "Minified + gzip",
            value: f?.bundle.ok ? fmtBytes(f.bundle.value.gzip) : UNAVAILABLE,
            note: SRC.bundle.label,
          },
          {
            key: "deps",
            label: "Dependencies",
            value: latest
              ? fmtCount(Object.keys(latest.dependencies ?? {}).length)
              : UNAVAILABLE,
            note: SRC.registry.label,
          },
        ]}
      />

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
