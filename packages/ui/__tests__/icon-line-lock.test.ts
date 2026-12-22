import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * An icon or mark beside text is centred on the first line, not pushed down by a spacing step.
 * The 8px grid sweeps (#501, #503) rounded 2px nudges up to `mt-2`, which left ticks and bells
 * about 6px below their labels. Give the icon the line's height (`h-lh`), or, for a mark with its
 * own box, nudge it with a transform.
 */
const SRC = path.resolve(import.meta.dirname, '../src');
const NUDGED =
  /(?<![\w-])mt-\d(?=[^'"`]*(?<![\w:[\]&-])size-[2-6](?![\w.]))|(?<![\w:[\]&-])size-[2-6](?![\w.])(?=[^'"`]*(?<![\w-])mt-\d)|<Checkbox[^>]*mt-\d/g;

const nudged = (source: string) => [...source.matchAll(NUDGED)].map((m) => m[0]);

describe('icon line lock', () => {
  it('recognises a nudged icon', () => {
    expect(nudged('<Check className="text-primary mt-2 size-4 shrink-0" />')).toHaveLength(1);
    expect(nudged('<Checkbox required className="mt-2" />')).toHaveLength(1);
    expect(nudged('<Check className="text-primary h-lh w-4 shrink-0" />')).toHaveLength(0);
  });

  it('no icon is pushed below its line by a margin', () => {
    const offenders = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx'))
      .flatMap((f) => nudged(readFileSync(path.join(SRC, f), 'utf8')).map(() => f));
    expect(offenders).toEqual([]);
  });
});
