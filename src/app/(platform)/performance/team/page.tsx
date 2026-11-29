import type { Metadata } from "next";
import { TeamPerformance } from "@/features/performance/team/components/team-performance";

export const metadata: Metadata = { title: "Team Performance" };

export default function TeamPerformancePage() {
  return <TeamPerformance />;
}
