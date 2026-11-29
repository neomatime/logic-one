import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { IncidentsPage } from "@/features/compliance/components/assessments-incidents";

export const metadata: Metadata = { title: "Incidents" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <IncidentsPage />
    </Suspense>
  );
}
