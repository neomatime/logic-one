import { PageTransition } from "@/components/animations/page-transition";

/** Re-mounts on navigation so each page fades in while the shell stays stable. */
export default function PlatformTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
