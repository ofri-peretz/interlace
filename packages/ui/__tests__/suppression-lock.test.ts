/**
 * Suppression lock
 *
 * Components are copied into other people's apps, so a lint suppression ships
 * with them. It has to name a rule those apps have (ESLint reports an unknown
 * rule in a disable comment as an error), and say why the rule is wrong there.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../src');
const PORTABLE = new Set(['react-hooks/exhaustive-deps', 'no-console']);

/** Problems with the suppressions in one file's text, as `line: problem`. */
export function problems(text: string): string[] {
  const lines = text.split('\n');
  return lines.flatMap((line, i) => {
    const match = /eslint-disable(?:-next-line|-line)?\s*([^\s*]*)(.*)/.exec(line);
    if (!match) return [];
    const out: string[] = [];
    if (!PORTABLE.has(match[1]!)) out.push(`${i + 1}: names ${match[1] || 'no rule'}`);
    // A reason sits after `--`, or in the comment line directly above.
    const above = (lines[i - 1] ?? '').trim();
    if (!/--\s*\S/.test(match[2]!) && !/^(\/\/|\*)\s*\S/.test(above))
      out.push(`${i + 1}: gives no reason`);
    return out;
  });
}

describe('suppression lock', () => {
  it('names a rule adopters have, and gives a reason, in every component', () => {
    const found = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file))
      .flatMap((file) =>
        problems(readFileSync(join(SRC, file), 'utf8')).map((p) => `${file}:${p}`),
      );
    expect(found).toEqual([]);
  });

  it('catches an unknown rule, a missing rule and a missing reason', () => {
    expect(problems('// eslint-disable-next-line other/rule -- why')).toEqual([
      '1: names other/rule',
    ]);
    expect(problems('x();\n// eslint-disable-next-line')).toEqual([
      '2: names no rule',
      '2: gives no reason',
    ]);
    expect(
      problems('// Once, on mount.\n// eslint-disable-next-line react-hooks/exhaustive-deps'),
    ).toEqual([]);
  });
});
