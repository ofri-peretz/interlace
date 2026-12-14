# Draft: add @interlace to the shadcn Directory

Not sent. Ofri opens this PR (upstream, under his name). Blocked on the license
question in `~/repos/.decisions/QUEUE.md` (2026-12-14).

Send after `fix/registry-name-interlace` is merged and deployed, so
`https://ds.interlace.tools/r/registry.json` reports `"name": "interlace"`.

## Steps

1. Fork shadcn-ui/ui, branch `registry/interlace`.
2. Add the entry below to `apps/v4/registry/directory.json`.
3. `cd apps/v4 && pnpm validate:registries` must pass.
4. Open the PR with the body below.

## Entry

```json
{
  "name": "@interlace",
  "homepage": "https://ds.interlace.tools",
  "url": "https://ds.interlace.tools/r/{name}.json",
  "description": "Interlace UI is a design system for developer tools and AI agent products: data tables, charts, dashboards, terminal and diff views, agent run timelines, install heroes and landing blocks, with light, dark and RTL.",
  "logo": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><g transform='rotate(-30 50 50)'><rect x='10' y='18' width='62' height='28' rx='14' fill='#f4794a'/><rect x='28' y='54' width='62' height='28' rx='14' fill='#0d9460'/></g></svg>",
  "author": "Ofri Peretz"
}
```

The description carries the words people type into the directory search
(it matches name and description only): design system, developer tools, AI,
agent, data table, charts, dashboard, terminal, diff, landing, RTL.

## PR title

feat(registry): add @interlace to the directory

## PR body

Adds Interlace UI (`@interlace`), a registry of ~290 components and blocks for
developer tools and agent products.

- Index: https://ds.interlace.tools/r/registry.json (name `interlace`, no inline `content`)
- Items: `https://ds.interlace.tools/r/{name}.json`, e.g. `npx shadcn add @interlace/button`
- Every item is checked nightly for light, dark and RTL rendering.
- `pnpm validate:registries` passes.
