import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * The shadcn Directory lists us as `@interlace`, and its health monitor scores
 * `registry.json`'s `name` against that entry after lowercasing and dropping
 * the leading `@` (shadcn-ui/ui apps/v4/lib/registry-directory.ts
 * normalizeRegistryName). A mismatch costs hygiene points and so ranking.
 */
const normalize = (v: string) => v.toLowerCase().replaceAll(' ', '').replace(/^@/, '');

describe('registry name matches the @interlace namespace', () => {
  it.each(['registry.json', 'index.json'])('public/r/%s', (file) => {
    const json = JSON.parse(readFileSync(path.join(__dirname, '../../public/r', file), 'utf8'));
    expect(normalize(json.name)).toBe(normalize('@interlace'));
  });
});
