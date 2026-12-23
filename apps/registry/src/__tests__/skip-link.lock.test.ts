import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * WCAG 2.4.1: the layout renders one skip link for every route, so every route
 * needs the target it points at. The home page shipped 300+ links with neither.
 */
const APP = join(__dirname, '../app');
const read = (file: string) => readFileSync(join(APP, file), 'utf8');
const routes = readdirSync(APP, { recursive: true, encoding: 'utf8' }).filter((file) =>
  /(^|\/)(page|error|global-error|not-found)\.tsx$/.test(file),
);

describe('skip link', () => {
  it('is rendered by the root layout', () => {
    expect(read('layout.tsx')).toContain('<SkipLink');
  });

  it('finds the routes', () => {
    expect(routes.length).toBeGreaterThan(5);
  });

  it.each(routes)('%s has one focusable main target', (file) => {
    const mains = read(file).match(/<main\b[^>]*>/g) ?? [];
    expect(mains).toHaveLength(1);
    expect(mains[0]).toContain('id="main"');
    expect(mains[0]).toContain('tabIndex={-1}');
  });
});
