import type { Metadata } from "next";
import { SourceDetail } from "@/features/intelligence/components/sources-page";

export const metadata: Metadata = { title: "Data source" };

export default async function Page({ params }: { params: Promise<{ sourceId: string }> }) {
  const { sourceId } = await params;
  return <SourceDetail id={sourceId} />;
}
