import type { Metadata } from "next";
import { DatasetDetail } from "@/features/intelligence/components/dataset-detail";

export const metadata: Metadata = { title: "Dataset" };

export default async function Page({ params }: { params: Promise<{ datasetId: string }> }) {
  const { datasetId } = await params;
  return <DatasetDetail id={datasetId} />;
}
