import type { Metadata } from "next";
import { Suspense } from "react";
import { SchedulesPage } from "@/features/intelligence/components/schedules-page";

export const metadata: Metadata = { title: "Scheduled Reports" };

export default function Page() {
  return (
    <Suspense>
      <SchedulesPage />
    </Suspense>
  );
}
