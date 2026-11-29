import type { Metadata } from "next";
import { TeamKpisPage } from "@/features/kpis/components/kpi-pages";

export const metadata: Metadata = { title: "Team KPIs" };

export default function Page() {
  return <TeamKpisPage />;
}
