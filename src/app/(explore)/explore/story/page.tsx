import type { Metadata } from "next";
import { StoryPage } from "@/features/explore/organisation/story-page";

export const metadata: Metadata = { title: "Our Story" };

export default function Page() {
  return <StoryPage />;
}
