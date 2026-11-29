// Sizes of tool results per tool across recent transcripts (last 14 days).
import { readdirSync, statSync, createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { join } from "node:path";
const root = process.env.HOME + "/.claude/projects";
const since = Date.now() - 14 * 864e5;
const files = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith(".jsonl") && statSync(p).mtimeMs > since) files.push(p);
  }
};
walk(root);
const sizes = {}; // tool -> [chars]
for (const f of files) {
  const names = new Map();
  for await (const line of createInterface({
    input: createReadStream(f),
    crlfDelay: Infinity,
  })) {
    if (!line) continue;
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      continue;
    }
    const c = j?.message?.content;
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b.type === "tool_use") names.set(b.id, b.name);
      if (b.type === "tool_result") {
        const t = names.get(b.tool_use_id) ?? "?";
        const text =
          typeof b.content === "string"
            ? b.content
            : (b.content ?? []).map((x) => x.text ?? "").join("");
        (sizes[t] ??= []).push(text.length);
      }
    }
  }
}
const rows = Object.entries(sizes)
  .map(([t, a]) => {
    a.sort((x, y) => x - y);
    const sum = a.reduce((s, x) => s + x, 0);
    const q = (p) => a[Math.floor(p * (a.length - 1))];
    const over = (n) => a.filter((x) => x > n);
    const excess = (n) => over(n).reduce((s, x) => s + x - n, 0);
    return {
      t,
      n: a.length,
      totalK: Math.round(sum / 1e3),
      p50: q(0.5),
      p95: q(0.95),
      p99: q(0.99),
      max: a.at(-1),
      gt10k: over(1e4).length,
      cut10kK: Math.round(excess(1e4) / 1e3),
      gt15k: over(15e3).length,
      cut15kK: Math.round(excess(15e3) / 1e3),
      gt30k: over(3e4).length,
    };
  })
  .sort((a, b) => b.totalK - a.totalK)
  .slice(0, 12);
console.log(files.length, "transcripts");
console.table(rows);
