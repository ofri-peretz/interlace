// The CSS in packages/ui/styles must work at the floor in .browserslistrc. Each pattern below maps
// to a caniuse feature id; a floor browser outside that feature's support list fails the check.
// Add a row when a new CSS feature enters the styles. `ALLOW` entries need a reason (progressive enhancement).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import browserslist from 'browserslist';

export const FEATURES = [
  [/:has\(/, 'css-has'],
  [/@container\b/, 'css-container-queries'],
  [/anchor-name\s*:|position-anchor\s*:/, 'css-anchor-positioning'],
  [/text-wrap\s*:\s*balance/, 'css-text-wrap-balance'],
  [/\b\d*\.?\d+d?[sl]?vh\b|\b\d*\.?\d+dv[wh]\b/, 'viewport-unit-variants'],
  [/grid-template-(rows|columns)\s*:\s*subgrid/, 'css-subgrid'],
];
// file-regex -> reason.
export const ALLOW = [
  [
    /preflight\.css$/,
    'text-wrap: balance only improves line breaks; an older browser ignores it and wraps normally',
  ],
];

const floor = browserslist(); // reads .browserslistrc
export function unsupported(feature) {
  const ok = new Set(browserslist(`supports ${feature}`));
  return floor.filter((b) => !ok.has(b));
}

export function scan(file, css) {
  const out = [];
  for (const [re, feature] of FEATURES) {
    if (!re.test(css) || ALLOW.some(([f]) => f.test(file))) continue;
    let bad;
    bad = unsupported(feature); // throws on an id this caniuse-lite lacks: fix the row
    if (bad.length)
      out.push(
        `${file}: uses ${feature}, unsupported at the floor by ${bad.slice(0, 4).join(', ')}`,
      );
  }
  return out;
}

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.css') ? [p] : [];
  });

if (import.meta.url === `file://${process.argv[1]}`) {
  const hits = walk('packages/ui/styles').flatMap((f) => scan(f, readFileSync(f, 'utf8')));
  if (hits.length) {
    console.error(hits.join('\n'));
    process.exit(1);
  }
  console.log(`css support: ${floor.length} floor browsers, ok`);
}
