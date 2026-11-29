import { PageTransition } from "@/components/animations/page-transition";

export default function ExploreTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
