import { Suspense } from "react";
import type { Metadata } from "next";
import { PackageView } from "@/components/package-view";

export const metadata: Metadata = { title: "Package" };

export default function Page() {
  return (
    <Suspense>
      <PackageView />
    </Suspense>
  );
}
