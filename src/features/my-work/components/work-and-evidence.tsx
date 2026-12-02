"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { KpiShell } from "@/features/kpis/components/kpi-shell";
import { TaskPlanner } from "./task-planner";
import { WorkHistory } from "./work-history";
import { WorkLog } from "./work-log";

const TABS = [
  { label: "Planner", value: "planner" },
  { label: "Work Log", value: "log" },
  { label: "Work History", value: "history" },
] as const;

type Tab = (typeof TABS)[number]["value"];

/**
 * Work records that support KPI agreements: manager-assigned commitments, the work log and
 * history. Moved here from My Work; the records themselves are unchanged. Achievements now
 * live in My Journey.
 */
export function WorkAndEvidence() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("tab");
  const tab: Tab = TABS.some((t) => t.value === raw) ? (raw as Tab) : "planner";
  return (
    <KpiShell>
      <div className="space-y-4">
        <p className="flex items-start gap-2 text-[13px] text-slate">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
          <span>
            The work and evidence behind your KPI agreements. Managers only see what you link to your agreement, documented blockers and summaries you submit — never personal notes. Activity counts are never used as a performance score. Achievements now live in{" "}
            <Link href="/my-journey?tab=achievements" className="text-teal-strong underline underline-offset-2">My Journey</Link>.
          </span>
        </p>
        <div className="border-b border-line">
          <AnimatedTabs label="Work & evidence sections" items={TABS.map((t) => ({ label: t.label, value: t.value }))} active={tab} onChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })} />
        </div>
        <div role="tabpanel" aria-label={TABS.find((t) => t.value === tab)?.label}>
          {tab === "planner" ? <TaskPlanner /> : tab === "log" ? <WorkLog /> : <WorkHistory />}
        </div>
      </div>
    </KpiShell>
  );
}
