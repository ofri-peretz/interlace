#!/usr/bin/env node
/**
 * Visual-evidence gate (docs/ai-sdlc/FAST-CI.md, "it looks right"; ENGAGEMENT_PHILOSOPHY.md).
 *
 * A pull request that changes what a reader sees — a .tsx, .jsx or .css file under
 * apps/<app>/src, packages/ui/src or packages/ui/styles, not a test, spec or story — carries a
 * `## Visual evidence` table in its body with one row at 390 px and one at desktop width
 * (1280, 1440 or "desktop"). Each row links an image or video over https, and the link must
 * answer 200 with an image or video content type: a placeholder or a dead link fails.
 *
 * Drafts pass with a reminder. The `no-visual-evidence` label skips the check; only the owner
 * adds it. No install: Node 22 and the GitHub API, so it fits the presubmit budget.
 *
 * In CI it reads the pull request from GITHUB_EVENT_PATH and the changed files from the API.
 * Locally: node scripts/check-visual-evidence.mjs --body <file> --files <file-with-paths>
 * Before a push: --remind names the shots the PR body will need, from the diff against
 * origin/main. It never fails.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const VISUAL = /^(?:apps\/[^/]+\/src|packages\/ui\/(?:src|styles))\/.*\.(?:tsx|jsx|css)$/;
const NOT_VISUAL = /(?:\.(?:test|spec|stories)\.[jt]sx?$|\/__tests__\/)/;
export const VIEWPORTS = [
  { name: '390 px', cell: /\b390\b/ },
  { name: 'desktop', cell: /\b(?:1280|1440)\b|desktop/i },
];
const MEDIA_LINK =
  /(?:src=["']|\]\(|<)(https:\/\/[^\s"')>]+)|(https:\/\/\S+?\.(?:png|jpe?g|gif|webp|mp4|mov|webm))\b|(https:\/\/github\.com\/user-attachments\/assets\/[\w-]+)/i;

export const isVisual = (file) => VISUAL.test(file) && !NOT_VISUAL.test(file);
// A still shot cannot show motion: an effects/ or animation change links a GIF or video somewhere.
const MOTION = /\/effects\/|motion|animat/i;
const MOVING = /\.(?:gif|webp|mp4|mov|webm)\b|user-attachments\/assets/i;

/** Rows of the `## Visual evidence` section, as arrays of cells. */
export function evidenceRows(body) {
  // Strip comments until none is left; an unclosed one hides the rest, as in HTML.
  let text = body || '';
  for (let i; (i = text.indexOf('<!--')) !== -1;) {
    const end = text.indexOf('-->', i + 4);
    text = text.slice(0, i) + (end === -1 ? '' : text.slice(end + 3));
  }
  const m = text.match(/^##\s+Visual evidence\s*$([\s\S]*?)(?=^#{1,2}\s|(?![\s\S]))/im);
  if (!m) return [];
  return m[1]
    .split('\n')
    .filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l))
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}

const mediaUrl = (c) => {
  const m = c?.match(MEDIA_LINK);
  return m ? m[1] || m[2] || m[3] : null;
};

const names = (cell, c) => cell.test(c) && !MEDIA_LINK.test(c);

/** A row that names the viewport, and a media link in that row. */
function rowLink(rows, cell) {
  for (const cells of rows) {
    if (!cells.some((c) => names(cell, c))) continue;
    const url = cells.map(mediaUrl).find(Boolean);
    if (url) return url;
  }
  return null;
}

/** A cell that names the viewport, and a media link below it in the same column. */
function columnLink(rows, cell) {
  for (const [i, cells] of rows.entries()) {
    const col = cells.findIndex((c) => names(cell, c));
    if (col === -1) continue;
    const url = rows
      .slice(i + 1)
      .map((r) => mediaUrl(r[col]))
      .find(Boolean);
    if (url) return url;
  }
  return null;
}

/**
 * For each viewport: the first media URL in a row that names it (`| 390 | ![](…) |`), else in
 * the column under a header cell that names it (`| 390 px | 1440 px |` over a row of images).
 * Both layouts are common; #528 linked both shots in columns and the check called it missing.
 */
export function evidenceLinks(body) {
  const rows = evidenceRows(body);
  return VIEWPORTS.map(({ name, cell }) => ({
    name,
    url: rowLink(rows, cell) ?? columnLink(rows, cell),
  }));
}

