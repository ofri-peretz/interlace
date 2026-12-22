// Starts a dev server, loads the page in headless Chrome and times what a developer waits for:
// command start to first render, then file save to the new text on screen (median of 20 edits).
// Usage: node dev-driver.mjs <path to open> <server command...>, with {port} where it goes; runs in the corpus checkout.
// Prints BENCH_S, BENCH_EDIT_S and BENCH_RSS_MB lines; exits 1 when a text never appears.
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';

const require = createRequire(new URL('../.tools/package.json', import.meta.url));
const { chromium } = require('playwright-core');
const [path, bin, ...args] = process.argv.slice(2);
const LIMIT_MS = 60_000;
const START_LIMIT_MS = 180_000;
const EDITS = 20;
const APP = 'bench-dev/app.js';
// Fail at once on the other codebases, instead of starting every server to find out.
if (!existsSync('src/Three.js')) throw new Error('the page imports three.js, which is not here');

const port = await new Promise((done) => {
  const probe = createServer().listen(0, () => {
    const { port } = probe.address();
    probe.close(() => done(port));
  });
});

// Memory of the server's own process group, so the browser is not counted.
const groupRssMB = (pgid) =>
  execFileSync('ps', ['-A', '-o', 'pgid=,rss='], { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.trim().split(/\s+/).map(Number))
    .filter(([g]) => g === pgid)
    .reduce((n, [, rss]) => n + rss / 1024, 0);

rmSync('bench-dev', { recursive: true, force: true });
cpSync(new URL('./dev', import.meta.url), 'bench-dev', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
let server;
let log = '';
try {
  const page = await browser.newPage();
  let sockets = 0;
  page.on('framenavigated', () => (sockets = 0));
  page.on('websocket', () => sockets++);
  const shows = (text, timeout = LIMIT_MS) =>
    page
      .waitForFunction((t) => document.body?.textContent.includes(t), text, {
        timeout,
        polling: 'raf',
      })
      .catch(() => {
        throw new Error(`the page never showed "${text.trim()}"`);
      });
  const start = performance.now();
  server = spawn(
    bin,
    args.map((a) => a.replace('{port}', String(port))),
    {
      detached: true, // its own process group, so its children can be measured and stopped
      env: { ...process.env, BENCH_PORT: String(port) },
    },
  );
  for (const s of [server.stdout, server.stderr]) s.on('data', (d) => (log += d));
  const url = `http://localhost:${port}${path}`;
  for (;;) {
    if (server.exitCode !== null) throw new Error(`the server exited with ${server.exitCode}`);
    if (performance.now() - start > START_LIMIT_MS) throw new Error('the server never answered');
    const ok = await page.goto(url, { timeout: START_LIMIT_MS }).then(
      (r) => r.ok(),
      () => false,
    );
    if (ok) break;
    await new Promise((r) => setTimeout(r, 20));
  }
  await shows('bench-0 ', START_LIMIT_MS);
  const first = (performance.now() - start) / 1000;

  const edits = [];
  let rss = groupRssMB(server.pid);
  for (let i = 1; i <= EDITS; i++) {
    // An edit saved before the page's reload socket is open is lost, and nobody saves that fast.
    for (let n = 0; !sockets && n < 500; n++) await new Promise((r) => setTimeout(r, 20));
    // Parcel tells the browser a file is unchanged when it was rebuilt within the same second.
    await new Promise((r) => setTimeout(r, 1100));
    const src = readFileSync(APP, 'utf8').replace(/bench-\d+ /, `bench-${i} `);
    const t = performance.now();
    writeFileSync(APP, src);
    await shows(`bench-${i} `);
    edits.push((performance.now() - t) / 1000);
    rss = Math.max(rss, groupRssMB(server.pid));
  }
  edits.sort((a, b) => a - b);
  const median = (edits[EDITS / 2 - 1] + edits[EDITS / 2]) / 2;
  console.log(`BENCH_S ${first.toFixed(3)}`);
  console.log(`BENCH_EDIT_S ${median.toFixed(3)}`);
  console.log(`BENCH_RSS_MB ${Math.round(rss)}`);
} catch (e) {
  console.error(`${e.message}\n${log.slice(-1500)}`);
  process.exitCode = 1;
} finally {
  try {
    process.kill(-server.pid, 'SIGKILL');
  } catch {
    /* it already exited */
  }
  await browser.close();
  rmSync('bench-dev', { recursive: true, force: true });
}
