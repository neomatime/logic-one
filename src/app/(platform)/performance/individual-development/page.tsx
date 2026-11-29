import type { Metadata } from "next";
import { IndividualDevelopment } from "@/features/performance/components/individual-development";

export const metadata: Metadata = { title: "Individual Development" };

export default function Page() {
  return <IndividualDevelopment />;
}
