// node --test scripts/verification-scorecard-ci.test.mjs
//
// Lock: the weekly scorecard scores pass^3 per CI check, and a band holds it.
//
// `replz scorecard --ci` (replz 1.3.0, burgee#1936) reads the window's workflow runs through gh
// and scores, per workflow, the chance three runs in a row pass on code that passes. A check that
// needed re-runs to go green is a flaky instrument; `minPassK` in the band file fails the weekly
// run when pass^3 over all checks drops below it. Held: the score step passes `--ci` and the band
// file to `--ratchet`, gh can read the runs (GH_TOKEN and `actions: read`), and the band file
// carries a `minPassK` between 0 and 1. burgee, eslint, serverless and blog run the same job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WORKFLOW = fileURLToPath(new URL('../.github/workflows/verification-scorecard.yml', import.meta.url));
const BANDS = fileURLToPath(new URL('../.sdlc/bands/verification-scorecard.json', import.meta.url));
// The workflow without its comments, so prose about --ci is not read as the flag.
const code = () => readFileSync(WORKFLOW, 'utf8').replace(/^\s*#.*$/gmu, '');

test('the score step passes --ci and the band file', () => {
  assert.match(code(), /replz@1 scorecard\b[^\n]* --ci\b/u, 'fix: add --ci to the replz scorecard call');
  assert.match(code(), /replz@1 scorecard\b[^\n]* --ratchet \.sdlc\/bands\/verification-scorecard\.json/u);
});

test('gh can read the workflow runs', () => {
  assert.ok(code().includes('GH_TOKEN: ${{ github.token }}'), 'fix: pass GH_TOKEN to the score step');
  assert.match(code(), /^\s+actions: read$/mu, 'fix: give the score job `actions: read`');
});

test('a minPassK band holds pass^3', () => {
  const bands = JSON.parse(readFileSync(BANDS, 'utf8'));
  assert.equal(typeof bands.minPassK, 'number', 'fix: add minPassK to the band file');
  assert.ok(bands.minPassK > 0 && bands.minPassK <= 1, `minPassK ${bands.minPassK} is not in (0, 1]`);
});
