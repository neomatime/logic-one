"use client";

import { ShieldCheck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { PageHero } from "@/components/layout/page-hero";
import { Achievements } from "./achievements";
import { TaskPlanner } from "./task-planner";
import { WorkHistory } from "./work-history";
import { WorkLog } from "./work-log";

const TABS = [
  { label: "My Planner", value: "planner" },
  { label: "Work Log", value: "log" },
  { label: "My Achievements", value: "achievements" },
  { label: "Work History", value: "history" },
] as const;

type Tab = (typeof TABS)[number]["value"];

/** Employee-owned workspace. Autonomy with accountability: your work, your progress, your evidence. */
export function MyWorkDashboard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: Tab = TABS.some((t) => t.value === raw) ? (raw as Tab) : "planner";
  return (
    <div className="space-y-5">
      <PageHero title="My Work" description="Plan your work, record what you deliver and keep the evidence that supports your performance reviews." />
      <p className="flex items-start gap-2 text-[13px] text-slate">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
        Your workspace. Managers only see what you link to your KPI agreement, documented blockers and summaries you submit — never personal notes. Activity counts are never used as a performance score.
      </p>
      <div className="border-b border-line">
        <AnimatedTabs label="My Work sections" items={TABS.map((t) => ({ label: t.label, value: t.value }))} active={tab} onChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })} />
      </div>
      <div role="tabpanel" aria-label={TABS.find((t) => t.value === tab)?.label}>
        {tab === "planner" ? <TaskPlanner /> : tab === "log" ? <WorkLog /> : tab === "achievements" ? <Achievements /> : <WorkHistory />}
      </div>
    </div>
  );
}
