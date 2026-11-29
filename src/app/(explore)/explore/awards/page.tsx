import type { Metadata } from "next";
import { AwardsPage } from "@/features/explore/awards/awards-pages";

export const metadata: Metadata = { title: "Awards" };

export default function Page() {
  return <AwardsPage />;
}
