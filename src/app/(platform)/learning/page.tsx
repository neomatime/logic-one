import type { Metadata } from "next";
import { MyLearningPage } from "@/features/learning/components/my-learning";

export const metadata: Metadata = { title: "Learning" };

export default function Page() {
  return <MyLearningPage />;
}
