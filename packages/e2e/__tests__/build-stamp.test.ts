import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { STAMP_FILE, buildProblem, writeBuildStamp } from '../src/build-stamp.js';
import { buildStamp } from '../src/global-setup.js';

const BIN = new URL('../bin/e2e-require-build.mjs', import.meta.url).pathname;
const ENV = { NEXT_PUBLIC_ACCOUNTS: 'on', NEXT_PUBLIC_HOST: 'http://127.0.0.1:1' };
const dirs: string[] = [];
const fresh = () => {
  const d = mkdtempSync(join(tmpdir(), 'build-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true });
});

describe('the stamp', () => {
  it('is written where the build is, and read back as right', () => {
    const dir = join(fresh(), 'nested', '.next');
    writeBuildStamp(dir, ENV);
    expect(JSON.parse(readFileSync(join(dir, STAMP_FILE), 'utf8'))).toEqual(ENV);
    expect(buildProblem(dir, ENV)).toBeNull();
  });
  it('refuses a build with no stamp, naming the command to run', () => {
    const dir = fresh();
    expect(buildProblem(dir, ENV, 'npm run e2e:build')).toMatch(/no build stamp[\s\S]*\nRun: npm run e2e:build$/);
    expect(buildProblem(dir, ENV)).not.toContain('Run:');
  });
  it('refuses a build made with another value, naming the key', () => {
    const dir = fresh();
    writeFileSync(join(dir, STAMP_FILE), JSON.stringify({ ...ENV, NEXT_PUBLIC_HOST: '' }));
    expect(buildProblem(dir, ENV)).toContain('other values for NEXT_PUBLIC_HOST');
  });
});

const bin = (...args: string[]) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });

describe('e2e-require-build', () => {
  it('exits 1 with the reason and the fix, 0 when the stamp is right', () => {
    const dir = fresh();
    const none = bin(dir, '--expect', JSON.stringify(ENV), '--run', 'npm run e2e:build');
    expect(none.status).toBe(1);
    expect(none.stderr).toContain('no build stamp');
    expect(none.stderr).toContain('Run: npm run e2e:build');
    writeBuildStamp(dir, ENV);
    expect(bin(dir, '--expect', JSON.stringify(ENV)).status).toBe(0);
  });
  it('reads the expected values from a JSON file', () => {
    const dir = fresh();
    const file = join(dir, 'expected.json');
    writeFileSync(file, JSON.stringify(ENV));
    writeBuildStamp(dir, ENV);
    expect(bin(dir, '--expect', file).status).toBe(0);
  });
  it('says how to be used when it is given nothing', () => {
    const r = bin();
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage: e2e-require-build');
  });
});

describe('buildStamp, as a globalSetup', () => {
  it('passes a right build and throws the reason and the fix for a wrong one', () => {
    const dir = fresh();
    const setup = buildStamp({ dir, expect: ENV, buildCommand: 'npm run e2e:build' });
    expect(() => setup()).toThrow(/no build stamp[\s\S]*Run: npm run e2e:build/);
    writeBuildStamp(dir, ENV);
    expect(() => setup()).not.toThrow();
    expect(() => buildStamp({ dir, expect: { ...ENV, EXTRA: '1' } })()).toThrow(/other values for EXTRA/);
  });
});
