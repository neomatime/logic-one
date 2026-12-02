import type { Metadata } from "next";
import { OverviewPage } from "@/features/intelligence/components/overview-page";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <OverviewPage />;
}
