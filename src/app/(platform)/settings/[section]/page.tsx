import type { Metadata } from "next";
import { SettingsSection } from "@/features/settings/components/settings-sections";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <SettingsSection section={section} />;
}
