import type { Metadata } from "next";
import { SourcesPage } from "@/features/intelligence/components/sources-page";

export const metadata: Metadata = { title: "Data Sources" };

export default function Page() {
  return <SourcesPage />;
}
