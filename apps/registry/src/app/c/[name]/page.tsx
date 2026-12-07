import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { BrandLogo } from '@interlace/ui/patterns/brand-logo';
import { ThemeSwitcher } from '@interlace/ui/theme-switcher';

import { BehaviorSection } from '@/components/behavior';
import { CategoryBadge } from '@/components/category-badge';
import { ClientServerBadge } from '@/components/client-server-badge';
import { MinViewportBadge } from '@/components/min-viewport-badge';
import { ReleaseNote } from '@/components/release-note';
import { SourceViewer } from '@/components/source-viewer';
import { StoryPreview } from '@/components/story-preview';
import { behaviorFor, hasBehavior } from '@/lib/behavior';
import { categoryById, intentCategoryOf } from '@/lib/categories';
import { historyFor, releaseAnchor } from '@/lib/changelog';
import { listItemNames, loadEnrichedItem, refToName } from '@/lib/registry';
import { exampleStories, storiesFor } from '@/lib/stories';

interface PageProps {
  params: Promise<{ name: string }>;
}

const STORYBOOK_URL = 'https://storybook.interlace.tools';

const storybookPath = (name: string, type: string): string => {
  if (type === 'registry:style') {
    return `${STORYBOOK_URL}/?path=/docs/tokens-color-contrast--docs`;
  }
  return `${STORYBOOK_URL}/?path=/docs/primitives-${name.toLowerCase()}--docs`;
};

/**
 * The component's real source on GitHub.
 *
 * `sourcePath` comes from `behavior-map.json`, where it is probed against the
 * filesystem at build time — the previous hard-coded
 * `packages/ui/src/primitives/<name>.tsx` was a 404 for every chart, pattern,
 * template and style item, which is most of the catalogue.
 */
const githubSourceUrl = (sourcePath: string) =>
  `https://github.com/ofri-peretz/interlace/blob/main/${sourcePath}`;

export const dynamicParams = false;

