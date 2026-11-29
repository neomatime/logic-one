import type { Metadata } from "next";
import { PerformanceEvidence } from "@/features/kpis/components/performance-evidence";

export const metadata: Metadata = { title: "Performance Evidence" };

export default async function EvidencePage({ params }: { params: Promise<{ agreementId: string }> }) {
  const { agreementId } = await params;
  return <PerformanceEvidence agreementId={agreementId} />;
}
