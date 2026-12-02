import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { JourneyPage } from "@/features/my-journey/components/journey-page";

export const metadata: Metadata = { title: "My Journey" };

export default function MyJourneyRoute() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <JourneyPage />
    </Suspense>
  );
}