/** Does the URL answer 200 with an image or video? Redirects are followed. */
export async function isMedia(url, fetchImpl = fetch) {
  try {
    let res = await fetchImpl(url, { method: 'HEAD', redirect: 'follow' });
    if (res.status === 405 || res.status === 403)
      res = await fetchImpl(url, { method: 'GET', redirect: 'follow' });
    const type = res.headers.get('content-type') || '';
    return res.ok && /^(image|video)\//.test(type)
      ? null
      : `answers ${res.status} ${type || '(no content type)'}`;
  } catch (e) {
    return `could not be fetched (${e.message})`;
  }
}

/** The verdict: a list of problems (empty passes) and notes. */
export async function judge({ body, files, draft, labels }, fetchImpl = fetch) {
  const visual = files.filter(isVisual);
  if (!visual.length) return { problems: [], notes: ['no visual change'] };
  if (labels.includes('no-visual-evidence'))
    return { problems: [], notes: ['skipped by the no-visual-evidence label'] };
  const problems = [];
  const links = evidenceLinks(body);
  const motion = visual.find((f) => MOTION.test(f));
  if (motion && !links.some(({ url }) => url && MOVING.test(url)))
    problems.push(`${motion} changes motion: link a GIF or video in at least one row`);
  for (const { name, url } of links) {
    if (!url) problems.push(`no ${name} row with an https image or video link`);
    else {
      const bad = await isMedia(url, fetchImpl);
      if (bad) problems.push(`the ${name} link ${url} ${bad}`);
    }
  }
  const notes = [`visual change in ${visual.length} file(s), e.g. ${visual[0]}`];
  if (draft && problems.length)
    return {
      problems: [],
      notes: [...notes, 'draft: add the evidence before ready', ...problems],
    };
  return { problems, notes };
}

/** What the PR body will need for these changed files, or null when nothing visual changed. */
export function reminder(files) {
  const visual = files.filter(isVisual);
  if (!visual.length) return null;
  const shots = visual.some((f) => MOTION.test(f))
    ? 'screenshots, at least one of them a GIF or video (motion changed)'
    : 'screenshots';
  return (
    `visual-evidence: ${visual.length} visual file(s) changed, e.g. ${visual[0]}. The PR body needs a\n` +
    `"## Visual evidence" table with a 390 px and a desktop row, each linking ${shots}.\n` +
    `Add it when you open the PR: CI fails without it.`
  );
}

function remind() {
  // --no-renames: a file moved out of a visual path counts, as CI counts `previous_filename`.
  const diff = spawnSync('git', ['diff', '--name-only', '--no-renames', 'origin/main...HEAD'], {
    encoding: 'utf8',
  });
  // A failed git (no origin/main, not a checkout) has nothing to remind about.
  const text = diff.status === 0 && reminder(diff.stdout.split('\n').filter(Boolean));
  if (text) console.log(text);
}

async function fromGitHub() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!Number.isInteger(pr?.number) || !/^[\w.-]+\/[\w.-]+$/.test(repo || ''))
    throw new Error('not a pull_request event in a GitHub repository');
  const files = [];
  for (let page = 1; ; page++) {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/pulls/${pr.number}/files?per_page=100&page=${page}`,
      { headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } },
    );
    if (!res.ok) throw new Error(`GitHub files API answered ${res.status}`);
    const batch = await res.json();
    for (const f of batch)
      files.push(f.filename, ...(f.previous_filename ? [f.previous_filename] : []));
    if (batch.length < 100) break;
  }
  return {
    body: pr.body,
    files,
    draft: pr.draft,
    labels: pr.labels.map((l) => l.name),
  };
}

function fromArgs() {
  const arg = (k) => process.argv[process.argv.indexOf(k) + 1];
  return {
    body: readFileSync(arg('--body'), 'utf8'),
    files: readFileSync(arg('--files'), 'utf8').split('\n').filter(Boolean),
    draft: process.argv.includes('--draft'),
    labels: [],
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--remind')) {
    remind();
    process.exit(0);
  }
  const input = process.argv.includes('--body') ? fromArgs() : await fromGitHub();
  const { problems, notes } = await judge(input);
  for (const n of notes) console.log(`visual-evidence: ${n}`);
  if (problems.length) {
    console.error(
      `visual-evidence: this PR changes what a reader sees. Add a "## Visual evidence" table to the\n` +
        `PR body with a 390 px and a desktop row (or column), each linking a screenshot, or a GIF for motion (template:\n` +
        `.github/PULL_REQUEST_TEMPLATE.md; capture: npx playwright screenshot --viewport-size=390,844\n` +
        `<url> 390.png). Editing the body re-runs this check.\n` +
        problems.map((p) => `  - ${p}`).join('\n'),
    );
    process.exit(1);
  }
  console.log('visual-evidence: ok');
}
