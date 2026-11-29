import type { Metadata } from "next";
import { CareersPage } from "@/features/explore/careers/careers-pages";

export const metadata: Metadata = { title: "Careers" };

export default function Page() {
  return <CareersPage />;
}