export async function generateStaticParams() {
  const names = await listItemNames();
  return names.map((name) => ({ name }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { name } = await params;
  const item = await loadEnrichedItem(name);
  if (!item) return { title: 'Not found' };
  return {
    title: item.title,
    description: item.description,
    openGraph: {
      title: `${item.title} — Interlace DS`,
      description: item.description,
      url: `https://ds.interlace.tools/c/${item.name}`,
    },
  };
}

export default async function ComponentPage({ params }: PageProps) {
  const { name } = await params;
  const item = await loadEnrichedItem(name);
  if (!item) notFound();

  const storybook = storybookPath(item.name, item.type);
  // A `registry:theme` (the `theme` item) writes cssVars and ships no file.
  const file = item.files[0] as (typeof item.files)[number] | undefined;
  const cssVars = (item as { cssVars?: Record<string, Record<string, string>> }).cssVars;
  const meta = item.metadata;
  const contract = item.meta;
  const categoryId = intentCategoryOf(item);
  const category = categoryById(categoryId);
  const stories = storiesFor(item.name);
  const examples = stories ? exampleStories(stories) : [];
  const history = historyFor(item.name);
  const behavior = behaviorFor(item.name);
  const sourcePath = behavior?.sourcePath ?? null;

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border bg-background/80 supports-backdrop-filter:bg-background/60 sticky top-0 z-header border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-content items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2">
            <BrandLogo />
          </Link>
          <nav className="flex items-center gap-5 text-sm">
            <a
              href={STORYBOOK_URL}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Storybook ↗
            </a>
            <a
              href="https://github.com/ofri-peretz/interlace"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              GitHub ↗
            </a>
            {/*
             * The switcher matters MOST on this page. Everything else on
             * ds.interlace.tools is prose about the theme system; this is
             * the page that renders the components, so it is the page where
             * a reader can see a brand swap actually land — including in the
             * live Storybook frames below, which carry the choice across the
             * origin boundary (see components/story-preview.tsx).
             */}
            <ThemeSwitcher size="sm" align="end" />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-content px-6 py-12">
        {/* ─── Breadcrumb ────────────────────────────────────────── */}
        <nav aria-label="Breadcrumb" className="text-muted-foreground text-sm">
          <Link href="/" className="hover:text-foreground transition-colors">
            ← All components
          </Link>
          {category ? (
            <>
              <span className="px-2" aria-hidden>
                /
              </span>
              <Link
                href={`/#${category.id}`}
                className="hover:text-foreground transition-colors"
              >
                {category.title}
              </Link>
            </>
          ) : null}
        </nav>

        {/* ─── Title + description + badges ──────────────────────── */}
        <div className="mt-6">
          <h1 className="text-4xl font-bold tracking-tight">{item.title}</h1>
          <p className="text-muted-foreground mt-3 max-w-prose text-lg">
            {item.description}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <CategoryBadge categoryId={categoryId} />
            <ClientServerBadge isClient={contract?.client ?? false} />
            {contract?.minViewport != null ? (
              <MinViewportBadge value={contract.minViewport} />
            ) : null}
            <span className="border-border text-muted-foreground rounded-full border px-3 py-1 font-mono text-xs">
              {item.type.replace('registry:', '')}
            </span>
            {contract?.version ? (
              <a
                href="#history"
                className="border-primary/40 bg-primary/10 text-primary rounded-full border px-3 py-1 font-mono text-xs font-semibold"
                title={`This component's own version. First shipped in @interlace/ui ${contract.since}.`}
              >
                v{contract.version}
              </a>
            ) : null}
          </div>

          {contract?.deprecated ? (
            <div className="border-destructive/40 bg-destructive/10 text-destructive mt-5 rounded-xl border p-4">
              <div className="text-xs font-semibold tracking-wider uppercase">
                Deprecated
              </div>
              <p className="mt-1 text-sm">
                {contract.deprecated.replacement} Removed in{' '}
                <code className="font-mono">
                  @interlace/ui {contract.deprecated.removedIn}
                </code>
                . Your installed copy keeps working — nothing is deleted out of
                your tree — but it stops receiving fixes at that release.
              </p>
            </div>
          ) : null}
        </div>

        {/* ─── Live preview ───────────────────────────────────────── */}
        {stories?.preview ? (
          <section className="mt-8">
            <h2 className="sr-only">Preview</h2>
            <StoryPreview
              storyId={stories.preview}
              darkStoryId={stories.previewDark}
              label={`${item.title} — live render`}
              height={280}
            />
            <p className="text-muted-foreground mt-2 text-xs">
              Rendered from the story the{' '}
              <code className="text-foreground font-mono">storybook (a11y)</code>{' '}
              CI gate runs axe against — the preview can&apos;t show something
              that hasn&apos;t been verified.
            </p>
          </section>
        ) : (
          <a
            href={storybook}
            className="border-border hover:border-primary/60 hover:bg-card group bg-card/40 mt-8 flex items-center justify-between gap-4 rounded-xl border p-5 transition-all"
          >
            <div>
              <div className="text-primary text-xs font-semibold uppercase tracking-wider">
                Visual examples + interactive variants
              </div>
              <div className="mt-1 font-semibold">
                View {item.title} on Storybook
              </div>
              <div className="text-muted-foreground mt-1 text-sm">
                No embeddable story for this item yet.
              </div>
            </div>
            <span className="text-muted-foreground group-hover:text-primary text-xl transition-colors">
              →
            </span>
          </a>
        )}

        {/* ─── Install ───────────────────────────────────────────── */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Install</h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Two equivalent paths — the URL works in any shadcn-CLI setup; the
            alias works once you&apos;ve registered{' '}
            <code className="text-foreground font-mono">@interlace</code> in
            your <code className="text-foreground font-mono">components.json</code>.
          </p>
          <div className="mt-4 space-y-3" data-cta="primary">
            <CodeBlock
              label="Via shadcn URL"
              code={`npx shadcn@latest add https://ds.interlace.tools/r/${item.name}.json`}
            />
            <CodeBlock
              label="With the @interlace alias"
              code={`npx shadcn@latest add @interlace/${item.name}`}
            />
          </div>
        </section>

        {/* ─── Behavior ──────────────────────────────────────────── */}
        {/*
          Placed right after Install on purpose: the reader has just decided
          they might paste this into their tree, and this is the section that
          tells them what they are agreeing to. Everything below it — history,
          anatomy, source — is reference.
        */}
        {hasBehavior(behavior) && behavior ? (
          <BehaviorSection
            behavior={behavior}
            isClient={contract?.client ?? false}
            minViewport={contract?.minViewport ?? null}
            sourcePath={sourcePath ?? file?.path ?? ''}
            storybookUrl={STORYBOOK_URL}
          />
        ) : null}

        {/* ─── History ───────────────────────────────────────────── */}
        {/*
          Same data as /changelog, filtered to the entries that name this
          component — `lib/changelog.ts` is the only reader of the compiled
          notes, and `ReleaseNote` the only renderer, so the two views cannot
          drift into disagreeing about what happened.
        */}
        <section id="history" className="mt-12 scroll-mt-20">
          <h2 className="text-xl font-semibold">History</h2>
          <p className="text-muted-foreground mt-2 max-w-prose text-sm">
            This component is at{' '}
            <code className="text-foreground font-mono">
              v{contract?.version ?? '—'}
            </code>
            {contract?.since ? (
              <>
                , first shipped in{' '}
                <code className="text-foreground font-mono">
                  @interlace/ui {contract.since}
                </code>
              </>
            ) : null}
            . The version is stamped as a banner into the file the install
            writes, so the copy in your tree says which one you have — compare
            it with the number above before deciding whether to re-run the
            install.
          </p>

          {history.length > 0 ? (
            <div className="mt-5 space-y-8">
              {history.map((release) => (
                <div key={release.version}>
                  <h3 className="border-border flex flex-wrap items-baseline justify-between gap-3 border-b pb-2 text-sm font-semibold">
                    <Link
                      href={`/changelog#${releaseAnchor(release.version)}`}
                      className="hover:text-primary transition-colors"
                    >
                      {release.unreleased
                        ? 'Unreleased'
                        : `@interlace/ui ${release.version}`}
                    </Link>
                    <span className="text-muted-foreground font-mono text-xs font-normal">
                      {release.entries.length} entr
                      {release.entries.length === 1 ? 'y' : 'ies'}
                    </span>
                  </h3>
                  <ul className="mt-3 space-y-4">
                    {release.entries.map((entry, i) => (
                      <ReleaseNote
                        key={`${entry.source}-${i}`}
                        entry={entry}
                        omitComponent={item.name}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="border-border bg-card text-muted-foreground mt-4 rounded-xl border p-5 text-sm">
              No release note names this component yet. It shipped with the
              release above and has not changed since — see the{' '}
              <Link
                href="/changelog"
                className="text-primary underline-offset-4 hover:underline"
              >
                full changelog
              </Link>{' '}
              for what moved elsewhere in the DS.
            </p>
          )}
        </section>

        {/* ─── Import + exports ─────────────────────────────────── */}
        {meta.exports.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Import</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              {meta.exports.length === 1
                ? 'Single named export.'
                : `${meta.exports.length} named exports — pull the parts you need.`}
            </p>
            <div className="mt-4">
              <CodeBlock
                label="Public API"
                code={`import { ${meta.exports.join(', ')} } from '@/${(file?.target ?? '').replace(/\.tsx?$/, '')}';`}
              />
            </div>
          </section>
        ) : null}

        {/* ─── Anatomy ──────────────────────────────────────────── */}
        {meta.anatomy ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Anatomy</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              Extracted from the primitive&apos;s JSDoc header. The source is
              the only documentation that can&apos;t drift.
            </p>
            <pre className="border-border bg-card mt-4 overflow-x-auto rounded-xl border px-5 py-4 text-sm leading-relaxed">
              {meta.anatomy}
            </pre>
          </section>
        ) : null}

        {/* ─── Variants ─────────────────────────────────────────── */}
        {meta.variants.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Variants</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              Closed prop unions enforced by <code className="text-foreground font-mono">class-variance-authority</code>.
              See {' '}
              <a
                href={storybook}
                className="text-foreground underline-offset-4 hover:underline"
              >
                Storybook&apos;s Variants story
              </a>
              {' '} for the rendered matrix.
            </p>
            <ul className="border-border mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-xl border bg-border xs:grid-cols-2">
              {meta.variants.map((v) => (
                <li key={v.name} className="bg-card p-4">
                  <div className="font-mono text-sm font-semibold">{v.name}</div>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {v.options.map((opt) => (
                      <li
                        key={opt}
                        className={
                          opt === v.defaultValue
                            ? 'bg-primary/10 border-primary/40 text-primary rounded-lg border px-2 py-0.5 font-mono text-xs'
                            : 'bg-background border-border text-muted-foreground rounded-lg border px-2 py-0.5 font-mono text-xs'
                        }
                      >
                        {opt}
                        {opt === v.defaultValue ? (
                          <span className="ml-1 text-[10px] opacity-70">
                            default
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* ─── Props / API reference ────────────────────────────── */}
        {meta.propsTables.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">API reference</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              Parsed from the type declarations in the source — the same file
              the install writes into your tree, so this table can&apos;t drift
              from the component you get.
            </p>
            {meta.propsTables.map((table) => (
              <div key={table.typeName} className="mt-6">
                <h3 className="font-mono text-sm font-semibold">
                  {table.typeName}
                </h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  {table.extendsElement ? (
                    <>
                      Also accepts every{' '}
                      <code className="text-foreground font-mono">
                        &lt;{table.extendsElement}&gt;
                      </code>{' '}
                      attribute.{' '}
                    </>
                  ) : null}
                  {table.extendsComponent ? (
                    <>
                      Also accepts every prop of{' '}
                      <a
                        href={`https://base-ui.com/react/components/${table.extendsComponent
                          .split('.')[0]
                          .toLowerCase()}`}
                        className="text-foreground font-mono underline-offset-4 hover:underline"
                      >
                        Base UI&apos;s &lt;{table.extendsComponent}&gt;
                      </a>{' '}
                      — behaviour we compose rather than reimplement.{' '}
                    </>
                  ) : null}
                  {table.hasVariantProps
                    ? 'Plus the variant props listed above.'
                    : null}
                  {table.props.length === 0 &&
                  !table.extendsElement &&
                  !table.extendsComponent
                    ? 'No props of its own.'
                    : null}
                </p>
                {table.props.length > 0 ? (
                  <div className="border-border bg-card mt-3 overflow-x-auto rounded-xl border">
                    <table className="w-full text-sm">
                      <thead className="bg-background/60 text-muted-foreground text-xs uppercase tracking-wider">
                        <tr>
                          <th className="border-border border-b px-4 py-2 text-left font-semibold">
                            Prop
                          </th>
                          <th className="border-border border-b px-4 py-2 text-left font-semibold">
                            Type
                          </th>
                          {table.props.some((p) => p.defaultValue) ? (
                            <th className="border-border border-b px-4 py-2 text-left font-semibold">
                              Default
                            </th>
                          ) : null}
                          <th className="border-border border-b px-4 py-2 text-left font-semibold">
                            Description
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {table.props.map((prop) => (
                          <tr
                            key={prop.name}
                            className="border-border border-b last:border-b-0 align-top"
                          >
                            <td className="px-4 py-2 font-mono text-xs font-semibold whitespace-nowrap">
                              {prop.name}
                              {prop.required ? (
                                <span
                                  className="text-primary ml-1"
                                  title="required"
                                >
                                  *
                                </span>
                              ) : null}
                            </td>
                            <td className="text-muted-foreground px-4 py-2 font-mono text-xs">
                              {prop.type}
                            </td>
                            {table.props.some((p) => p.defaultValue) ? (
                              <td className="px-4 py-2 font-mono text-xs whitespace-nowrap">
                                {prop.defaultValue ? (
                                  <span className="text-foreground">
                                    {prop.defaultValue}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">
                                    —
                                  </span>
                                )}
                              </td>
                            ) : null}
                            <td className="px-4 py-2 text-sm">
                              {prop.description ?? (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ))}
          </section>
        ) : null}

        {/* ─── Skeleton demo ────────────────────────────────────── */}
        {contract?.loading && stories?.preview ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Skeleton</h2>
            <p className="text-muted-foreground mt-2 max-w-prose text-sm">
              Pass{' '}
              <code className="text-foreground font-mono">loading</code> and the
              component renders a shape-matched{' '}
              <code className="text-foreground font-mono">
                &lt;Skeleton /&gt;
              </code>{' '}
              in its own place — same box, so nothing reflows when the data
              lands. Below is the same story with{' '}
              <code className="text-foreground font-mono">loading={'{true}'}</code>.
            </p>
            <div className="mt-4">
              <StoryPreview
                storyId={stories.skeleton ?? stories.preview}
                label={`${item.title} — loading state`}
                args={stories.skeleton ? undefined : 'loading:!true'}
                height={200}
              />
            </div>
            <div className="mt-3">
              <CodeBlock
                label="Usage"
                code={`<${meta.exports[0] ?? item.title} loading={isPending} />`}
              />
            </div>
          </section>
        ) : null}

        {/* ─── Accessibility ────────────────────────────────────── */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Accessibility</h2>
          <p className="text-muted-foreground mt-2 max-w-prose text-sm">
            Every story for this component is rendered headlessly and checked
            with axe-core (wcag2aa, wcag22aa, best-practice, ACT) on every PR.
            That gate has no{' '}
            <code className="text-foreground font-mono">continue-on-error</code>
            , so what ships has zero known violations.
          </p>
          <p className="text-muted-foreground mt-2 max-w-prose text-sm">
            What follows is what static analysis can see. Axe cannot press a
            key and never sees an overlay open, so the operable-without-a-mouse
            claim lives in{' '}
            <Link
              href="#behavior"
              className="text-primary underline-offset-4 hover:underline"
            >
              Behavior
            </Link>{' '}
            instead, where the keyboard path is replayed step by step.
          </p>
          <dl className="border-border mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-xl border bg-border xs:grid-cols-2">
            <MetaCell label="Focus + keyboard behaviour">
              {meta.a11y.baseUi ? (
                <span className="text-sm">
                  Owned by{' '}
                  <a
                    href={`https://base-ui.com/react/components/${meta.a11y.baseUi}`}
                    className="text-foreground font-mono underline-offset-4 hover:underline"
                  >
                    @base-ui/react/{meta.a11y.baseUi}
                  </a>{' '}
                  — focus trapping, dismissal and typeahead come from the
                  headless primitive, not from us.
                </span>
              ) : (
                <span className="text-muted-foreground text-sm">
                  Native element semantics — no interaction layer to get wrong.
                </span>
              )}
            </MetaCell>
            <MetaCell label="Focus ring (WCAG 2.2 SC 2.4.13)">
              <span className="text-sm">
                {meta.a11y.hasFocusRing
                  ? 'Drawn by the component\'s own focus-visible classes, so it holds with or without the opt-in preflight.'
                  : 'Not focusable — no focus indicator required.'}
              </span>
            </MetaCell>
            <MetaCell label="Reduced motion">
              <span className="text-sm">
                {meta.a11y.respectsReducedMotion
                  ? 'Animation is gated on prefers-reduced-motion.'
                  : 'No animation to gate.'}
              </span>
            </MetaCell>
            <MetaCell label="ARIA in the source">
              {meta.a11y.ariaAttributes.length > 0 ||
              meta.a11y.roles.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {meta.a11y.roles.map((role) => (
                    <li key={role}>
                      <code className="bg-background border-border rounded-lg border px-2 py-0.5 font-mono text-xs">
                        role=&quot;{role}&quot;
                      </code>
                    </li>
                  ))}
                  {meta.a11y.ariaAttributes.map((attr) => (
                    <li key={attr}>
                      <code className="bg-background border-border rounded-lg border px-2 py-0.5 font-mono text-xs">
                        {attr}
                      </code>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted-foreground text-sm">
                  None — semantics come from the element or the Base UI
                  primitive rather than hand-written ARIA.
                </span>
              )}
            </MetaCell>
          </dl>
        </section>

        {/* ─── More examples ────────────────────────────────────── */}
        {examples.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Examples</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              {examples.length} more state{examples.length === 1 ? '' : 's'} from
              the same story file.
            </p>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {examples.map((id) => (
                <StoryPreview
                  key={id}
                  storyId={id}
                  label={id.split('--')[1].replace(/-/g, ' ')}
                  height={240}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* ─── Rule compliance ──────────────────────────────────── */}
        {meta.rRules.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">R-rule compliance</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              Every primitive in @interlace/ui models to the portable 26-rule
              floor enforced by the{' '}
              <code className="text-foreground font-mono">
                componentApi
              </code>{' '}
              ESLint preset. The cells below pin exactly where each rule
              applies in this file.
            </p>
            <div className="border-border bg-card mt-4 overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-background/60 text-muted-foreground text-xs uppercase tracking-wider">
                  <tr>
                    <th className="border-border border-b px-4 py-2 text-left font-semibold">
                      Rule
                    </th>
                    <th className="border-border border-b px-4 py-2 text-left font-semibold">
                      Concept
                    </th>
                    <th className="border-border border-b px-4 py-2 text-left font-semibold">
                      Where
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {meta.rRules.map((r) => (
                    <tr key={r.rule} className="border-border border-b last:border-b-0">
                      <td className="px-4 py-2 font-mono text-xs font-semibold">
                        {r.rule}
                      </td>
                      <td className="px-4 py-2">{r.concept}</td>
                      <td className="text-muted-foreground px-4 py-2 font-mono text-xs">
                        {r.location}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {/* ─── Min-viewport contract ────────────────────────────── */}
        {contract?.minViewport != null ? (
          <section id="min-viewport" className="mt-12 scroll-mt-20">
            <h2 className="text-xl font-semibold">Minimum viewport</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              This primitive declares{' '}
              <code className="text-foreground font-mono">
                MIN_VIEWPORT = {contract.minViewport}
              </code>{' '}
              CSS px (DESIGN_PRINCIPLES #14). When mounted in a container
              narrower than this, the preflight contract draws a dev-mode
              outline so the regression is visible during local development.
            </p>
            <div className="border-border bg-card mt-4 rounded-xl border p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                Opt-in to the dev-mode warning
              </div>
              <pre className="mt-2 overflow-x-auto font-mono text-xs">
                {'<body data-interlace-dev>...</body>'}
              </pre>
              <p className="text-muted-foreground mt-3 text-xs">
                Add the <code className="text-foreground">data-interlace-dev</code>{' '}
                attribute to the body in <em>development</em> builds only —
                preflight then outlines any primitive whose container is below
                its declared <code className="text-foreground">data-min-viewport</code>.
              </p>
            </div>
          </section>
        ) : null}

        {/* ─── Dependencies ──────────────────────────────────────── */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Dependencies</h2>
          <dl className="border-border mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-xl border bg-border xs:grid-cols-2">
            <MetaCell label="Base UI primitive">
              {meta.baseUiImport ? (
                <a
                  href={`https://base-ui.com/react/components/${meta.baseUiImport}`}
                  className="text-foreground font-mono text-sm underline-offset-4 hover:underline"
                >
                  @base-ui/react/{meta.baseUiImport}
                </a>
              ) : (
                <span className="text-muted-foreground text-sm">
                  Native / no Base UI dependency
                </span>
              )}
            </MetaCell>
            <MetaCell label="Lucide icons">
              {meta.lucideIcons.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {meta.lucideIcons.map((icon) => (
                    <li key={icon}>
                      <code className="bg-background border-border rounded-lg border px-2 py-0.5 font-mono text-xs">
                        {icon}
                      </code>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted-foreground text-sm">none</span>
              )}
            </MetaCell>
            <MetaCell label="NPM dependencies">
              {item.dependencies && item.dependencies.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {item.dependencies.map((d) => (
                    <li key={d}>
                      <code className="bg-background border-border rounded-lg border px-2 py-0.5 font-mono text-xs">
                        {d}
                      </code>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted-foreground text-sm">none</span>
              )}
            </MetaCell>
            <MetaCell label="Registry dependencies">
              {item.registryDependencies &&
              item.registryDependencies.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {item.registryDependencies.map((ref) => {
                    const dep = refToName(ref);
                    return (
                      <li key={ref}>
                        {dep ? (
                          <Link
                            href={`/c/${dep}`}
                            className="bg-background border-border hover:border-primary/60 rounded-lg border px-2 py-0.5 font-mono text-xs"
                          >
                            @interlace/{dep}
                          </Link>
                        ) : (
                          <a
                            href={ref}
                            className="bg-background border-border rounded-lg border px-2 py-0.5 font-mono text-xs"
                          >
                            {ref}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <span className="text-muted-foreground text-sm">none</span>
              )}
            </MetaCell>
          </dl>
        </section>

        {/* ─── Source ───────────────────────────────────────────── */}
        {file ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Source</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              The full implementation —{' '}
              <code className="text-foreground font-mono">{file.target}</code>{' '}
              once installed.
            </p>
            <SourceViewer
              source={file.content}
              githubUrl={sourcePath ? githubSourceUrl(sourcePath) : undefined}
            />
          </section>
        ) : cssVars ? (
          <section className="mt-12">
            <h2 className="text-xl font-semibold">Variables</h2>
            <p className="text-muted-foreground mt-2 text-sm">
              What the shadcn CLI writes into your global stylesheet&apos;s{' '}
              <code className="text-foreground font-mono">:root</code> and{' '}
              <code className="text-foreground font-mono">.dark</code>.
            </p>
            <SourceViewer
              source={Object.entries(cssVars)
                .map(
                  ([mode, vars]) =>
                    `${mode === 'dark' ? '.dark' : ':root'} {\n${Object.entries(vars)
                      .map(([k, v]) => `  --${k}: ${v};`)
                      .join('\n')}\n}`,
                )
                .join('\n\n')}
            />
          </section>
        ) : null}

        {/* ─── JSON endpoint ─────────────────────────────────────── */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Registry JSON</h2>
          <p className="text-muted-foreground mt-2 text-sm">
            The raw registry record — what the shadcn CLI fetches.
          </p>
          <div className="mt-4">
            <a
              href={`/r/${item.name}.json`}
              className="border-border bg-card hover:border-primary/60 inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-sm transition-colors"
            >
              /r/{item.name}.json
              <span aria-hidden>↗</span>
            </a>
          </div>
        </section>

        <footer className="border-border mt-16 border-t pt-8 text-sm">
          {sourcePath ? (
            <p className="text-muted-foreground">
              Source of truth:{' '}
              <a
                href={githubSourceUrl(sourcePath)}
                className="text-foreground underline-offset-4 hover:underline"
              >
                {sourcePath}
              </a>
            </p>
          ) : (
            <p className="text-muted-foreground">
              A meta-item: it ships no file of its own, only the registry
              dependencies listed above.
            </p>
          )}
        </footer>
      </main>
    </div>
  );
}

function CodeBlock({ label, code }: { label: string; code: string }) {
  return (
    <div className="border-border bg-card overflow-hidden rounded-xl border">
      <div className="text-muted-foreground border-border border-b px-4 py-2 text-xs font-medium">
        {label}
      </div>
      <pre className="overflow-x-auto px-4 py-3">
        <code className="font-mono text-sm">{code}</code>
      </pre>
    </div>
  );
}

function MetaCell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card p-4">
      <dt className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
        {label}
      </dt>
      <dd className="mt-2">{children}</dd>
    </div>
  );
}
