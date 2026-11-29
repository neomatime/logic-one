import type { Metadata } from "next";
import { AgreementDetail } from "@/features/kpis/components/agreement-detail";

export const metadata: Metadata = { title: "KPI Agreement" };

export default async function AgreementPage({ params }: { params: Promise<{ agreementId: string }> }) {
  const { agreementId } = await params;
  return <AgreementDetail agreementId={agreementId} />;
}
