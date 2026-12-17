#!/usr/bin/env node
// AI-SDLC baseline audit: reads each repo's default branch through `gh` (never a local
// working tree) and reports which baseline checks it meets. See docs/ai-sdlc/AI-SDLC.md.
//
//   node scripts/ai-sdlc/audit.mjs            # markdown matrix
//   node scripts/ai-sdlc/audit.mjs --json     # machine-readable
//   node scripts/ai-sdlc/audit.mjs --check    # exit 1 if a repo runs Claude review before its context is ready,
//                                             # or passes fewer checks than its ratchet in .sdlc/bands/ai-sdlc-audit.json
//   node scripts/ai-sdlc/audit.mjs --record   # raise each repo's ratchet to today's count (never lowers it)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

export const OWNER = "ofri-peretz";
// ponytail: hand-kept list; the forks under the account are upstream contributions, not ours.
export const REPOS = [
  "eslint",
  "interlace",
  "burgee",
  "serverless",
  "blog",
  "subagent-gateway",
  "workshops",
  "agents",
  "impact-ingest",
  "lanaihq/lanai",
];
// A bare name is under OWNER; an `owner/name` entry is audited where it lives.
export const slug = (r) => (r.includes("/") ? r : `${OWNER}/${r}`);
// Anthropic: "keep CLAUDE.md under 200 lines" (code.claude.com/docs/en/best-practices).
export const CONTEXT_BUDGET_LINES = 200;
const OUR_PLUGINS =
  /eslint-plugin-(secure-coding|browser-security|node-security|jwt|express-security|lambda-security|mongodb-security|nestjs-security|vercel-ai-security|pg|maintainability|reliability|modernization|conventions|modularity|operability|react-a11y|react-features|import-next)\b|packages\/eslint-plugin-/;

