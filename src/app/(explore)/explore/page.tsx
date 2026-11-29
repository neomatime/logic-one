import type { Metadata } from "next";
import { ExploreOverview } from "@/features/explore/overview/explore-overview";

export const metadata: Metadata = { title: "Explore" };

export default function ExplorePage() {
  return <ExploreOverview />;
}
