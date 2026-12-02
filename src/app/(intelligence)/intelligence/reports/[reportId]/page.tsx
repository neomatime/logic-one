import type { Metadata } from "next";
import { ReportDetail } from "@/features/intelligence/components/report-detail";

export const metadata: Metadata = { title: "Report" };

export default async function Page({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  return <ReportDetail id={reportId} />;
}
