"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@interlace/ui/button";
import { Input } from "@interlace/ui/input";
import { Label } from "@interlace/ui/label";
import { ShareChart } from "@interlace/ui/charts/share-chart";
import { Alert, AlertDescription, AlertTitle } from "@interlace/ui/alert";
import { ChartFrame } from "@interlace/ui/charts/chart-frame";
import { SeriesTable } from "@interlace/ui/charts/series-table";
import { AreaChart } from "@interlace/ui/charts/xy-chart";
import { StatGroup } from "@interlace/ui/patterns/stat-group";
import {
  DataTable,
  type DataTableColumn,
} from "@interlace/ui/patterns/data-table";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { WithSource } from "@/components/head";
import { useAsync } from "@/components/use-async";
import {
  rangeOfKey,
  TimeframeControl,
  trendCaption,
  useTimeframe,
} from "@/components/window-toggle";
import {
  fmtCompact,
  fmtCount,
  fmtDate,
  fmtPct,
  fmtSlot,
  UNAVAILABLE,
} from "@/lib/format";
import {
  growthOf,
  loadAuthorTrend,
  weeklyValue,
  type AuthorTrend,
} from "@/lib/load";
import { growthPct, type Point } from "@/lib/series";
import {
  fetchPortfolio,
  searchAuthors,
  SRC,
  type PortfolioPackage,
} from "@/lib/npm";
import { authorHref, packageHref } from "@/lib/params";
import type { Result } from "@/lib/result";

/** Unscoped packages share bulk calls (128 each), scoped ones cost a call each; past this the page says it stopped. */
const MAX_PACKAGES = 256;

interface Data {
  portfolio: Result<PortfolioPackage[]>;
  trend: AuthorTrend | null;
}

async function load(key: string): Promise<Data> {
  const [name, start, end, daily] = key.split("|");
  const portfolio = await fetchPortfolio(fetch, name);
  if (!portfolio.ok) return { portfolio, trend: null };
  const names = portfolio.value.slice(0, MAX_PACKAGES).map((p) => p.name);
  return {
    portfolio,
    trend: await loadAuthorTrend(
      fetch,
      names,
      rangeOfKey(start, end, daily),
      new Date(),
    ),
  };
}

interface Row extends PortfolioPackage {
  weekly: Result<Point[]> | null;
  share: number | null;
}

/** How many packages get their own line and their own slice; the rest are summed as "Other". */
const TOP = 5;

const COLUMNS: DataTableColumn<Row>[] = [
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
    header: <WithSource source={SRC.registry}>Version</WithSource>,
    cell: (r) => r.version,
  },
  {
    id: "date",
    header: <WithSource source={SRC.registry}>Last publish</WithSource>,
    cell: (r) => fmtDate(r.date),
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
    id: "share",
    header: <WithSource source={SRC.downloads}>Share of weekly</WithSource>,
    align: "end",
    cell: (r) =>
      r.share == null ? UNAVAILABLE : `${(r.share * 100).toFixed(1)}%`,
  },
];

