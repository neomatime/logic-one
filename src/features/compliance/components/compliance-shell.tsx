"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/use-data";
import { ObligationDialog } from "./obligation-dialogs";

export const COMPLIANCE_TABS = [
  { label: "Overview", href: "/compliance" },
  { label: "Obligations", href: "/compliance/obligations" },
  { label: "Policies & Controls", href: "/compliance/policies" },
  { label: "Assessments", href: "/compliance/assessments" },
  { label: "Incidents", href: "/compliance/incidents" },
  { label: "Reports", href: "/compliance/reports" },
];

export function ComplianceShell({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  const { can } = usePermissions();
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-5">
      <PageHero title="Compliance" description="Manage obligations, policies, controls and risk to ensure we operate responsibly and meet all regulatory requirements." />
      <div className="flex flex-col gap-3 border-b border-line md:flex-row md:items-end md:justify-between">
        <AnimatedTabs label="Compliance sections" items={COMPLIANCE_TABS} />
        <div className="flex flex-wrap gap-3 pb-3">
          {actions}
          {can("compliance.assign") ? (
            <Button onClick={() => setCreating(true)}>
              <Plus /> New Compliance Item
            </Button>
          ) : null}
        </div>
      </div>
      {children}
      <ObligationDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
