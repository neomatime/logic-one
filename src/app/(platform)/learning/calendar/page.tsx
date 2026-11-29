import type { Metadata } from "next";
import { TrainingCalendar } from "@/features/learning/components/training-calendar";

export const metadata: Metadata = { title: "Training Calendar" };

export default function Page() {
  return <TrainingCalendar />;
}
