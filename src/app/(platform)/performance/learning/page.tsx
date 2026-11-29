import type { Metadata } from "next";
import { LearningPerformance } from "@/features/performance/components/performance-tabs";

export const metadata: Metadata = { title: "Learning and Performance" };

export default function Page() {
  return <LearningPerformance />;
}
