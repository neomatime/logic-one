import type { Metadata } from "next";
import { PersonDetail } from "@/features/explore/people/people-pages";

export const metadata: Metadata = { title: "Profile" };

export default async function Page({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  return <PersonDetail profileId={profileId} />;
}
