import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { MyWorkDashboard } from "@/features/my-work/components/my-work-dashboard";

export const metadata: Metadata = { title: "My Work" };

export default function MyWorkPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyWorkDashboard />
    </Suspense>
  );
}
