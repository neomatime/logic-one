import type { Metadata } from "next";
import { CompliancePerformance } from "@/features/performance/components/performance-tabs";

export const metadata: Metadata = { title: "Compliance Performance" };

export default function Page() {
  return <CompliancePerformance />;
}
