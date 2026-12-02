import type { Metadata } from "next";
import { InsightsPage } from "@/features/intelligence/components/insights-page";

export const metadata: Metadata = { title: "Business Insights" };

export default function Page() {
  return <InsightsPage />;
}
