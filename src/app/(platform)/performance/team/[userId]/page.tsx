import type { Metadata } from "next";
import { TeamMemberDetail } from "@/features/performance/team/components/team-member-detail";

export const metadata: Metadata = { title: "Team Member" };

export default async function TeamMemberPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <TeamMemberDetail userId={userId} />;
}
