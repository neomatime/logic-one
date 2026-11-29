import type { Metadata } from "next";
import { AwardDetail } from "@/features/explore/awards/awards-pages";

export const metadata: Metadata = { title: "Award" };

export default async function Page({ params }: { params: Promise<{ awardId: string }> }) {
  const { awardId } = await params;
  return <AwardDetail awardId={awardId} />;
}
