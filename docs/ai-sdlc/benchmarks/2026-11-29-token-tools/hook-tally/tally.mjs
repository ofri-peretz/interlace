#!/usr/bin/env node
// Every Claude Code hook run in the last N days of transcripts, per event and command:
// runs, blocks, timeouts, errors, p50/p95 duration. One record per uuid, so a record that a
// subagent transcript repeats is counted once.
//   node tally.mjs [days=14] [projectsDir=~/.claude/projects]
import { createReadStream, readdirSync, statSync } from "node:fs";
import { createInterface } from "node:readline";
import { homedir } from "node:os";
import { join } from "node:path";

const days = Number(process.argv[2] ?? 14);
const root = process.argv[3] ?? join(homedir(), ".claude/projects");
const since = Date.now() - days * 864e5;
const seen = new Set();
const rows = new Map();
const KIND = {
  hook_success: "ok",
  hook_blocking_error: "block",
  hook_cancelled: "cancel",
  hook_non_blocking_error: "error",
};

for (const f of readdirSync(root, { recursive: true })) {
  const p = join(root, String(f));
  if (!p.endsWith(".jsonl") || statSync(p).mtimeMs < since) continue;
  // Streamed: one transcript can exceed V8's 512 MB string limit.
  for await (const line of createInterface({
    input: createReadStream(p),
    crlfDelay: Infinity,
  })) {
    if (!line.includes('"hook_')) continue;
    let r;
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    const a = r.attachment ?? r;
    const kind = KIND[a.type];
    if (!kind || seen.has(r.uuid) || Date.parse(r.timestamp) < since) continue;
    seen.add(r.uuid);
    const cmd = a.command ?? a.blockingError?.command ?? "?";
    const key = `${a.hookName ?? a.hookEvent}\t${cmd.replace(/^.*\/(?=[^/]+$)/, "").slice(0, 60)}`;
    const row = rows.get(key) ?? {
      ok: 0,
      block: 0,
      cancel: 0,
      timeout: 0,
      error: 0,
      ms: [],
      why: new Map(),
    };
    row[kind]++;
    if (a.timedOut) row.timeout++;
    if (a.durationMs != null) row.ms.push(a.durationMs);
    if (kind === "error") {
      const w = String(a.stderr ?? "").slice(0, 70);
      row.why.set(w, (row.why.get(w) ?? 0) + 1);
    }
    rows.set(key, row);
  }
}

const q = (xs, p) =>
  xs.length
    ? xs.sort((x, y) => x - y)[
        Math.min(xs.length - 1, Math.floor(p * xs.length))
      ]
    : "";
const out = [...rows]
  .map(([k, r]) => {
    const [event, command] = k.split("\t");
    const runs = r.ok + r.block + r.cancel + r.error;
    const top = [...r.why].sort((x, y) => y[1] - x[1])[0];
    return {
      event,
      command,
      runs,
      block: r.block,
      cancel: r.cancel,
      timeout: r.timeout,
      error: r.error,
      p50ms: q(r.ms, 0.5),
      p95ms: q(r.ms, 0.95),
      topError: top?.[0] ?? "",
    };
  })
  .sort((x, y) => y.runs - x.runs);
console.log(
  JSON.stringify(
    {
      days,
      measured: new Date().toISOString().slice(0, 10),
      records: seen.size,
      rows: out,
    },
    null,
    1,
  ),
);
