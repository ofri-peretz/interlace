"use client";
import { useSearchParams } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@interlace/ui/alert";
import { ChartFrame } from "@interlace/ui/charts/chart-frame";
import { SeriesTable } from "@interlace/ui/charts/series-table";
import { TimeSeries } from "@interlace/ui/charts/time-series";
import {
  DataTable,
  type DataTableColumn,
} from "@interlace/ui/patterns/data-table";
import { Stack } from "@interlace/ui/stack";
import { StatStrip } from "@interlace/ui/stat-strip";
import { Typography } from "@interlace/ui/typography";
import { WithSource } from "@/components/head";
import { SearchForm } from "@/components/search-form";
import { useAsync } from "@/components/use-async";
import { fmtCount, fmtDate, UNAVAILABLE } from "@/lib/format";
import {
  eventsByWeek,
  fetchEvents,
  fetchRepos,
  fetchUser,
  GH_SRC,
  type GhRepo,
} from "@/lib/github";
import { isGithubUser } from "@/lib/params";

async function load(user: string) {
  const [profile, repos, events] = await Promise.all([
    fetchUser(fetch, user),
    fetchRepos(fetch, user),
    fetchEvents(fetch, user),
  ]);
  return { profile, repos, events };
}

const COLUMNS: DataTableColumn<GhRepo>[] = [
  {
    id: "name",
    header: "Repository",
    rowHeader: true,
    cell: (r) => (
      <a className="underline underline-offset-2" href={r.html_url}>
        {r.name}
      </a>
    ),
  },
  {
    id: "stars",
    header: <WithSource source={GH_SRC}>Stars</WithSource>,
    align: "end",
    cell: (r) => fmtCount(r.stargazers_count),
  },
  {
    id: "forks",
    header: <WithSource source={GH_SRC}>Forks</WithSource>,
    align: "end",
    cell: (r) => fmtCount(r.forks_count),
  },
  {
    id: "language",
    header: "Language",
    cell: (r) => r.language ?? UNAVAILABLE,
  },
  { id: "pushed", header: "Last push", cell: (r) => fmtDate(r.pushed_at) },
];

export function GithubView() {
  const user = (useSearchParams().get("user") ?? "").trim();
  const valid = isGithubUser(user);
  const { data, loading } = useAsync(valid ? user : "", load);

  if (!valid) {
    return (
      <Stack gap="md">
        <Typography variant="h1">GitHub</Typography>
        <Typography tone="muted">Open /github?user=&lt;login&gt;.</Typography>
        <SearchForm />
      </Stack>
    );
  }

  const profile = data?.profile.ok ? data.profile.value : null;
  const repos = data?.repos.ok ? data.repos.value : [];
  const weekly = data?.events.ok ? eventsByWeek(data.events.value) : [];
  const stars = data?.repos.ok
    ? repos.reduce((sum, r) => sum + r.stargazers_count, 0)
    : null;
  const limited = [data?.profile, data?.repos, data?.events].some(
    (r) => r && !r.ok,
  );

  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">{profile?.name ?? user}</Typography>
        <Typography tone="muted">
          {profile?.bio ?? "Public profile and activity."} Unauthenticated
          GitHub calls are limited to 60 an hour per network, so some figures
          may be unavailable.
        </Typography>
      </Stack>

      {limited && (
        <Alert variant="destructive">
          <AlertTitle>Some GitHub data is unavailable</AlertTitle>
          <AlertDescription>
            {[data?.profile, data?.repos, data?.events]
              .flatMap((r) => (r && !r.ok ? [r.reason] : []))
              .join("; ")}{" "}
            ({GH_SRC.label}).
          </AlertDescription>
        </Alert>
      )}

      <StatStrip
        caption="Profile"
        loading={loading}
        items={[
          {
            key: "followers",
            label: "Followers",
            value: profile ? fmtCount(profile.followers) : UNAVAILABLE,
            note: GH_SRC.label,
          },
          {
            key: "repos",
            label: "Public repositories",
            value: profile ? fmtCount(profile.public_repos) : UNAVAILABLE,
            note: GH_SRC.label,
          },
          {
            key: "stars",
            label: "Stars on own repos (first 100)",
            value: fmtCount(stars),
            note: GH_SRC.label,
          },
          {
            key: "since",
            label: "Member since",
            value: fmtDate(profile?.created_at),
            note: GH_SRC.label,
          },
        ]}
      />

      <ChartFrame
        title="Public activity by week"
        subtitle="Events per Monday to Sunday week"
        sources={[{ label: GH_SRC.label, href: GH_SRC.href }]}
        note="GitHub keeps only about the last 90 days and 300 public events, so older weeks are missing, not quiet."
        updated={new Date().toISOString().slice(0, 10)}
        download={{
          filename: `${user}-github-activity`,
          rows: weekly.map((p) => ({ week: p.t, events: p.v })),
        }}
        table={
          <SeriesTable
            series={[{ label: user, points: weekly }]}
            caption={`Weekly public events of ${user}`}
            keyLabel="Week starting"
          />
        }
      >
        <TimeSeries
          points={weekly}
          label={user}
          unit="events"
          loading={loading}
          height={220}
        />
      </ChartFrame>

      <DataTable
        caption="Repositories by stars"
        columns={COLUMNS}
        rows={repos}
        rowKey={(r) => r.name}
        loading={loading}
        empty="No public repositories."
      />
    </Stack>
  );
}
