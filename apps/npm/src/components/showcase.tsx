'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Card, CardContent, CardHeader, CardLink, CardTitle } from '@interlace/ui/card';
import { Sparkline } from '@interlace/ui/charts/sparkline';
import { AreaChart } from '@interlace/ui/charts/xy-chart';
import { CountUp } from '@interlace/ui/effects/count-up';
import { Reveal } from '@interlace/ui/effects/reveal';
import { Typography } from '@interlace/ui/typography';
import { useAsync } from '@/components/use-async';
import { addDays, NPM_EPOCH, yesterday } from '@/lib/dates';
import { fmtCompact, fmtPct, fmtSlot, UNAVAILABLE } from '@/lib/format';
import { fetchManyDownloads } from '@/lib/npm';
import { compareHref, searchTarget } from '@/lib/params';
import { growthPct, latestValue, needsLog, trailingWeeks, type Point } from '@/lib/series';

export const COMPARISONS = [
  ['react', 'vue', 'svelte'],
  ['vitest', 'jest'],
  ['eslint', 'oxlint', '@biomejs/biome'],
  ['express', 'fastify', 'hono'],
];
const HERO = COMPARISONS[0];

/** A year of seven-day sums, ending on the last counted day, for every showcased package, in one bulk call plus the scoped ones. */
async function load(): Promise<Record<string, Point[]>> {
  const end = yesterday(new Date());
  const res = await fetchManyDownloads(fetch, COMPARISONS.flat(), addDays(end, -364), end);
  return Object.fromEntries(
    Object.entries(res).map(([name, r]) => [name, r.ok ? trailingWeeks(r.value) : []]),
  );
}

/** `/?q=react` is the address a browser's site search sends; forward it to the page it names. */
export function QueryRedirect() {
  const q = useSearchParams().get('q');
  const router = useRouter();
  useEffect(() => {
    const target = q ? searchTarget(q) : null;
    if (target) router.replace(target);
  }, [q, router]);
  return null;
}

export function Showcase() {
  const { data, loading } = useAsync('showcase', load);
  const weeks = data ?? {};
  const hero = HERO.map((name) => ({ name, points: weeks[name] ?? [] }));
  // The label says "these 11 packages", so one missing package makes the sum unavailable, not smaller.
  const last = COMPARISONS.flat().map((name) => latestValue(weeks[name] ?? []));
  const total = last.reduce((sum, v) => (sum === null || v === null ? null : sum + v), 0);

  return (
    <>
      <Reveal effect="rise">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'downloads last week, these 11 packages', value: total },
            {
              label: 'react downloads last week',
              value: latestValue(weeks.react ?? []),
            },
            {
              label: 'years of daily npm history to explore',
              value: new Date().getUTCFullYear() - Number(NPM_EPOCH.slice(0, 4)),
            },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border bg-card p-4">
              <Typography variant="h2" as="p" className="tabular-nums">
                {loading ? (
                  '…'
                ) : s.value === null ? (
                  UNAVAILABLE
                ) : (
                  <CountUp
                    value={s.value}
                    format={{ notation: 'compact', maximumFractionDigits: 1 }}
                  />
                )}
              </Typography>
              <Typography tone="muted" variant="caption">
                {s.label}
              </Typography>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal effect="rise" delay={120}>
        <div className="rounded-lg border bg-card p-4">
          <Typography variant="h3" as="h2">
            {HERO.join(' vs ')}, live
          </Typography>
          <Typography tone="muted" variant="caption">
            Weekly downloads, last year. Hover or use the arrow keys; click a name to hide it.
          </Typography>
          <AreaChart
            series={hero}
            label={`Weekly downloads of ${HERO.join(', ')}`}
            scale={needsLog(hero.map((s) => s.points)) ? 'log' : 'linear'}
            formatTime={fmtSlot}
            loading={loading}
            height={300}
          />
        </div>
      </Reveal>

      <section aria-labelledby="examples">
        <Typography variant="h3" as="h2" id="examples">
          Example comparisons
        </Typography>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2">
          {COMPARISONS.map((names, i) => (
            <li key={names.join()}>
              <Reveal effect="rise" delay={i * 80}>
                <Card className="relative transition-shadow duration-(--duration-fast) ease-move hover:shadow-md focus-within:shadow-md">
                  <CardHeader>
                    <CardTitle>
                      <CardLink asChild>
                        <Link href={compareHref(names)}>{names.join(' vs ')}</Link>
                      </CardLink>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <dl className="grid gap-2">
                      {names.map((name) => {
                        const pts = weeks[name] ?? [];
                        const growth = growthPct(pts);
                        return (
                          <div
                            key={name}
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
                          >
                            <dt className="truncate font-mono text-sm">{name}</dt>
                            <dd className="flex items-center gap-3">
                              <Sparkline
                                points={pts.slice(-26)}
                                label={`${name}, last 26 weeks`}
                                loading={loading}
                              />
                              <span className="w-16 text-end tabular-nums text-sm">
                                {fmtCompact(latestValue(pts))}
                                <span className="block text-muted-foreground text-xs">
                                  {fmtPct(growth)}
                                </span>
                              </span>
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </CardContent>
                </Card>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
