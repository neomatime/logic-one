import type { Metadata } from "next";
import { InsightDetail } from "@/features/intelligence/components/insight-detail";

export const metadata: Metadata = { title: "Insight" };

export default async function Page({ params }: { params: Promise<{ insightId: string }> }) {
  const { insightId } = await params;
  return <InsightDetail id={insightId} />;
}
