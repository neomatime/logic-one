import type { Metadata } from "next";
import { DataLibraryPage } from "@/features/intelligence/components/data-library";

export const metadata: Metadata = { title: "Data Library" };

export default function Page() {
  return <DataLibraryPage />;
}
