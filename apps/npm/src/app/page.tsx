import Link from "next/link";
import { Suspense } from "react";
import { GradientMesh } from "@interlace/ui/effects/gradient-mesh";
import { Stack } from "@interlace/ui/stack";
import { Typography } from "@interlace/ui/typography";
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