const gh = (args) => {
  try {
    return execFileSync("gh", args, {
      encoding: "utf8",
      maxBuffer: 256 * 2 ** 20,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
};
const file = (repo, path) => {
  const out = gh([
    "api",
    `repos/${slug(repo)}/contents/${path}`,
    "-H",
    "Accept: application/vnd.github.raw",
  ]);
  return out ?? null;
};

// Lines Claude Code loads at session start: CLAUDE.md plus every `@path` it imports (one level).
export function loadedLines(claudeMd, read) {
  if (claudeMd == null) return 0;
  let n = claudeMd.split("\n").length;
  for (const [, p] of claudeMd.matchAll(/^@(\S+)\s*$/gm))
    n += (read(p) ?? "").split("\n").length;
  return n;
}

// Pure: turns what was fetched into check results. Exported for the test.
// Our plugins a package.json pins below their latest major on npm: dogfooding a stale major
// means our own repos stop exercising what we ship.
export function lagging(pkg, latestMajor) {
  let deps;
  try {
    const j = JSON.parse(pkg ?? "{}");
    deps = { ...j.dependencies, ...j.devDependencies };
  } catch {
    return [];
  } // ponytail: an unparseable package.json pins nothing we can compare
  return Object.entries(deps)
    .filter(
      ([n, v]) => OUR_PLUGINS.test(n) && latestMajor[n] != null && /\d/.test(v),
    )
    .filter(([n, v]) => Number(v.match(/\d+/)[0]) < latestMajor[n])
    .map(
      ([n, v]) => `${n.replace("eslint-plugin-", "")}@${v}→${latestMajor[n]}`,
    );
}

// Claude Code loads either location; plugin repos must use .claude/ (`claude plugin validate
// --strict` rejects a CLAUDE.md at a plugin root).
export const claudeMdPath = (paths) =>
  ["CLAUDE.md", ".claude/CLAUDE.md"].find((p) => paths.has(p)) ?? null;

export const EMPHASIS = /\b(IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS)\b/;
export const PR_CHECKLIST_MARKER = "hookset:pr-checklist v1";

// claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills: a skill's description is
// its trigger, so it says when to reach for it. Skills the model cannot invoke are exempt.
export const TRIGGER =
  /\b(use (it |this )?(when|whenever|to|before|after|for|on|first|instead)|when (the user|you|asked|a |an ))/i;
const front = (md, key) =>
  (md.match(
    new RegExp(`^---\\n[\\s\\S]*?^${key}:\\s*(.+)$[\\s\\S]*?^---`, "m"),
  ) ?? [])[1] ?? "";
/** Paths of model-invocable SKILL.md files whose description does not say when to use them. */
export const untriggered = (skills) =>
  skills
    .filter(
      ({ text }) =>
        front(text, "disable-model-invocation").trim() !== "true" &&
        !TRIGGER.test(front(text, "description")),
    )
    .map(({ path }) => path);

export function evaluate({
  paths,
  claudeMd,
  loaded,
  settings,
  pkg,
  eslintConfig,
  prTemplate,
  hasSecret,
  latestMajor = {},
  skills = [],
}) {
  const has = (p) => paths.has(p);
  const anyPrefix = (pre) => [...paths].some((p) => p.startsWith(pre));
  const scripts = (() => {
    try {
      return JSON.parse(pkg ?? "{}").scripts ?? {};
    } catch {
      return {};
    }
  })();
  const c = {
    "CLAUDE.md": claudeMd != null,
    "AGENTS.md": has("AGENTS.md"),
    [`context ≤${CONTEXT_BUDGET_LINES} lines`]:
      claudeMd != null && loaded <= CONTEXT_BUDGET_LINES,
    // Code navigation: hookset 1.7 (burgee#1933) dropped CodeGraph for the typescript-lsp plugin,
    // enabled in the committed .claude/settings.json so every session, local or cloud, gets it.
    "typescript-lsp": /"typescript-lsp@[^"]+"\s*:\s*true/.test(settings ?? ""),
    "REVIEW.md": has("REVIEW.md"),
    "checklist (burgee)": has(".sdlc/checklist.yaml"),
    intents: [".sdlc/intents/", "docs/intents/", "docs/sdlc/intents/"].some(
      anyPrefix,
    ),
    "feedback loop":
      Boolean(scripts.test || scripts["ci:local"]) || has("Makefile"),
    lefthook: has("lefthook.yml"),
    evals: has(".github/workflows/evals.yml") || anyPrefix("evals/"),
    "control bands": has(".github/workflows/control-bands.yml"),
    "our eslint plugins":
      OUR_PLUGINS.test(eslintConfig ?? "") || OUR_PLUGINS.test(pkg ?? ""),
    // One language across repos: a GLOSSARY.md the agent is pointed at from CLAUDE.md.
    glossary: has("GLOSSARY.md") && /GLOSSARY\.md/.test(claudeMd ?? ""),
    // Written by `hookset init --claude` (burgee#2008): settle a plan before code.
    "planning skills": ["plan", "grill-me", "domain-modeling"].every((s) =>
      has(`.claude/skills/${s}/SKILL.md`),
    ),
    "PR checklist": (prTemplate ?? "").includes(PR_CHECKLIST_MARKER),
    // Shouted rules (IMPORTANT, MUST, NEVER…) make the model over-apply them; the harness-audit
    // skill turns a breach into an intent. 0 in every repo on 2026-12-08.
    "no emphasis words": claudeMd != null && !EMPHASIS.test(claudeMd),
    "skill triggers": skills.length > 0 && untriggered(skills).length === 0,
    // Tan, AI Engineer 2026-11-14: a skill carries the failures it already hit, so the next run skips them.
    "skill gotchas":
      skills.length > 0 &&
      skills.every(({ text }) => /^## Gotchas\b/m.test(text)),
  };
  const behind = lagging(pkg, latestMajor);
  c["plugins on latest major"] = c["our eslint plugins"] && behind.length === 0;
  const contextReady = [
    "CLAUDE.md",
    "AGENTS.md",
    `context ≤${CONTEXT_BUDGET_LINES} lines`,
    "typescript-lsp",
    "REVIEW.md",
    "checklist (burgee)",
  ].every((k) => c[k]);
  const reviewOn = has(".github/workflows/claude-code-review.yml") && hasSecret;
  return {
    checks: c,
    behind,
    untriggered: untriggered(skills),
    loaded,
    contextReady,
    reviewOn,
    premature: reviewOn && !contextReady,
  };
}

function latestMajors() {
  const names = OUR_PLUGINS.source
    .match(/\(([^)]+)\)/)[1]
    .split("|")
    .map((n) => `eslint-plugin-${n}`);
  return Object.fromEntries(
    names.map((n) => {
      try {
        return [
          n,
          Number(
            execFileSync("npm", ["view", n, "version"], {
              encoding: "utf8",
            }).split(".")[0],
          ),
        ];
      } catch {
        return [n, null];
      }
    }),
  );
}

function audit(repo, latestMajor) {
  const raw = gh(["api", `repos/${slug(repo)}/git/trees/HEAD?recursive=1`]);
  const tree = JSON.parse(raw ?? '{"tree":[]}');
  const paths = new Set(tree.tree.map((t) => t.path));
  const claudePath = claudeMdPath(paths);
  const claudeMd = claudePath ? file(repo, claudePath) : null;
  const eslintPath = [...paths].find((p) =>
    /^eslint\.config\.(m?js|ts|cjs)$/.test(p),
  );
  const secrets = gh(["secret", "list", "-R", slug(repo)]);
  return {
    repo,
    // A token that cannot read the repo sees an empty tree: that is "unknown", not a regression.
    readable: raw != null,
    ...evaluate({
      paths,
      claudeMd,
      loaded: loadedLines(claudeMd, (p) =>
        paths.has(p) ? file(repo, p) : null,
      ),
      settings: paths.has(".claude/settings.json")
        ? file(repo, ".claude/settings.json")
        : null,
      pkg: paths.has("package.json") ? file(repo, "package.json") : null,
      eslintConfig: eslintPath ? file(repo, eslintPath) : null,
      prTemplate: paths.has(".github/PULL_REQUEST_TEMPLATE.md")
        ? file(repo, ".github/PULL_REQUEST_TEMPLATE.md")
        : null,
      // A token that cannot list secrets (CI's) must not read as "no secret": that would make
      // every repo look review-off and the --check vacuous. Unknown counts as on.
      hasSecret:
        secrets == null ||
        /CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_API_KEY/.test(secrets),
      latestMajor,
      skills: [...paths]
        .filter((p) => /^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(p))
        .map((p) => ({ path: p, text: file(repo, p) ?? "" })),
    }),
  };
}

// The benchmark: checks passed per repo. The ratchet file holds the best count each repo reached;
// --check fails a readable repo that falls below it, so an improvement, once made, stays made.
export const RATCHET = ".sdlc/bands/ai-sdlc-audit.json";
export const passed = (r) => Object.values(r.checks).filter(Boolean).length;
export function regressions(rows, ratchet) {
  return rows
    .filter((r) => r.readable !== false && passed(r) < (ratchet[r.repo] ?? 0))
    .map(
      (r) =>
        `${r.repo} ${passed(r)}/${Object.keys(r.checks).length} < ${ratchet[r.repo]}`,
    );
}
export const raise = (rows, ratchet) =>
  Object.fromEntries(
    rows.map((r) => [
      r.repo,
      Math.max(ratchet[r.repo] ?? 0, r.readable === false ? 0 : passed(r)),
    ]),
  );

export function toMarkdown(rows) {
  const keys = Object.keys(rows[0].checks);
  const head = `| repo | score | loaded lines | ${keys.join(" | ")} | context ready | Claude review |`;
  const sep = `| :-- | --: | --: | ${keys.map(() => ":-:").join(" | ")} | :-: | :-: |`;
  const body = rows.map((r) => {
    const review = r.premature
      ? "⚠️ on, context not ready"
      : r.reviewOn
        ? "✅ on"
        : r.contextReady
          ? "⏳ enable"
          : "— gated";
    return `| ${r.repo} | ${passed(r)}/${keys.length} | ${r.loaded} | ${keys.map((k) => (r.checks[k] ? "✅" : "❌")).join(" | ")} | ${r.contextReady ? "✅" : "❌"} | ${review} |`;
  });
  const behind = rows
    .filter((r) => r.behind.length)
    .map((r) => `- **${r.repo}** pins ${r.behind.join(", ")}`);
  return [
    head,
    sep,
    ...body,
    "",
    ...(behind.length ? ["Plugins behind their latest major:", ...behind] : []),
    ...rows
      .filter((r) => r.untriggered?.length)
      .map(
        (r) =>
          `${r.repo}: skill descriptions without a "Use when": ${r.untriggered.join(", ")}`,
      ),
  ].join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const latest = latestMajors();
  const rows = REPOS.map((r) => audit(r, latest));
  console.log(
    process.argv.includes("--json")
      ? JSON.stringify(rows, null, 2)
      : toMarkdown(rows),
  );
  const ratchet = JSON.parse(readFileSync(RATCHET, "utf8"));
  if (process.argv.includes("--record"))
    writeFileSync(
      RATCHET,
      `${JSON.stringify(raise(rows, ratchet), null, 2)}\n`,
    );
  if (process.argv.includes("--check")) {
    const premature = rows.filter((r) => r.premature).map((r) => r.repo);
    if (premature.length)
      console.error(
        `Claude review runs before context is ready in: ${premature.join(", ")}`,
      );
    const down = regressions(rows, ratchet);
    if (down.length)
      console.error(
        `Fewer AI-SDLC checks than the ratchet in ${RATCHET}: ${down.join("; ")}`,
      );
    if (premature.length || down.length) process.exit(1);
  }
}
