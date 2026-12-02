import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { WorkAndEvidence } from "@/features/my-work/components/work-and-evidence";

export const metadata: Metadata = { title: "Work & evidence" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkAndEvidence />
    </Suspense>
  );
}
