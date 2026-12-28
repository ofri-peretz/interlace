# Third parties

We complement the big platforms and beat every small third party (Ofri, 2026-12-14; PRINCIPLES.md
rule 2). This file lists every direct dependency of the five family repos (interlace, burgee,
eslint, serverless, workshops), says what kind it is, and ranks the utilities Interlace should
build first; the top three get an intent sketch, plus icons. `node scripts/third-parties.mjs` fails when interlace gains a dependency this file
does not list; pass other checkouts to check them too, e.g.
`node scripts/third-parties.mjs ../burgee ../eslint ../serverless ../workshops`.
Ringo's repos keep their own list in ringosec/lab `third-parties.md`, with the same kinds.

Kinds:
- **platform**: stays. Vite+, Next.js, NestJS and what they stand on (react, typescript, the
  eslint host, Tailwind, Base UI), plus React Native, the Serverless Framework host and oxc.
- **utility**: a small library or supporting CLI. Interlace builds a drop-in, graded by its own
  tests, and the row goes when that ships. Three kinds of utility stay on purpose, and their row
  says so: an *oracle* (the incumbent whose own test suite grades our drop-in), a *test subject*
  (a library our security rules lint, so rule tests need it), and a *client of a service* we use.
  Large ones (Playwright, Storybook, Fumadocs, Mermaid, charts, editors) are *not now*.
- **ours**: already an Interlace-family package.
- **types**: type definitions.

How this was counted: every `package.json` on each repo's `origin/main` (root and workspaces),
fields `dependencies`, `devDependencies`, `peerDependencies` and `optionalDependencies`, on
2026-12-14. Left out: `workspace:`/`file:` links between a repo's own packages, and test corpora
that are not our dependencies (`vendor/`, `benchmarks/`, `evals/`, `examples/`, `fixtures/`,
`docker/`, `.github/`, mutation controls). **Places** is how many `package.json` files list it.
Size: **S** is a few hundred lines in one sitting, **M** is a package with its own suite, **L**
is a large build.

274 packages: 36 platform, 169 utility, 57 ours, 12 types.

## Build first

Utilities with no replacement yet (or one that needs a new part). Ranked by how many repos use
it, then by size, then by places.

| # | Replacement | Replaces | Repos | Places | Size | Status |
|---|---|---|---|---|---|---|
| 1 | hookset commit-msg check | `@commitlint/cli`, `@commitlint/config-conventional` | 5 (interlace, burgee, eslint, serverless, workshops) | 10 | S | exists (hookset), add the check |
| 2 | hookset runner | `lefthook`, `@evilmartians/lefthook` | 5 (interlace, burgee, serverless, workshops, eslint) | 5 | M | exists as presets, add a runner |
| 3 | Interlace `cn` | `clsx`, `tailwind-merge`, `class-variance-authority` | 4 (interlace, eslint, serverless, workshops) | 19 | S | new |
| 4 | Interlace release CLI | `@changesets/cli`, `@changesets/changelog-github`, `@changesets/parse`, `@changesets/get-github-info` | 4 (interlace, burgee, eslint, serverless) | 8 | M | new |
| 5 | Interlace icons | `lucide-react` | 4 (interlace, eslint, serverless, workshops) | 7 | M | new |
| 6 | oxc-based TS parser | `@typescript-eslint/parser`, `typescript-eslint` | 4 (burgee, eslint, serverless, workshops) | 36 | L | new |
| 7 | Interlace motion tokens | `tw-animate-css` | 3 (interlace, eslint, workshops) | 4 | S | new |
| 8 | Interlace tweet card | `react-tweet` | 3 (interlace, eslint, serverless) | 3 | S | new |
| 9 | property testing | `fast-check` | 3 (burgee, eslint, serverless) | 13 | M | new |
| 10 | Interlace motion | `motion` | 3 (interlace, eslint, serverless) | 6 | M | new |
| 11 | YAML reader | `yaml`, `js-yaml` | 3 (eslint, workshops, burgee) | 3 | M | inside seniority, export it |
| 12 | Interlace theme switch | `next-themes` | 2 (interlace, eslint) | 2 | S | new |
| 13 | semver | `semver` | 2 (burgee, eslint) | 2 | S | new |
| 14 | wait-on / http-server | `wait-on`, `http-server` | 1 (interlace) | 2 | S | new, a few lines of node |
| 15 | QR encoder | `qrcode` | 1 (workshops) | 1 | S | new |
| 16 | Markdown parser | `unified`, `remark-parse`, `remark-gfm` | 1 (eslint) | 3 | M | new |
| 17 | package-contract check | `publint`, `@arethetypeswrong/cli` | 1 (interlace) | 2 | M | new (scripts/package-contract.mjs is the seed) |
| 18 | browser-target data | `browserslist`, `caniuse-lite` | 1 (interlace) | 2 | M | new |
| 19 | ReDoS checker | `recheck` | 1 (eslint) | 2 | M | new |
| 20 | tokenizer | `gpt-tokenizer` | 1 (eslint) | 1 | M | new |

