import { readdirSync, readFileSync } from "node:fs";
const dir = process.argv[2];
const rows = [];
for (const f of readdirSync(dir).sort()) {
  const m = /^out-([AC])-(\d+)-(\d+)\.jsonl$/.exec(f);
  if (!m) continue;
  const r = {
    arm: m[1],
    task: +m[2],
    rep: +m[3],
    tools: 0,
    c7: 0,
    web: 0,
    cost: 0,
    sec: 0,
    answer: "",
    err: null,
  };
  for (const l of readFileSync(`${dir}/${f}`, "utf8")
    .split("\n")
    .filter(Boolean)) {
    const j = JSON.parse(l);
    if (j.type === "assistant")
      for (const b of j.message.content)
        if (b.type === "tool_use") {
          r.tools++;
          if (b.name.startsWith("mcp__context7")) r.c7++;
          else r.web++;
        }
    if (j.type === "result") {
      r.cost = j.total_cost_usd ?? 0;
      r.sec = (j.duration_ms ?? 0) / 1000;
      r.answer = j.result ?? "";
      r.err = j.is_error ? j.subtype : null;
    }
  }
  rows.push(r);
}
console.log(JSON.stringify(rows, null, 1));
