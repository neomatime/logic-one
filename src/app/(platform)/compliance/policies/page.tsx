import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { PoliciesPage } from "@/features/compliance/components/policies-page";

export const metadata: Metadata = { title: "Policies & Controls" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PoliciesPage />
    </Suspense>
  );
}
