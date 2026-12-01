#!/usr/bin/env node
// Visits every story in a built Storybook and waits for `body[data-play-done]` the way ui-nightly
// does (Playwright's default: the element must be *visible*). Exits 1 if any story times out.
// Usage: node scripts/play-done-probe.mjs <storybook-static-dir> [timeoutMs] [concurrency]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png' };
const dir = resolve(process.argv[2] ?? 'storybook-static');
const timeout = Number(process.argv[3] ?? 10000);
const concurrency = Number(process.argv[4] ?? 4);

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = join(dir, path.endsWith('/') ? `${path}index.html` : path);
  if (!file.startsWith(dir)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});

let browser;
let failed = [];
try {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  const index = JSON.parse(await readFile(join(dir, 'index.json'), 'utf8'));
  const ids = Object.values(index.entries).filter((e) => e.type === 'story').map((e) => e.id);
  // PLAYWRIGHT_CHROMIUM_PATH: use an already-installed browser when the pinned build is missing.
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
  const queue = [...ids];
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      for (let id; (id = queue.shift()); ) {
        try {
          await page.goto(`${base}/iframe.html?id=${id}&viewMode=story`, { waitUntil: 'load' });
          await page.waitForSelector('body[data-play-done]', { timeout });
        } catch {
          failed.push(id);
        }
      }
      await ctx.close();
    }),
  );
  console.log(`${ids.length} stories, ${failed.length} never became visible with data-play-done`);
  for (const id of failed.sort()) console.log(`  FAIL ${id}`);
} finally {
  await browser?.close().catch(() => {});
  await new Promise((ok) => server.close(ok));
}
process.exit(failed.length ? 1 : 0);
