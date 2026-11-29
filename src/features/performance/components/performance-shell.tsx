"use client";

import { CalendarDays, Download } from "lucide-react";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form-controls";
import { formatDate } from "@/lib/dates";
import { downloadTextFile, toCsv } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { usePerformanceBundle } from "../hooks/use-performance-bundle";
import { teamMetrics } from "../services/metrics";

export const PERFORMANCE_TABS = [
  { label: "Overview", href: "/performance" },
  { label: "Learning and Performance", href: "/performance/learning" },
  { label: "Compliance Performance", href: "/performance/compliance" },
  { label: "Individual Development", href: "/performance/individual-development" },
  { label: "Team Performance", href: "/performance/team" },
  { label: "Reports", href: "/performance/reports" },
];

export function usePeriod() {
  const period = useUiStore((s) => s.performancePeriod);
  return { period, granularity: period === "30d" ? ("week" as const) : ("month" as const), label: period === "30d" ? "previous 30 days" : "previous 12 months" };
}

export function PerformanceShell({ children, description, ownFilters }: { children: React.ReactNode; description?: string; ownFilters?: boolean }) {
  const period = useUiStore((s) => s.performancePeriod);
  const setPeriod = useUiStore((s) => s.setPerformancePeriod);
  const { bundle } = usePerformanceBundle();

  const exportReport = () => {
    if (!bundle) return;
    const m = teamMetrics(bundle);
    downloadTextFile(
      `logic-one-performance-${period}-${formatDate(new Date(), "yyyy-MM-dd")}.csv`,
      toCsv(
        m.scores.map((s) => ({
          Employee: `${s.user.firstName} ${s.user.lastName}`,
          Role: s.user.jobTitle,
          "Overall %": Math.round(s.overall),
          "KPI achievement %": Math.round(s.kpi),
          "Learning %": Math.round(s.learning),
          "Compliance %": Math.round(s.compliance),
          "Development plan %": Math.round(s.development),
        })),
      ),
    );
  };

  return (
    <div className="space-y-5">
      <PageHero title="Performance" description={description ?? "Track progress, measure impact and see how we are performing across learning, compliance and enablement."} />
      <div className="flex flex-col gap-3 border-b border-line xl:flex-row xl:items-end xl:justify-between">
        <AnimatedTabs label="Performance sections" items={PERFORMANCE_TABS} />
        {ownFilters ? null : <div className="flex flex-wrap gap-3 pb-3">
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-navy" aria-hidden />
            <Select aria-label="Reporting period" value={period} onChange={(e) => setPeriod(e.target.value as "30d" | "12m")} className="w-48 [&_button]:pl-9">
              <option value="30d">Last 30 Days</option>
              <option value="12m">Last 12 Months</option>
            </Select>
          </div>
          <Button onClick={exportReport} disabled={!bundle}>
            <Download /> Export Report
          </Button>
        </div>}
      </div>
      {children}
    </div>
  );
}
