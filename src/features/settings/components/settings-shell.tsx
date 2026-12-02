"use client";

import { Lock } from "lucide-react";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { EmptyState } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { canAccessSettings } from "@/components/layout/navigation";
import { usePermissions } from "@/hooks/use-data";

export const SETTINGS_SECTIONS = [
  { label: "General", href: "/settings" },
  { label: "People & Access", href: "/settings/people" },
  { label: "Organisation Structure", href: "/settings/structure" },
  { label: "Branding", href: "/settings/branding" },
  { label: "Explore Hub", href: "/settings/hub" },
  { label: "Documents", href: "/settings/documents" },
  { label: "Learning", href: "/settings/learning" },
  { label: "Performance", href: "/settings/performance" },
  { label: "Compliance", href: "/settings/compliance" },
  { label: "Notifications", href: "/settings/notifications" },
  { label: "Integrations", href: "/settings/integrations" },
  { label: "Audit & Security", href: "/settings/security" },
];

/** Settings pages. Organisation-wide sections need the demo settings permission; Notifications is personal. */
export function SettingsShell({ children, personal }: { children: React.ReactNode; personal?: boolean }) {
  const { can, loading } = usePermissions();
  const allowed = personal || canAccessSettings(can);
  return (
    <div className="space-y-5">
      <PageHero title="Settings" description="Manage your organisation, users, learning, performance, compliance and system preferences." />
      <div className="border-b border-line">
        <AnimatedTabs label="Settings sections" items={SETTINGS_SECTIONS} />
      </div>
      {loading ? null : allowed ? (
        children
      ) : (
        <div className="border border-line bg-white">
          <EmptyState icon={Lock} title="Administrator access required" description="Your demo role cannot change organisation settings. Switch role from the profile menu to explore this area." />
        </div>
      )}
    </div>
  );
}

export function SettingsPanel({ title, description, icon: Icon, children, action }: { title: string; description?: string; icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section aria-label={title} className="border border-line bg-white">
      <header className="flex items-start gap-4 px-5 pt-5 pb-4">
        {Icon ? <Icon className="mt-0.5 size-8 shrink-0 text-teal" strokeWidth={1.3} /> : null}
        <div className="flex-1">
          <h2 className="text-[19px] text-navy">{title}</h2>
          {description ? <p className="text-[13px] text-slate">{description}</p> : null}
        </div>
        {action}
      </header>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}
