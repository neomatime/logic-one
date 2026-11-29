import type { Metadata } from "next";
import { PerformanceOverview } from "@/features/performance/components/performance-overview";

export const metadata: Metadata = { title: "Performance" };

export default function Page() {
  return <PerformanceOverview />;
}
