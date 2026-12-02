import type { Metadata } from "next";
import { DashboardDetail } from "@/features/intelligence/components/dashboard-detail";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Page({ params }: { params: Promise<{ dashboardId: string }> }) {
  const { dashboardId } = await params;
  return <DashboardDetail id={dashboardId} />;
}
