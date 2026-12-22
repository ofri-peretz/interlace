#!/usr/bin/env node
// Static site for typescript.benchmarks.ofriperetz.dev, built from the committed benchmark JSON.
// One page per category, type check as the landing page. No dependencies.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  categories,
  corpora,
  loadResults,
  loadParity,
  validate,
} from '../../../benchmarks/typescript/run.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const errs = validate();
if (errs.length) {
  console.error(errs.join('\n'));
  process.exit(1);
}

const kb = (n) => (n / 1000).toFixed(1);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
const cats = categories().sort((a, b) =>
  a.category === 'typecheck' ? -1 : b.category === 'typecheck' ? 1 : 0,
);
const page = (c) => (c.category === 'typecheck' ? 'index.html' : `${c.category}.html`);
const s = (x) => (x == null ? '—' : `${x.median.toFixed(x.median < 1 ? 3 : 2)}s`);
const results = loadResults(),
  parity = loadParity(),
  corp = corpora();

// A stack's row is its six steps and their total, so it gets a table of its own.
function stacksTable(c, r) {
  const names = ['Install', 'Type check', 'Lint', 'Format', 'Test', 'Build'];
  const rows = [...r.rows].sort((a, b) => a.cold.median - b.cold.median);
  const stack = (row) => c.contenders.find((x) => x.id === row.contender);
  const body = (run) =>
    rows
      .map((row) => {
        const cells = Object.entries(row.steps).map(
          ([step, z]) =>
            `<td>${s({ median: z[run] })}${stack(row).borrowed?.[step] ? `<a href="#n-${row.contender}">*</a>` : ''}</td>`,
        );
        return `<tr><th scope="row">${esc(stack(row).name)}</th>${cells.join('')}<td><strong>${s(row[run])}</strong></td><td>${row.rssMB} MB</td></tr>`;
      })
      .join('');
  const one = (run, title) =>
    `<h4>${title}</h4><table><thead><tr><th>Stack</th>${names.map((n) => `<th>${n}</th>`).join('')}<th>Total</th><th>Peak memory</th></tr></thead><tbody>${body(run)}</tbody></table>`;
  const notes = rows
    .filter((row) => row.star)
    .map((row) => `<li id="n-${row.contender}">${esc(stack(row).name)}: ${esc(row.footnote)}</li>`);
  const out = parity
    .filter((p) => p.category === c.category && p.corpus === r.corpus && !p.pass)
    .map((p) => `${stack(p).name} (${p.failed ?? p.unproven?.join(', ')} did not pass)`);
  return `<section><h3>${esc(corp.find((q) => q.id === r.corpus)?.name ?? r.corpus)} <small>${r.loc?.lines?.toLocaleString('en')} lines in ${r.loc?.files?.toLocaleString('en')} files · <code>${esc(r.sha?.slice(0, 10))}</code></small></h3>
<p><small>${esc(r.env === 'ci' ? 'CI' : 'Local')} · ${esc(r.machine?.cpu)} · ${r.machine?.cores} cores · ${esc(r.date)} · median of ${rows[0]?.cold.n} interleaved rounds</small></p>
${one('cold', 'Cold')}${one('warm', 'Warm')}
${notes.length ? `<ol class="notes">${notes.join('')}</ol>` : ''}${out.length ? `<p class="notes">Not ranked here: ${esc(out.join('; '))}.</p>` : ''}</section>`;
}

