import type { Metadata } from "next";
import { VacancyDetail } from "@/features/explore/careers/careers-pages";

export const metadata: Metadata = { title: "Vacancy" };

export default async function Page({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  return <VacancyDetail jobId={jobId} />;
}
