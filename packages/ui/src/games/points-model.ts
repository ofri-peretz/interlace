/**
 * @interlace/ui — points-model
 *
 * Spend a budget of points across options: "you have 100 points, put them
 * where you want more time". It shows strength of preference, which a
 * one-choice poll hides, and nobody can vote for everything.
 *
 * `checkSplit` says whether one person's split is valid: known options,
 * whole steps, nothing negative, the whole budget spent (or no more than it,
 * with `partial`). `totalPoints` adds the room's valid splits per option and
 * ranks them; invalid splits are left out, so a bad message cannot skew the
 * room, and each person counts once (the last split they sent).
 */

export interface PointsRules {
  /** @default 100 */
  budget?: number;
  /** Points move in steps of this size. @default 10 */
  step?: number;
  /** Allow sending before the whole budget is spent. @default false */
  partial?: boolean;
}

export type Split = Readonly<Record<string, number>>;

export type SplitRefusal = 'unknown-option' | 'not-a-step' | 'negative' | 'over-budget' | 'under-budget';

function isSplit(split: unknown): split is Split {
  return typeof split === 'object' && split !== null && !Array.isArray(split);
}

/** A host rule that is not a usable number falls back to its default. */
function rule(value: number | undefined, fallback: number, min: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
}

function rulesOf(rules: PointsRules): { budget: number; step: number; partial: boolean } {
  const { budget, step, partial = false } = rules;
  return { budget: rule(budget, 100, 0), step: rule(step, 10, Number.MIN_VALUE), partial };
}

/** Adds up the real amounts; anything that is not a finite number counts as nothing. */
export function spentOf(split: Split): number {
  if (!isSplit(split)) return 0;
  let spent = 0;
  for (const n of Object.values(split)) if (typeof n === 'number' && Number.isFinite(n)) spent += n;
  return spent;
}

export function checkSplit(
  split: Split,
  options: readonly string[],
  rules: PointsRules = {},
): { ok: true } | { ok: false; reason: SplitRefusal } {
  if (!isSplit(split)) return { ok: false, reason: 'unknown-option' };
  const { budget, step, partial } = rulesOf(rules);
  const known = new Set(Array.isArray(options) ? options : []);
  for (const [id, n] of Object.entries(split)) {
    if (!known.has(id)) return { ok: false, reason: 'unknown-option' };
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return { ok: false, reason: 'negative' };
    if (n % step !== 0) return { ok: false, reason: 'not-a-step' };
  }
  const spent = spentOf(split);
  if (spent > budget) return { ok: false, reason: 'over-budget' };
  if (!partial && spent < budget) return { ok: false, reason: 'under-budget' };
  return { ok: true };
}

export interface PointsTotal {
  id: string;
  points: number;
  /** 0 to 1 of all points the room spent. */
  share: number;
  /** People who put anything on this option. */
  backers: number;
}

/**
 * Room totals, most points first (ties keep the options' order). `splits`
 * maps each person to their split; pass the latest per person.
 */
export function totalPoints(
  splits: Readonly<Record<string, Split>>,
  options: readonly string[],
  rules: PointsRules = {},
): { totals: PointsTotal[]; people: number } {
  const ids = [...new Set(Array.isArray(options) ? options : [])];
  const sum = new Map(ids.map((id) => [id, { points: 0, backers: 0 }]));
  let people = 0;
  for (const split of isSplit(splits) ? Object.values(splits) : []) {
    if (!checkSplit(split, options, rules).ok) continue;
    people++;
    for (const [id, n] of Object.entries(split)) {
      const row = sum.get(id) as { points: number; backers: number };
      row.points += n;
      if (n > 0) row.backers++;
    }
  }
  const all = [...sum.values()].reduce((a, r) => a + r.points, 0);
  const totals = ids
    .map((id, i) => ({ id, i, ...(sum.get(id) as { points: number; backers: number }) }))
    .sort((a, b) => b.points - a.points || a.i - b.i)
    .map(({ id, points, backers }) => ({ id, points, backers, share: all > 0 ? points / all : 0 }));
  return { totals, people };
}

/** Moves `delta` points onto (or off) one option, kept within the budget and above zero. */
export function nudge(split: Split, id: string, delta: number, rules: PointsRules = {}): Split {
  const base: Split = isSplit(split) ? split : {};
  if (!Number.isFinite(delta)) return base;
  const { budget } = rulesOf(rules);
  const current = base[id] ?? 0;
  const room = budget - spentOf(base);
  const next = Math.max(0, current + Math.min(delta, room));
  return { ...base, [id]: next };
}
