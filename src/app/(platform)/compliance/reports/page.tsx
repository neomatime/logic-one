import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { ComplianceReports } from "@/features/compliance/components/compliance-reports";

export const metadata: Metadata = { title: "Compliance Reports" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ComplianceReports />
    </Suspense>
  );
}
