import type { Metadata } from "next";
import { LearningLibrary } from "@/features/learning/components/learning-library";

export const metadata: Metadata = { title: "Learning Library" };

export default function Page() {
  return <LearningLibrary />;
}
