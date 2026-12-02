import type { Metadata } from "next";
import { HubLayout } from "@/components/intelligence/hub-layout";

export const metadata: Metadata = { title: { template: "%s · Intelligence Hub · LOGIC ONE", default: "Intelligence Hub · LOGIC ONE" } };

/** Intelligence Hub: a separate workspace with its own header and horizontal navigation (no sidebar). */
export default function IntelligenceRootLayout({ children }: { children: React.ReactNode }) {
  return <HubLayout>{children}</HubLayout>;
}
