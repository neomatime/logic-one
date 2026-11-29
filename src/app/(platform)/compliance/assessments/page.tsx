import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { AssessmentsPage } from "@/features/compliance/components/assessments-incidents";

export const metadata: Metadata = { title: "Compliance Assessments" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AssessmentsPage />
    </Suspense>
  );
}
