import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { ObligationsPage } from "@/features/compliance/components/obligations-page";

export const metadata: Metadata = { title: "Obligations" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ObligationsPage />
    </Suspense>
  );
}
