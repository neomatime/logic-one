import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { ComplianceOverview } from "@/features/compliance/components/compliance-overview";

export const metadata: Metadata = { title: "Compliance" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ComplianceOverview />
    </Suspense>
  );
}
