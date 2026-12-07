import { Suspense } from "react";
import type { Metadata } from "next";
import { GithubView } from "@/components/github-view";

export const metadata: Metadata = { title: "GitHub" };

export default function Page() {
  return (
    <Suspense>
      <GithubView />
    </Suspense>
  );
}
