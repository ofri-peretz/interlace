import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthorView } from "@/components/author-view";

export const metadata: Metadata = { title: "Author" };

export default function Page() {
  return (
    <Suspense>
      <AuthorView />
    </Suspense>
  );
}
