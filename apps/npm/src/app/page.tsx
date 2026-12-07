import Link from "next/link";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { SearchForm } from "@/components/search-form";
import { authorHref, compareHref, githubHref, packageHref } from "@/lib/params";

const COMPARISONS = [
  ["react", "vue", "svelte"],
  ["vitest", "jest"],
  ["eslint", "oxlint", "@biomejs/biome"],
  ["express", "fastify", "hono"],
];

export default function Home() {
  return (
    <Stack gap="lg">
      <Stack gap="xs">
        <Typography variant="h1">npm insights</Typography>
        <Typography tone="muted">
          Weekly downloads, bundle size and release cadence for npm packages,
          side by side. Fetched in your browser from public APIs; nothing is
          stored.
        </Typography>
      </Stack>
      <SearchForm />
      <Stack gap="xs">
        <Typography variant="h3" as="h2">
          Example comparisons
        </Typography>
        <ul className="list-disc ps-6">
          {COMPARISONS.map((names) => (
            <li key={names.join()}>
              <Link
                className="underline underline-offset-2"
                href={compareHref(names)}
              >
                {names.join(" vs ")}
              </Link>
            </li>
          ))}
        </ul>
      </Stack>
      <Stack gap="xs">
        <Typography variant="h3" as="h2">
          More views
        </Typography>
        <ul className="list-disc ps-6">
          <li>
            <Link
              className="underline underline-offset-2"
              href={packageHref("oxmutate")}
            >
              One package: oxmutate
            </Link>
          </li>
          <li>
            <Link
              className="underline underline-offset-2"
              href={authorHref("ofriperetz")}
            >
              An npm author&apos;s portfolio: ofriperetz
            </Link>
          </li>
          <li>
            <Link
              className="underline underline-offset-2"
              href={githubHref("ofri-peretz")}
            >
              A GitHub profile: ofri-peretz
            </Link>
          </li>
        </ul>
      </Stack>
    </Stack>
  );
}
