import type { Metadata } from "next";
import { PerformanceReports } from "@/features/performance/components/performance-reports";

export const metadata: Metadata = { title: "Performance Reports" };

export default function Page() {
  return <PerformanceReports />;
}
