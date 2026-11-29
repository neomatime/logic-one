import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading/page-skeleton";
import { DocumentsExplorer } from "@/features/documents/components/documents-explorer";

export const metadata: Metadata = { title: "Documents" };

export default async function FolderPage({ params }: { params: Promise<{ folderId: string }> }) {
  const { folderId } = await params;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DocumentsExplorer key={folderId} folderId={folderId} />
    </Suspense>
  );
}
