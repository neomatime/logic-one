import type { Metadata } from "next";
import { KpiHistoryPage } from "@/features/kpis/components/kpi-pages";

export const metadata: Metadata = { title: "KPI History" };

export default function Page() {
  return <KpiHistoryPage />;
}
