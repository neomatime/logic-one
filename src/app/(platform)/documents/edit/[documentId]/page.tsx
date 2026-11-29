import type { Metadata } from "next";
import { OfficeEditorPage } from "@/features/documents/components/office-editor";

export const metadata: Metadata = { title: "Edit document" };

export default async function Page({ params }: { params: Promise<{ documentId: string }> }) {
  const { documentId } = await params;
  return <OfficeEditorPage documentId={documentId} />;
}
