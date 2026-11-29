import { ExploreLayout } from "@/components/explore/explore-layout";

/** Explore Organisation: a separate corporate experience with its own header (no Workspace sidebar). */
export default function ExploreRootLayout({ children }: { children: React.ReactNode }) {
  return <ExploreLayout>{children}</ExploreLayout>;
}
