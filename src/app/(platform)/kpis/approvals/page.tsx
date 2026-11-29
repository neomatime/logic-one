import type { Metadata } from "next";
import { ApprovalsPage } from "@/features/kpis/components/kpi-pages";

export const metadata: Metadata = { title: "KPI Approvals" };

export default function Page() {
  return <ApprovalsPage />;
}
