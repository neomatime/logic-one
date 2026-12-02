import type { Metadata } from "next";
import { ReportsPage } from "@/features/intelligence/components/reports-page";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return <ReportsPage />;
}
