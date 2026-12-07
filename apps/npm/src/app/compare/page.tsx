import { Suspense } from "react";
import type { Metadata } from "next";
import { CompareView } from "@/components/compare-view";

export const metadata: Metadata = { title: "Compare packages" };

export default function Page() {
  return (
    <Suspense>
      <CompareView />
    </Suspense>
  );
}