### 1. hookset commit-msg check (replaces commitlint)

All five repos run `@commitlint/cli` with `config-conventional` from the `commit-msg` station that
hookset's presets already define, so the check belongs in hookset. It parses
`<type>(<scope>): <subject>`, reads the type list and each repo's scope enum from one config
(burgee and eslint already keep a fixed scope list), and prints the fix in the failure message.
Graded by commitlint's own `@commitlint/parse` and `rules` test suites, run against hookset as a
drop-in for `config-conventional`. Done when the five repos drop both commitlint packages and the
station runs `hookset commit-msg`.

### 2. hookset runner (replaces lefthook)

All five repos install lefthook to run hookset's stations, so the presets already exist and only the
runner is missing. `hookset install` writes `.git/hooks/*` shims and `hookset run <station>` runs the
station's commands from the same `lefthook.yml` (globs, `{staged_files}`, `parallel`, `skip`), so a
repo moves by swapping the binary, not its config. A Node script with no native download, which
also drops `@evilmartians/lefthook`'s postinstall. Graded by lefthook's own config and run test
cases replayed through hookset. Done when no `package.json` lists either lefthook package.

### 3. Interlace `cn` (replaces clsx, tailwind-merge, class-variance-authority)

Every repo with a UI (interlace, eslint, serverless, workshops) carries the shadcn trio for one
function. Interlace ships `cn(...classes)` and `variants({ base, variants, defaultVariants })` with
no dependency: class joining as clsx does it, and Tailwind conflict resolution limited to the
utilities Interlace's tokens emit, so the merge table is data generated from the theme rather than
tailwind-merge's general one. Graded by clsx's, tailwind-merge's and cva's own test suites
(cases outside Interlace's token set are listed as known gaps, not silently skipped). Done when
`@interlace/ui` and the four apps import `cn` from Interlace and the three packages leave every
`package.json`.

### 4. Interlace icons (replaces lucide-react; ranked fifth, sketched because asked for)

Four repos import `lucide-react`, almost always a handful of icons each. Interlace ships the icons
it uses as tree-shaken React components on one 24px stroke grid, generated from SVG source in the
repo, with the same prop surface (`size`, `strokeWidth`, `absoluteStrokeWidth`, `className`) so
the swap is an import rename. Graded by lucide-react's own component tests for that surface, plus
an inventory check that fails when an app imports an icon Interlace does not have. Done when no
`package.json` lists `lucide-react`.

## Adopt what exists

The replacement already exists (ours or the platform's); the work is migrating to it.

| # | Replacement | Replaces | Repos | Places | Size | Status |
|---|---|---|---|---|---|---|
| 1 | oxfmt (Vite+) | `prettier`, `eslint-config-prettier` | 3 (burgee, eslint, serverless) | 5 | S | platform |
| 2 | tsdown (Vite+) | `esbuild`, `vite-plugin-dts` | 4 (interlace, burgee, eslint, serverless) | 5 | S | platform |
| 3 | vp run (Vite+) | `turbo` | 4 (interlace, burgee, eslint, serverless) | 4 | S | platform |
| 4 | Node type stripping | `tsx` | 3 (interlace, burgee, serverless) | 3 | S | Node |
| 5 | @base-ui/react | `@base-ui-components/react`, `radix-ui` | 3 (interlace, serverless, eslint) | 3 | S | platform; remove the duplicate |
| 6 | burgee | `commander`, `yargs` | 2 (burgee, eslint) | 6 | S | ours |
| 7 | truefit | `ajv` | 2 (interlace, eslint) | 2 | S | ours |
| 8 | @eslint/markdown | `markdownlint-cli2` | 2 (burgee, eslint) | 2 | S | platform |
| 9 | @interlace/eslint-devkit | `@typescript-eslint/rule-tester`, `@typescript-eslint/utils`, `@typescript-eslint/types`, `@typescript-eslint/eslint-plugin` | 2 (eslint, burgee) | 34 | M | ours, partial |
| 10 | @interlace/e2e | `@testing-library/dom`, `@testing-library/react`, `@testing-library/user-event` | 2 (interlace, eslint) | 5 | M | ours, partial |
| 11 | our quality plugins | `eslint-plugin-unicorn`, `eslint-plugin-sonarjs` | 2 (eslint, serverless) | 3 | M | ours, parity in progress |
| 12 | contractdiff | `@redocly/cli` | 1 (workshops) | 1 | S | ours |
| 13 | bellpull | `concurrently` | 1 (interlace) | 1 | S | ours |
| 14 | our oxlint plugins | `eslint-plugin-oxlint` | 1 (eslint) | 1 | S | ours |
| 15 | delete | `tslib` | 1 (serverless) | 1 | S | importHelpers off |

## Inventory

Every direct dependency, most-used first. The gate reads this table.

| Package | Repos | Kind | Places | Keep because / replaced by |
|---|---|---|---|---|
| vitest | interlace,burgee,eslint,serverless,workshops | platform | 51 | Vite+ (Vite, Vitest, oxlint) |
| eslint | interlace,burgee,eslint,serverless,workshops | platform | 43 | the host our plugins run in |
| react | interlace,burgee,eslint,serverless,workshops | platform | 31 | Interlace UI is React |
| @types/node | interlace,burgee,eslint,serverless,workshops | types | 30 | types only |
| @types/react | interlace,burgee,eslint,serverless,workshops | types | 30 | types only |
| react-dom | interlace,burgee,eslint,serverless,workshops | platform | 28 | Interlace UI is React |
| next | interlace,burgee,eslint,serverless,workshops | platform | 26 | Next.js |
| tailwindcss | interlace,burgee,eslint,serverless,workshops | platform | 26 | Interlace UI styles are Tailwind |
| @tailwindcss/postcss | interlace,burgee,eslint,serverless,workshops | platform | 25 | Tailwind's build step |
| typescript | interlace,burgee,eslint,serverless,workshops | platform | 21 | type checking |
| @types/react-dom | interlace,burgee,eslint,serverless,workshops | types | 10 | types only |
| eslint-plugin-node-security | interlace,burgee,eslint,serverless,workshops | ours | 6 | Interlace family (ours) |
| eslint-plugin-secure-coding | interlace,burgee,eslint,serverless,workshops | ours | 6 | Interlace family (ours) |
| provedone | interlace,burgee,eslint,serverless,workshops | ours | 6 | Interlace family (ours) |
| truepass | interlace,burgee,eslint,serverless,workshops | ours | 6 | Interlace family (ours) |
| @commitlint/cli | interlace,burgee,eslint,serverless,workshops | utility | 5 | → hookset commit-msg check (exists, needs the check) |
| @commitlint/config-conventional | interlace,burgee,eslint,serverless,workshops | utility | 5 | → hookset commit-msg check (exists, needs the check) |
| eslint-plugin-browser-security | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-conventions | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-import-next | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-maintainability | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-modernization | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-modularity | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-operability | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-react-a11y | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-react-features | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| eslint-plugin-reliability | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| oxmutate | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| triggerlist | interlace,burgee,eslint,serverless,workshops | ours | 5 | Interlace family (ours) |
| fumadocs-mdx | interlace,burgee,eslint,serverless | utility | 23 | not now: large, out of scope (2026-12-14); docs-chassis wraps it |
| fumadocs-core | interlace,burgee,eslint,serverless | utility | 8 | not now: large, out of scope (2026-12-14); docs-chassis wraps it |
| @vitest/coverage-v8 | interlace,burgee,eslint,serverless | platform | 7 | Vite+ (Vite, Vitest, oxlint) |
| clsx | interlace,eslint,serverless,workshops | utility | 7 | → Interlace `cn` (new) |
| fumadocs-ui | interlace,burgee,eslint,serverless | utility | 7 | not now: large, out of scope (2026-12-14); docs-chassis wraps it |
| lucide-react | interlace,eslint,serverless,workshops | utility | 7 | → Interlace icons (new) |
| tailwind-merge | interlace,eslint,serverless,workshops | utility | 7 | → Interlace `cn` (new) |
| posthog-js | interlace,burgee,eslint,serverless | utility | 6 | stays: client of a service we use; goes only with the service |
| @eslint/markdown | interlace,burgee,eslint,serverless | platform | 5 | the eslint host (Markdown language) |
| @changesets/cli | interlace,burgee,eslint,serverless | utility | 4 | → Interlace release CLI (new) |
| lefthook | interlace,burgee,serverless,workshops | utility | 4 | → hookset runner (exists as presets, needs a runner) |
| oxfmt | interlace | platform | 1 | Vite+ (Vite, Vitest, oxlint) |
| oxlint | interlace,burgee,eslint,serverless | platform | 4 | Vite+ (Vite, Vitest, oxlint) |
| prettier | burgee,eslint,serverless | utility | 3 | → oxfmt (Vite+, exists) |
| turbo | interlace,burgee,eslint,serverless | utility | 4 | → vp run (Vite+, exists) |
| fast-check | burgee,eslint,serverless | utility | 13 | → property-testing package (new) |
| @base-ui/react | interlace,eslint,workshops | platform | 7 | Interlace UI primitives |
| mermaid | interlace,eslint,serverless | utility | 6 | not now: large, out of scope (2026-12-14) |
| motion | interlace,eslint,serverless | utility | 6 | → Interlace motion (new) |
| @playwright/test | interlace,eslint,workshops | utility | 5 | not now: large, out of scope (2026-12-14) |
| class-variance-authority | interlace,eslint,workshops | utility | 5 | → Interlace `cn` variants (new) |
| @fumadocs/mdx-remote | interlace,eslint,serverless | utility | 4 | not now: large, out of scope (2026-12-14) |
| @posthog/nextjs-config | interlace,eslint,serverless | utility | 4 | stays: client of a service we use; goes only with the service |
| fumadocs-twoslash | interlace,eslint,serverless | utility | 4 | not now: large, out of scope (2026-12-14) |
| tw-animate-css | interlace,eslint,workshops | utility | 4 | → Interlace motion tokens (new) |
| @supabase/supabase-js | interlace,eslint,serverless | utility | 3 | stays: client of a service we use; goes only with the service |
| esbuild | interlace,burgee,eslint | utility | 3 | → tsdown (Vite+, exists) |
| eslint-plugin-lambda-security | burgee,eslint,serverless | ours | 3 | Interlace family (ours) |
| react-tweet | interlace,eslint,serverless | utility | 3 | → Interlace tweet card (new) |
| recharts | interlace,eslint,serverless | utility | 3 | not now: large, out of scope (2026-12-14) |
| tsrs | interlace | platform | 1 | type checking (Rust port of TypeScript 7) |
| tsx | interlace,burgee,serverless | utility | 3 | → node type stripping (Node, exists) |
| typescript-eslint | eslint,serverless,workshops | utility | 3 | → @interlace/eslint-devkit + oxc parser (new) |
| vite | interlace,eslint,serverless | platform | 3 | Vite+ (Vite, Vitest, oxlint) |
| @typescript-eslint/parser | burgee,eslint | utility | 33 | → oxc-based parser (new) |
| burgee | burgee,eslint | ours | 11 | Interlace family (ours) |
| @interlace/ui | interlace,eslint | ours | 5 | Interlace family (ours) |
| @axe-core/playwright | interlace,eslint | utility | 3 | not now: large, out of scope (2026-12-14) |
| @types/mdx | burgee,eslint | types | 3 | types only |
| @vitejs/plugin-react | interlace,eslint | platform | 3 | Vite+ (Vite, Vitest, oxlint) |
| axe-core | interlace,eslint | utility | 3 | not now: large, out of scope (2026-12-14) |
| commander | burgee,eslint | utility | 3 | → burgee (exists); oracle in burgee |
| yargs | burgee,eslint | utility | 3 | → burgee (exists); oracle in burgee |
| @base-ui-components/react | interlace,serverless | utility | 2 | duplicate of @base-ui/react, remove |
| @changesets/changelog-github | burgee,serverless | utility | 2 | → Interlace release CLI (new) |
| @eslint/js | eslint,serverless | platform | 2 | the eslint host |
| @testing-library/dom | interlace,eslint | utility | 2 | → @interlace/e2e (exists, partial) |
| @testing-library/react | interlace,eslint | utility | 2 | → @interlace/e2e (exists, partial) |
| ajv | interlace,eslint | utility | 2 | → truefit (exists) |
| eslint-config-prettier | eslint,serverless | utility | 2 | goes with prettier |
| eslint-plugin-anthropic-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-drizzle-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-express-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-gemini-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-jwt-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-knex-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-mcp-sdk-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-mongodb-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-mysql-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-nestjs-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-openai-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-postgresql-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-prisma-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-sequelize-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-sqlite-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-supabase-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-typeorm-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| eslint-plugin-unicorn | eslint,serverless | utility | 2 | → our quality plugins (exists, parity in progress); oracle |
| eslint-plugin-vercel-ai-security | burgee,eslint | ours | 2 | Interlace family (ours) |
| jsdom | interlace,eslint | utility | 2 | not now: large, out of scope (2026-12-14) |
| markdownlint-cli2 | burgee,eslint | utility | 2 | → @eslint/markdown rules (platform, exists) |
| next-themes | interlace,eslint | utility | 2 | → Interlace theme switch (new) |
| semver | burgee,eslint | utility | 2 | → semver package (new) |
| storybook | interlace,eslint | utility | 2 | not now: large, out of scope (2026-12-14) |
| vite-plugin-dts | eslint,serverless | utility | 2 | → tsdown (Vite+, exists) |
| yaml | eslint,workshops | utility | 2 | → seniority YAML reader (exists inside seniority, not exported) |
| @interlace/eslint-devkit | eslint | ours | 33 | Interlace family (ours) |
| @typescript-eslint/rule-tester | eslint | utility | 31 | → @interlace/eslint-devkit rule tester (exists, partial) |
| docs-chassis | burgee | ours | 18 | Interlace family (ours) |
| bellpull | burgee | ours | 11 | Interlace family (ours) |
| roundel | burgee | ours | 8 | Interlace family (ours) |
| linegauge | burgee | ours | 7 | Interlace family (ours) |
| closeout | burgee | ours | 6 | Interlace family (ours) |
| flagstaff | burgee | ours | 6 | Interlace family (ours) |
| seniority | burgee | ours | 6 | Interlace family (ours) |
| paratext | burgee | ours | 5 | Interlace family (ours) |
| truefit | burgee | ours | 4 | Interlace family (ours) |
| caique | burgee | ours | 3 | Interlace family (ours) |
| serverless | serverless | platform | 3 | the host our serverless plugins run in |
| @vercel/analytics | eslint | utility | 2 | stays: client of a service we use; goes only with the service |
| ai | eslint | utility | 2 | stays: test subject, a library our security rules lint |
| log-update | burgee | utility | 2 | stays: oracle, its own tests grade flagstaff |
| ora | burgee | utility | 2 | stays: oracle, its own tests grade flagstaff |
| oxc-resolver | eslint | platform | 2 | oxc, the engine rule 9 builds on |
| pg | eslint | utility | 2 | stays: test subject, a library our security rules lint |
| recheck | eslint | utility | 2 | → ReDoS checker (new) |
| shiki | eslint | utility | 2 | not now: large, out of scope (2026-12-14) |
| @ai-sdk/openai | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @anthropic-ai/claude-agent-sdk | eslint | utility | 1 | stays: client of a service we use; goes only with the service |
| @anthropic-ai/sdk | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @arethetypeswrong/cli | interlace | utility | 1 | → package-contract check (new) |
| @aws-sdk/client-lambda | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @changesets/get-github-info | eslint | utility | 1 | → Interlace release CLI (new) |
| @changesets/parse | eslint | utility | 1 | → Interlace release CLI (new) |
| @colors/colors | burgee | utility | 1 | stays: oracle, its own tests grade roundel |
| @commander-js/extra-typings | burgee | utility | 1 | stays: oracle, its own tests grade burgee |
| @eslint/compat | eslint | platform | 1 | the eslint host |
| @evilmartians/lefthook | eslint | utility | 1 | → hookset runner (exists as presets, needs a runner) |
| @informalsystems/quint | workshops | utility | 1 | not now: large, out of scope (2026-12-14) |
| @inquirer/prompts | burgee | utility | 1 | stays: oracle, its own tests grade caique |
| @interlace/benchmarks | eslint | ours | 1 | Interlace family (ours) |
| @interlace/serverless-devkit | serverless | ours | 1 | Interlace family (ours) |
| @microsoft/eslint-plugin-sdl | eslint | utility | 1 | stays: oracle, its own tests grade our security plugins |
| @middy/core | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @middy/http-cors | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @middy/http-security-headers | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @middy/validator | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @modelcontextprotocol/sdk | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @monaco-editor/react | eslint | utility | 1 | not now: large, out of scope (2026-12-14) |
| @nestjs/common | eslint | platform | 1 | NestJS |
| @nestjs/core | eslint | platform | 1 | NestJS |
| @nestjs/jwt | eslint | platform | 1 | NestJS |
| @nestjs/throttler | eslint | platform | 1 | NestJS |
| @openai/agents | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @prisma/client | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| @redocly/cli | workshops | utility | 1 | → contractdiff (exists) |
| @storybook/addon-a11y | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| @storybook/addon-docs | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| interlace-ui | interlace | ours | 1 | our own CLI; `@interlace/ui` is its scoped alias, pinned to the same version |
| @storybook/addon-themes | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| @storybook/react-vite | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| @storybook/test-runner | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| @stryker-mutator/core | burgee | utility | 1 | stays: oracle, its own tests grade oxmutate |
| @stryker-mutator/vitest-runner | burgee | utility | 1 | stays: oracle, its own tests grade oxmutate |
| @tailwindcss/vite | interlace | platform | 1 | Tailwind's build step |
| @testing-library/user-event | interlace | utility | 1 | → @interlace/e2e (exists, partial) |
| @types/cors | eslint | types | 1 | types only |
| @types/express | eslint | types | 1 | types only |
| @types/js-yaml | burgee | types | 1 | types only |
| @types/jsonwebtoken | eslint | types | 1 | types only |
| @types/pg | eslint | types | 1 | types only |
| @types/qrcode | workshops | types | 1 | types only |
| @types/three | burgee | types | 1 | types only |
| @types/yargs | burgee | types | 1 | types only |
| @typescript-eslint/eslint-plugin | burgee | utility | 1 | → our eslint plugins (exists) |
| @typescript-eslint/types | eslint | utility | 1 | → @interlace/eslint-devkit (exists) |
| @typescript-eslint/utils | eslint | utility | 1 | → @interlace/eslint-devkit (exists) |
| @typescript/native-preview | eslint | platform | 1 | typescript native preview |
| acorn | eslint | utility | 1 | stays: test subject, a library our security rules lint (parser fixture) |
| ava | burgee | utility | 1 | stays: oracle, its own tests grade burgee family (incumbent suite harness) |
| axe-playwright | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| benchmarks | burgee | ours | 1 | Interlace family (ours) |
| better-sqlite3 | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| boxen | burgee | utility | 1 | stays: oracle, its own tests grade flagstaff |
| browserslist | interlace | utility | 1 | → browser-target data (new) |
| caniuse-lite | interlace | utility | 1 | → browser-target data (new) |
| chai | burgee | utility | 1 | stays: oracle, its own tests grade burgee (yargs suite harness) |
| chalk | burgee | utility | 1 | stays: oracle, its own tests grade roundel |
| chromatic | interlace | utility | 1 | stays: client of a service we use; goes only with the service |
| class-transformer | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| class-validator | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| cli-boxes | burgee | utility | 1 | stays: oracle, its own tests grade flagstaff |
| cli-spinners | burgee | utility | 1 | stays: oracle, its own tests grade flagstaff |
| cli-table | burgee | utility | 1 | stays: oracle, its own tests grade flagstaff |
| cli-table3 | burgee | utility | 1 | stays: oracle, its own tests grade flagstaff |
| cli-truncate | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| colorette | burgee | utility | 1 | stays: oracle, its own tests grade roundel |
| compat-oracle | burgee | ours | 1 | Interlace family (ours) |
| concurrently | interlace | utility | 1 | → bellpull (exists) |
| contractdiff | burgee | ours | 1 | Interlace family (ours) |
| controlroom | burgee | ours | 1 | Interlace family (ours) |
| cors | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| cpr | burgee | utility | 1 | stays: oracle, its own tests grade burgee (yargs suite harness) |
| cross-spawn | burgee | utility | 1 | stays: oracle, its own tests grade bellpull |
| csurf | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| drizzle-orm | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| eslint-config-next | eslint | platform | 1 | Next.js |
| eslint-plugin-grpc-security | eslint | ours | 1 | Interlace family (ours) |
| eslint-plugin-no-unsanitized | eslint | utility | 1 | stays: oracle, its own tests grade eslint-plugin-browser-security |
| eslint-plugin-oxlint | eslint | utility | 1 | → our oxlint plugins (exists) |
| eslint-plugin-security | eslint | utility | 1 | stays: oracle, its own tests grade eslint-plugin-secure-coding |
| eslint-plugin-security-node | eslint | utility | 1 | stays: oracle, its own tests grade eslint-plugin-node-security |
| eslint-plugin-sonarjs | eslint | utility | 1 | → our quality plugins (exists, parity in progress); oracle |
| execa | burgee | utility | 1 | stays: oracle, its own tests grade bellpull |
| express | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| express-jwt | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| get-east-asian-width | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| get-stream | burgee | utility | 1 | stays: oracle, its own tests grade bellpull |
| gpt-tokenizer | eslint | utility | 1 | → tokenizer (new) |
| hashish | burgee | utility | 1 | stays: oracle, its own tests grade burgee (yargs suite harness) |
| helmet | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| hermes-eslint | eslint | utility | 1 | stays: test subject, a library our security rules lint (parser fixture) |
| hookset | burgee | ours | 1 | Interlace family (ours) |
| http-server | interlace | utility | 1 | → node:http, a few lines (new) |
| jose | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| js-yaml | burgee | utility | 1 | → seniority YAML reader (exists inside seniority, not exported); oracle for it |
| jsonc-eslint-parser | eslint | utility | 1 | stays: test subject, a library our security rules lint (parser fixture) |
| jsonwebtoken | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| jwks-rsa | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| jwt-decode | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| kleur | burgee | utility | 1 | stays: oracle, its own tests grade roundel |
| knex | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| meow | burgee | utility | 1 | stays: oracle, its own tests grade burgee |
| mocha | burgee | utility | 1 | stays: oracle, its own tests grade burgee (yargs suite harness) |
| mongodb | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| mongoose | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| mysql2 | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| openai | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| playwright | interlace | utility | 1 | not now: large, out of scope (2026-12-14) |
| postcss | eslint | platform | 1 | Tailwind's build step |
| publint | interlace | utility | 1 | → package-contract check (new, scripts/package-contract.mjs is the seed) |
| qrcode | workshops | utility | 1 | → QR encoder (new) |
| radix-ui | eslint | utility | 1 | → @base-ui/react (platform, exists) |
| react-native | interlace | platform | 1 | @interlace/native renders on it |
| react-native-gesture-handler | interlace | platform | 1 | React Native |
| react-native-reanimated | interlace | platform | 1 | React Native |
| react-native-safe-area-context | interlace | platform | 1 | React Native |
| react-native-worklets | interlace | platform | 1 | React Native |
| react-reconciler | burgee | platform | 1 | React; controlroom renders through it |
| remark-gfm | eslint | utility | 1 | → Markdown parser (new) |
| remark-parse | eslint | utility | 1 | → Markdown parser (new) |
| replz | burgee | ours | 1 | Interlace family (ours) |
| rxjs | eslint | platform | 1 | what NestJS stands on |
| sequelize | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| server-only | workshops | platform | 1 | Next.js |
| slice-ansi | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| sqlite3 | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| string-width | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| strip-ansi | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| supports-color | burgee | utility | 1 | stays: oracle, its own tests grade roundel |
| supports-hyperlinks | burgee | utility | 1 | stays: oracle, its own tests grade paratext |
| terminal-link | burgee | utility | 1 | stays: oracle, its own tests grade paratext |
| terminal.js | burgee | utility | 1 | stays: oracle, its own tests grade controlroom (ink suite harness) |
| three | burgee | utility | 1 | not now: large, out of scope (2026-12-14) |
| tslib | serverless | utility | 1 | → delete (importHelpers off) |
| twoslash | eslint | utility | 1 | not now: large, out of scope (2026-12-14) |
| typeorm | eslint | utility | 1 | stays: test subject, a library our security rules lint |
| typescript-5.9 | burgee | platform | 1 | typescript, older major for compat tests |
| typescript-7.0 | burgee | platform | 1 | typescript, native preview for compat tests |
| unified | eslint | utility | 1 | → Markdown parser (new) |
| verdaccio | eslint | utility | 1 | not now: large, out of scope (2026-12-14) |
| wait-on | interlace | utility | 1 | → a few lines of node (new) |
| wcwidth | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| which | burgee | utility | 1 | stays: oracle, its own tests grade bellpull |
| wrap-ansi | burgee | utility | 1 | stays: oracle, its own tests grade linegauge |
| yargs-parser | burgee | utility | 1 | stays: oracle, its own tests grade burgee |
| yargs-test-extends | burgee | utility | 1 | stays: oracle, its own tests grade burgee (yargs suite harness) |
| yoctocolors | burgee | utility | 1 | stays: oracle, its own tests grade roundel |
