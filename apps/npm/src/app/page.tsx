import Link from "next/link";
import { Suspense } from "react";
import { GradientMesh } from "@interlace/ui/effects/gradient-mesh";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
import { AuthorSearch } from "@/components/author-view";
import { SearchForm } from "@/components/search-form";
import { QueryRedirect, Showcase } from "@/components/showcase";
import { authorHref, githubHref, packageHref } from "@/lib/params";

export default function Home() {
  return (
    <Stack gap="lg">
      <Suspense>
        <QueryRedirect />
      </Suspense>
      <GradientMesh className="rounded-xl border" intensity={0.5}>
        <Stack gap="md" className="p-6 sm:p-10">
          <Typography variant="h1">npm insights</Typography>
          <Typography tone="muted" className="max-w-prose">
            Downloads from last week to all time, bundle size and release
            cadence for npm packages, side by side. Fetched in your browser from
            public APIs; nothing is stored.
          </Typography>
          <SearchForm />
          <Typography variant="ui-sm" tone="muted">
            Or see everything one npm author maintains:
          </Typography>
          <AuthorSearch />
        </Stack>
      </GradientMesh>
      <Showcase />
      <Stack gap="xs">
        <Typography variant="h3" as="h2">
          More views
        </Typography>
        <ul className="list-disc ps-6">
          <li>
            <Link
              className="underline underline-offset-2"
              href={packageHref("react")}
            >
              One package: react
            </Link>
          </li>
          <li>
            <Link
              className="underline underline-offset-2"
              href={authorHref("sindresorhus")}
            >
              An npm author&apos;s portfolio: sindresorhus
            </Link>
          </li>
          <li>
            <Link
              className="underline underline-offset-2"
              href={githubHref("vercel")}
            >
              A GitHub profile: vercel
            </Link>
          </li>
        </ul>
      </Stack>
    </Stack>
  );
}
