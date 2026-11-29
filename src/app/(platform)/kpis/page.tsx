import type { Metadata } from "next";
import { MyKpisPage } from "@/features/kpis/components/kpi-pages";

export const metadata: Metadata = { title: "My KPIs" };

export default function Page() {
  return <MyKpisPage />;
}
