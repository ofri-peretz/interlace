import { describe, expect, it } from 'vitest';
import { growthOf, loadAuthorTrend, loadWeekly, sizeOf, weekEndOf, weeklyValue } from '@/lib/load';
import { fail, ok } from '@/lib/result';
import { eachDay } from '@/lib/dates';
import { trailingWeeks } from '@/lib/series';

const src = { label: 'test' };
/** npm's own daily counts for eslint-plugin-browser-security, 5 to 25 Dec 2026. */
const REAL = [
  618, 1339, 1704, 1106, 942, 680, 925, 1094, 566, 1062, 544, 1098, 1013, 734, 479, 521, 1312, 1341,
  2005, 1173, 1677,
];
const days = eachDay('2026-12-05', '2026-12-25');
const real = days.map((t, i) => ({ t, v: REAL[i] }));

const npm = (extra: { day: string; downloads: number }[] = []) =>
  (async () =>
    ({
      ok: true,
      status: 200,
      json: async () => ({
        downloads: [...real.map((p) => ({ day: p.t, downloads: p.v })), ...extra],
      }),
    }) as Response) as unknown as typeof fetch;
const range = { start: '2026-12-05', end: '2026-12-25', by: 'day' as const };

describe('weekly downloads', () => {
  it("equal npm's own last-week number, not the last calendar week", async () => {
    const { weekly } = await loadWeekly(
      npm(),
      'eslint-plugin-browser-security',
      range,
      new Date('2026-12-26T12:00:00Z'),
    );
    // GET /downloads/point/last-week answered 8508 for 2026-12-19 to 2026-12-25.
    expect(weeklyValue(weekly)).toBe(8508);
    expect(weekEndOf(weekly)).toBe('2026-12-25');
  });
  it('ignores a day npm has not counted yet', async () => {
    const { weekly } = await loadWeekly(
      npm([{ day: '2026-12-26', downloads: 0 }]),
      'eslint-plugin-browser-security',
      range,
      new Date('2026-12-27T00:30:00Z'),
    );
    expect(weeklyValue(weekly)).toBe(8508);
  });
  it('cuts every package of a portfolio at the same day as the total', async () => {
    const trend = await loadAuthorTrend(
      (async (url: string) => {
        const quiet = String(url).includes('@s/quiet');
        return {
          ok: true,
          status: 200,
          json: async () => ({
            downloads: real.map((p) => ({
              day: p.t,
              downloads: quiet ? (p.t === '2026-12-25' ? 0 : 1) : p.v,
            })),
          }),
        } as Response;
      }) as unknown as typeof fetch,
      ['@s/busy', '@s/quiet'],
      range,
      new Date('2026-12-26T12:00:00Z'),
    );
    expect(trend.weekly.at(-1)?.v).toBe(8508 + 6);
    expect(trend.perPackage.map((p) => weeklyValue(p.weekly))).toEqual([8508, 6]);
  });
});

describe('trailingWeeks', () => {
  it('cuts whole weeks back from the newest day and drops a partial first one', () => {
    expect(trailingWeeks(real.slice(3))).toEqual([
      { t: '2026-12-12', v: 6111 },
      { t: '2026-12-19', v: 8508 },
    ]);
  });
  it('makes a week with a missing day a gap', () => {
    const gap = real.map((p) => (p.t === '2026-12-14' ? { ...p, v: null } : p));
    expect(trailingWeeks(gap).map((p) => p.v)).toEqual([7314, null, 8508]);
    expect(growthOf(ok(trailingWeeks(gap), src))).toBeNull();
  });
  it('is empty with less than a week', () => {
    expect(trailingWeeks(real.slice(-6))).toEqual([]);
  });
});

describe('sizeOf', () => {
  const v = (version: string, size: number) => ({
    version,
    size,
    gzip: size / 4,
    publishedAt: '',
  });
  const history = ok([v('3.1.8', 390), v('3.1.9', 400)], src);

  it('shows the newest built version while bundlephobia is still building', () => {
    expect(sizeOf('3.3.0', null, history)).toMatchObject({
      ok: true,
      value: { version: '3.1.9', size: 400 },
    });
  });
  it('shows the newest built version when the latest build fails', () => {
    expect(sizeOf('3.3.0', fail('HTTP 503', src), history)).toMatchObject({
      ok: true,
      value: { version: '3.1.9' },
    });
  });
  it('prefers the latest build, named by the version bundlephobia measured', () => {
    const built = ok({ version: '3.3.0', size: 500, gzip: 100, dependencyCount: 1 }, src);
    expect(sizeOf('3.3.0', built, history)).toMatchObject({
      value: { version: '3.3.0', size: 500 },
    });
  });
  it('never shows a version above latest', () => {
    const ahead = ok([v('4.9.0', 1), v('4.10.0', 2), v('5.0.0', 3)], src);
    expect(sizeOf('4.10.1', null, ahead)).toMatchObject({
      value: { version: '4.10.0' },
    });
  });
  it('is pending while a source may still answer, then the reason', () => {
    expect(sizeOf('1.0.0', null, ok([], src))).toBeNull();
    expect(sizeOf('1.0.0', null, null)).toBeNull();
    expect(sizeOf('1.0.0', fail('HTTP 503', src), null)).toBeNull();
    expect(sizeOf('1.0.0', fail('HTTP 503', src), ok([], src))).toMatchObject({
      ok: false,
      reason: 'HTTP 503',
    });
  });
});