function table(c, r, set) {
  if (c.category === 'pipeline') return stacksTable(c, r);
  const notes = [];
  const mine = r.rows.filter((z) => z.set === set);
  const rows = [...mine]
    .sort((a, b) => a.cold.median - b.cold.median)
    .map((row) => {
      const x = c.contenders.find((y) => y.id === row.contender);
      const inc = results
        .find(
          (q) =>
            q.category === c.category &&
            q.corpus === r.corpus &&
            q.rows.some((z) => z.contender === c.incumbent),
        )
        ?.rows.find((z) => z.contender === c.incumbent && z.set === set);
      const ratio =
        inc && row.contender !== c.incumbent
          ? ` <small>(${(inc.cold.median / row.cold.median).toFixed(1)}×)</small>`
          : '';
      let mark = '';
      if (row.star) {
        notes.push(
          `<li id="n-${r.corpus}-${set ?? 'all'}-${row.contender}">${esc(x.name)}: ${esc(row.footnote)}</li>`,
        );
        mark = `<a href="#n-${r.corpus}-${set ?? 'all'}-${row.contender}">*</a>`;
      }
      const p = parity.find(
        (q) =>
          q.category === c.category &&
          q.corpus === r.corpus &&
          q.contender === row.contender &&
          q.set === set,
      );
      const extra =
        p?.identicalShare != null
          ? `${(p.identicalShare * 100).toFixed(1)}% same as Prettier`
          : p?.rawBytes
            ? `${kb(p.rawBytes)} KB, ${kb(p.gzipBytes)} KB gzip`
            : p?.linePct != null
              ? `${p.linePct}% of lines${row.off ? `, ${(row.cold.median / row.off.median).toFixed(1)}× the time without coverage` : ''}`
              : p?.plantCaught && row.off
                ? `${s(row.off)} with one test`
                : p?.tests
                  ? `${p.tests.toLocaleString('en')} tests`
                  : '';
      return `<tr><th scope="row">${esc(x.name)}${mark}</th><td>${esc(row.version)}</td><td>${s(row.cold)}${ratio}</td><td>${x.incremental === 'yes' ? s(row.warm) : 'no'}</td><td>${x.incremental === 'yes' ? s(row.oneFile) : 'no'}</td><td>${row.rssMB ?? '—'} MB</td><td>${extra}</td></tr>`;
    });
  // A tool without a row is named with the reason, so none goes missing unnoticed.
  const missing = (pass) =>
    parity
      .filter(
        (q) =>
          q.category === c.category &&
          q.corpus === r.corpus &&
          !!q.pass === pass &&
          q.set === set &&
          !mine.some((z) => z.contender === q.contender),
      )
      .map((q) => {
        const name = c.contenders.find((y) => y.id === q.contender)?.name;
        return name && q.linePct != null ? `${name}, ${q.linePct}% of lines` : name;
      })
      .filter(Boolean)
      .map(esc)
      .join(', ');
  const unranked = [
    missing(false) && `${missing(false)} (did not pass the same-result check)`,
    missing(true) && `${missing(true)} (passed the check, but no timed run succeeded)`,
  ].filter(Boolean);
  const k = corp.find((q) => q.id === r.corpus);
  const title = c.parity.sets?.[set]?.title;
  return `<section><h3>${esc(c.subject ?? k?.name ?? r.corpus)}${title ? `: ${esc(title)}` : ''} <small>${c.subject ? 'our own tests' : `${esc(r.shape ?? k?.shape)} · ${r.loc?.lines?.toLocaleString('en')} lines in ${r.loc?.files?.toLocaleString('en')} files · <code>${esc(r.sha?.slice(0, 10))}</code>`}</small></h3>
<p><small>${esc(r.env === 'ci' ? 'CI' : 'Local')} · ${esc(r.machine?.cpu)} · ${r.machine?.cores} cores · ${esc(r.date)} · median of ${mine[0]?.cold.n} interleaved rounds</small></p>
<table><thead><tr><th>Tool</th><th>Version</th><th>Cold</th><th>Warm</th><th>One file edited</th><th>Peak memory</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>
${notes.length ? `<ol class="notes">${notes.join('')}</ol>` : ''}${unranked.length ? `<p class="notes">Not ranked here: ${unranked.join('; ')}.</p>` : ''}</section>`;
}

function render(c) {
  const mine = results
    .filter((r) => r.category === c.category)
    .sort((a, b) => (a.env === b.env ? 0 : a.env === 'ci' ? -1 : 1));
  const nav = cats
    .map((x) => `<a href="${page(x)}"${x === c ? ' aria-current="page"' : ''}>${esc(x.title)}</a>`)
    .join('');
  const cards = c.contenders
    .map(
      (x) =>
        `<article><h3>${esc(x.name)}${x.package ? ` <small>${esc(x.package)}@${esc(x.version)}</small>` : ''}</h3><p>${esc(x.description)}</p><p><strong>What sets it apart:</strong> ${esc(x.unique)}</p><p>Incremental: <strong>${x.incremental}</strong>${x.status ? ` · <em>${esc(x.status)}</em>` : ''}</p>${x.gaps.length ? `<ul>${x.gaps.map((g) => `<li>${esc(g.replace(/^(build|project|repo|syntax|typed): /, (_, m) => `${m} mode: `))}</li>`).join('')}</ul>` : ''}</article>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.title)} · TypeScript toolchain benchmarks</title><style>
body{font:16px/1.5 system-ui,sans-serif;max-width:1100px;margin:0 auto;padding:1rem;color:#111;background:#fff}
nav{display:flex;flex-wrap:wrap;gap:.25rem 1rem;margin-bottom:1rem}nav a[aria-current]{font-weight:700}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:.35rem .5rem;border-bottom:1px solid #ddd}
.wrap{overflow-x:auto}article{border:1px solid #ddd;border-radius:6px;padding:.75rem 1rem;margin:.75rem 0}.notes{font-size:.9rem}
@media (prefers-color-scheme:dark){body{background:#111;color:#eee}th,td,article{border-color:#333}a{color:#8cf}}
</style></head><body><header><p><strong>TypeScript toolchain benchmarks</strong></p><nav>${nav}</nav></header><main>
<h1>${esc(c.title)}</h1><p>${esc(c.measures)}</p><p><strong>Same result as ${esc(c.contenders.find((x) => x.id === c.incumbent).name)}:</strong> ${esc(c.parity.note)} A tool is only listed for a codebase where that check passed.</p>
<h2>Results</h2>${
    mine.length
      ? mine
          .flatMap((r) =>
            Object.keys(c.parity.sets ?? { all: 0 })
              .map((k) => (c.parity.sets ? k : undefined))
              .filter((set) => r.rows.some((z) => z.set === set))
              .map((set) => `<div class="wrap">${table(c, r, set)}</div>`),
          )
          .join('')
      : '<p>No results yet: the first CI run publishes them.</p>'
  }
<h2>The tools</h2>${cards}</main>
<footer><p><small>Every number comes from <code>benchmarks/typescript/run.mjs</code> in <a href="https://github.com/ofri-peretz/interlace">ofri-peretz/interlace</a>; <a data-cta="primary" href="https://github.com/ofri-peretz/interlace/tree/main/benchmarks/typescript">rerun it to check one</a>.</small></p></footer></body></html>`;
}

mkdirSync(OUT, { recursive: true });
for (const c of cats) writeFileSync(join(OUT, page(c)), render(c));
console.log(`built ${cats.length} pages into ${OUT}`);