/** npm usernames as you type, through the browser's own datalist. */
function AuthorSearch({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [list, setList] = useState<string[]>([]);
  const q = text.trim().toLowerCase();
  useEffect(() => {
    if (q.length < 3) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      void searchAuthors(
        (u, i) => fetch(u, { ...i, signal: ctl.signal }),
        q,
      ).then((names) => !ctl.signal.aborted && setList(names));
    }, 200);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (q) router.push(authorHref(q));
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Label htmlFor="author-q">npm username</Label>
        <Input
          id="author-q"
          list="author-suggestions"
          autoComplete="off"
          placeholder="sindresorhus"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <datalist id="author-suggestions">
          {(q.length < 3 ? [] : list).map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </div>
      <Button type="submit">Open</Button>
    </form>
  );
}

export function AuthorView() {
  const params = useSearchParams();
  const name = (params.get("name") ?? "").trim().toLowerCase();
  const tf = useTimeframe(authorHref(name));
  const { data, loading } = useAsync(name ? `${name}|${tf.key}` : "", load);

  if (!name) {
    return (
      <Stack gap="md">
        <Typography variant="h1">Author</Typography>
        <Typography tone="muted">
          Open /author?name=&lt;npm username&gt;.
        </Typography>
        <AuthorSearch />
      </Stack>
    );
  }

  const packages = data?.portfolio.ok ? data.portfolio.value : [];
  const trend = data?.trend;
  const weekly = trend?.weekly ?? [];
  const total = weekly.length ? (weekly.at(-1)?.v ?? null) : null;
  const rows: Row[] = packages
    .map((p) => {
      const w =
        trend?.perPackage.find((t) => t.name === p.name)?.weekly ?? null;
      const v = weeklyValue(w);
      return { ...p, weekly: w, share: v != null && total ? v / total : null };
    })
    .sort(
      (a, b) => (weeklyValue(b.weekly) ?? -1) - (weeklyValue(a.weekly) ?? -1),
    );
  const points = trend?.trend ?? [];
  const leaders = rows.slice(0, TOP).filter((r) => r.share != null);
  const lines = leaders.map((r) => ({
    name: r.name,
    points: trend?.perPackage.find((t) => t.name === r.name)?.trend ?? [],
  }));
  const rest = 1 - leaders.reduce((n, r) => n + (r.share ?? 0), 0);
  const unit = tf.span.daily ? "Day" : "Week starting";
  const growth = trend ? growthPct(weekly) : null;
  const top = rows[0];

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">{name}</Typography>
        <Typography tone="muted">
          Packages where {name} is a current maintainer, from the npm registry
          search. Packages they no longer maintain are not counted.
        </Typography>
      </Stack>

      {data && !data.portfolio.ok && (
        <Alert variant="destructive">
          <AlertTitle>Portfolio unavailable</AlertTitle>
          <AlertDescription>
            {data.portfolio.reason} ({SRC.registry.label}).
          </AlertDescription>
        </Alert>
      )}
      {data?.portfolio.ok && packages.length === 0 && (
        <Alert>
          <AlertTitle>No packages found</AlertTitle>
          <AlertDescription>
            The registry lists no packages for the npm username &quot;{name}
            &quot;. Check the spelling: this is the npm username, not the GitHub
            login.
          </AlertDescription>
        </Alert>
      )}
      {packages.length > MAX_PACKAGES && (
        <Alert>
          <AlertTitle>
            Showing downloads for the first {MAX_PACKAGES} of {packages.length}{" "}
            packages
          </AlertTitle>
          <AlertDescription>
            Each package is one more call to the downloads API, so the rest are
            listed without downloads.
          </AlertDescription>
        </Alert>
      )}
      {trend && trend.failed > 0 && (
        <Alert variant="destructive">
          <AlertTitle>
            {trend.failed} package(s) had no download data
          </AlertTitle>
          <AlertDescription>
            The total below leaves them out; it is a floor, not a count of
            everything.
          </AlertDescription>
        </Alert>
      )}

      <StatGroup
        aria-label="Portfolio"
        cols={3}
        layout="value-first"
        loading={loading}
        stats={[
          {
            label: "Weekly downloads, summed",
            value: fmtCount(total),
            delta:
              growth == null ? undefined : `${fmtPct(growth)} over 4 weeks`,
            tone:
              growth == null ? "default" : growth >= 0 ? "success" : "danger",
            footnote: SRC.downloads.label,
          },
          {
            label: "Packages maintained",
            value: data?.portfolio.ok ? fmtCount(packages.length) : UNAVAILABLE,
            footnote: SRC.registry.label,
          },
          {
            label: "Most downloaded",
            value: top?.name ?? UNAVAILABLE,
            delta: top
              ? `${fmtCompact(weeklyValue(top.weekly))} a week`
              : undefined,
            footnote: SRC.downloads.label,
          },
        ]}
      />

      <TimeframeControl tf={tf} />
      <ChartFrame
        title="Downloads across the portfolio"
        subtitle={`${trendCaption(tf.span)}. Every package's daily counts added together.`}
        sources={[
          { label: SRC.downloads.label, href: SRC.downloads.href },
          { label: SRC.registry.label, href: SRC.registry.href },
        ]}
        note="Downloads count package fetches, not users. A fetch of a package that depends on another counts for both."
        updated={new Date().toISOString().slice(0, 10)}
        download={{
          filename: `${name}-downloads`,
          rows: points.map((p) => ({
            [tf.span.daily ? "day" : "week"]: p.t,
            downloads: p.v,
          })),
        }}
        table={
          <SeriesTable
            series={[{ label: name, points }]}
            caption={`Summed downloads of ${name}`}
            keyLabel={unit}
          />
        }
      >
        <AreaChart
          series={[{ name, points }]}
          label={`Summed downloads of ${name}`}
          formatTime={fmtSlot}
          loading={loading}
          height={260}
          onZoom={tf.zoom}
        />
      </ChartFrame>

      <ChartFrame
        title={`Top ${TOP} packages`}
        subtitle={`${trendCaption(tf.span)}. Each package on its own line; the legend hides one.`}
        sources={[{ label: SRC.downloads.label, href: SRC.downloads.href }]}
        updated={new Date().toISOString().slice(0, 10)}
        table={
          <SeriesTable
            series={lines.map((l) => ({ label: l.name, points: l.points }))}
            caption={`Downloads of ${name}'s top packages`}
            keyLabel={unit}
          />
        }
      >
        <AreaChart
          series={lines}
          label={`Downloads of ${name}'s top packages`}
          formatTime={fmtSlot}
          loading={loading}
          height={260}
          onZoom={tf.zoom}
        />
      </ChartFrame>

      {leaders.length > 0 && (
        <ShareChart
          label="Share of last week's downloads"
          categories={[
            ...leaders.map((r) => ({ id: r.name, label: r.name })),
            ...(rest > 0.0005
              ? [{ id: "other", label: "Other packages" }]
              : []),
          ]}
          rows={[
            {
              label: name,
              values: {
                ...Object.fromEntries(
                  leaders.map((r) => [r.name, r.share ?? 0]),
                ),
                other: Math.max(rest, 0),
              },
              total: 1,
            },
          ]}
          precision={1}
          loading={loading}
        />
      )}

      <DataTable
        caption="Top packages"
        columns={COLUMNS}
        rows={rows}
        rowKey={(r) => r.name}
        loading={loading}
        empty="No packages."
      />
    </Stack>
  );
}
