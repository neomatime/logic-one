"use client";

import { Award, BarChart3, Download, GraduationCap, Layers, MoreHorizontal, ShieldCheck, Star, Trash2, TrendingUp, Users } from "lucide-react";
import { MetricCard, ReportChart, SegmentDonut, SegmentLegend } from "@/components/charts/charts";
import { SectionCard } from "@/components/common/section";
import { QueryBoundary } from "@/components/common/states";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { acknowledgementRate } from "@/features/compliance/services/selectors";
import { competenceContext, summariseCourse } from "@/features/learning/services/selectors";
import { useAcknowledgements, useAppMutation, usePolicies, useSavedReports } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { average, downloadTextFile, toCsv } from "@/lib/utils";
import type { ReportKind, SavedReport } from "@/types/domain";
import { usePerformanceBundle } from "../hooks/use-performance-bundle";
import { focusAreaScores, learningCompetence, planProgress, teamMetrics, trendSeries, type PerformanceBundle } from "../services/metrics";
import { PerformanceShell, usePeriod } from "./performance-shell";
import { KeyInsight } from "./shared";

const LIBRARY: { kind: ReportKind; label: string; icon: typeof BarChart3 }[] = [
  { kind: "performance", label: "Performance Report", icon: BarChart3 },
  { kind: "learning", label: "Learning Report", icon: GraduationCap },
  { kind: "compliance", label: "Compliance Report", icon: ShieldCheck },
  { kind: "certification", label: "Certification Report", icon: Award },
  { kind: "development", label: "Development Report", icon: Users },
];

type Extra = { policies: ReturnType<typeof usePolicies>["data"]; acks: ReturnType<typeof useAcknowledgements>["data"] };

/** Builds report rows from the live records. Every report is reproducible from data. */
function buildReport(kind: ReportKind, b: PerformanceBundle, extra: Extra) {
  const name = (id: string) => { const u = b.users.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : id; };
  switch (kind) {
    case "performance":
      return teamMetrics(b).scores.map((s) => ({ Employee: name(s.user.id), "Overall %": Math.round(s.overall), "KPI %": Math.round(s.kpi), "Learning %": Math.round(s.learning), "Compliance %": Math.round(s.compliance) }));
    case "learning":
      return b.assignments.map((a) => {
        const course = b.courses.find((c) => c.id === a.courseId);
        const s = course ? summariseCourse(course, b.progress.find((p) => p.userId === a.userId && p.courseId === a.courseId), competenceContext(a.userId, course, learningCompetence(b))) : undefined;
        return { Employee: name(a.userId), Course: course?.title ?? a.courseId, Required: a.required ? "yes" : "no", "Due date": formatDate(a.dueDate, "yyyy-MM-dd"), "Progress %": s?.percent ?? 0, Status: s?.status ?? "" };
      });
    case "compliance":
      return (extra.policies ?? []).filter((p) => p.status === "active").map((p) => ({ Policy: p.title, Code: p.code, Domain: p.domain, "Acknowledged %": Math.round(acknowledgementRate(p, extra.acks ?? [], b.users)) }));
    case "certification":
      return b.certifications.map((c) => ({ Employee: name(c.userId), Certification: c.name, Issuer: c.issuer, Issued: formatDate(c.issuedAt, "yyyy-MM-dd"), Expires: formatDate(c.expiresAt, "yyyy-MM-dd"), Source: c.source }));
    case "development":
      return b.training.map((t) => ({ Employee: name(t.userId), Programme: t.programme, Provider: t.provider, Type: t.type, "Progress %": t.progress, Status: t.status, "Target completion": formatDate(t.targetCompletion, "yyyy-MM-dd"), Cost: t.cost, "Plan progress %": (() => { const plan = b.plans.find((p) => p.userId === t.userId); return plan ? Math.round(planProgress(plan)) : ""; })() }));
  }
}

export function PerformanceReports() {
  const { queries, bundle } = usePerformanceBundle();
  const { period } = usePeriod();
  const saved = useSavedReports();
  const policies = usePolicies();
  const acks = useAcknowledgements();
  const periodLabel = period === "30d" ? "Last 30 days" : "Last 12 months";

  const generate = useAppMutation({
    mutationFn: async (v: { kind: ReportKind; name: string; existing?: SavedReport }) => {
      const rows = buildReport(v.kind, bundle!, { policies: policies.data, acks: acks.data });
      downloadTextFile(`logic-one-${v.kind}-report-${formatDate(new Date(), "yyyy-MM-dd")}.csv`, toCsv(rows));
      return v.existing ? repositories.performance.updateSavedReport(v.existing.id, { generatedAt: new Date().toISOString(), period: periodLabel }) : repositories.performance.saveReport({ name: v.name, kind: v.kind, period: periodLabel });
    },
    invalidate: ["performance"],
    success: "Report generated and downloaded",
  });
  const star = useAppMutation({ mutationFn: (r: SavedReport) => repositories.performance.updateSavedReport(r.id, { starred: !r.starred }), invalidate: ["performance"] });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.performance.deleteSavedReport(id), invalidate: ["performance"], success: "Report removed from history" });

  return (
    <PerformanceShell description="Track individual development, external learning and professional growth across the team.">
      <QueryBoundary queries={[...queries, saved, policies, acks]}>
        {() => {
          const b = bundle!;
          const m = teamMetrics(b);
          const monthlyPerf = trendSeries(b.snapshots, "month", "overall", m.overall);
          const monthlyComp = trendSeries(b.snapshots, "month", "compliance", m.compliance);
          const chart = monthlyPerf.map((p, i) => ({ label: p.label, performance: p.value, compliance: monthlyComp[i]?.value ?? 0 }));
          const focus = [
            { label: "Learning & Development", value: m.learningCompletion },
            { label: "Compliance", value: m.compliance },
            { label: "Individual Development", value: average(b.plans.filter((p) => p.status === "active").map(planProgress)) },
            { label: "Certifications", value: m.certificationCompletion },
            { label: "Capability Growth", value: focusAreaScores(b.kpis).find((f) => f.label === "Capability Growth")?.value ?? 0 },
          ];
          const starred = [...saved.data!].sort((a, z) => Number(z.starred) - Number(a.starred)).slice(0, 4);
          const recent = saved.data!.filter((r) => r.generatedAt).sort((a, z) => (z.generatedAt ?? "").localeCompare(a.generatedAt ?? "")).slice(0, 4);
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <MetricCard icon={GraduationCap} value={`${Math.round(m.developmentAdherence)}%`} label="Development Plan Adherence" />
                <MetricCard icon={Award} value={`${Math.round(m.certificationCompletion)}%`} label="Certification Completion" footer={<span className="text-xs text-slate">Average certification progress</span>} />
                <MetricCard icon={Layers} value={String(m.activeExternalPlans)} label="Active External Learning Plans" />
                <MetricCard icon={BarChart3} value={`${Math.round(m.overall)}%`} label="Overall Performance" />
                <MetricCard icon={ShieldCheck} value={`${Math.round(m.compliance)}%`} label="Compliance Adherence" />
              </div>
              <div className="grid gap-5 xl:grid-cols-3">
                <SectionCard title="Performance Overview Report" description="A consolidated view of learning, development and compliance performance.">
                  <ReportChart data={chart} />
                </SectionCard>
                <SectionCard title="Performance by Focus Area" description="Average achievement across key areas.">
                  <div className="flex flex-col items-center gap-6 sm:flex-row">
                    <SegmentDonut segments={focus} centre={`${Math.round(average(focus.map((f) => f.value)))}%`} caption="Overall" size={156} />
                    <SegmentLegend items={focus} />
                  </div>
                </SectionCard>
                <SectionCard title="Key Insights">
                  <ul className="divide-y divide-line">
                    <KeyInsight icon={TrendingUp} title={`Overall performance at ${Math.round(m.overall)}%`} body={`Up from ${Math.round(monthlyPerf[0]?.value ?? 0)}% at the start of the 12-month period.`} />
                    <KeyInsight icon={ShieldCheck} title={`Compliance at ${Math.round(m.compliance)}%`} body="Share of obligations completed or not yet overdue." />
                    <KeyInsight icon={GraduationCap} title={`${m.activeExternalPlans} active external programmes`} body={`${m.academicProgrammes} academic and ${m.certificationsInProgress} certification tracks in progress.`} />
                  </ul>
                </SectionCard>
              </div>
              <div className="grid gap-5 xl:grid-cols-3">
                <SectionCard title="Report Library" description="Generate standard reports from current data (CSV).">
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5 xl:grid-cols-3 2xl:grid-cols-5">
                    {LIBRARY.map(({ kind, label, icon: Icon }) => (
                      <li key={kind}>
                        <button
                          type="button"
                          disabled={generate.isPending}
                          onClick={() => generate.mutate({ kind, name: label })}
                          className="flex h-full w-full flex-col items-center gap-2 bg-mist-soft px-2 py-4 text-center text-[13px] text-navy transition-colors hover:bg-mist disabled:opacity-60"
                        >
                          <Icon className="size-7 text-teal-strong" strokeWidth={1.3} aria-hidden />
                          {label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
                <SectionCard title="Saved Reports" description="Your frequently used and bookmarked reports.">
                  <ul className="divide-y divide-line">
                    {starred.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                        <button type="button" onClick={() => star.mutate(r)} aria-label={r.starred ? `Unstar ${r.name}` : `Star ${r.name}`} aria-pressed={r.starred}>
                          <Star className={r.starred ? "size-4 fill-teal-strong text-teal-strong" : "size-4 text-steel"} />
                        </button>
                        <span className="flex-1 text-navy">{r.name}</span>
                        <span className="text-xs text-slate">{r.period}</span>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="p-1 hover:bg-line-soft" aria-label={`Actions for ${r.name}`}><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onSelect={() => generate.mutate({ kind: r.kind, name: r.name, existing: r })}><Download /> Generate now</DropdownMenuItem>
                            <DropdownMenuItem destructive onSelect={() => remove.mutate(r.id)}><Trash2 /> Remove</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
                <SectionCard title="Recent Reports" description="Recently generated reports and exports.">
                  <ul className="divide-y divide-line">
                    {recent.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                        <span className="flex-1 text-navy">{r.name}</span>
                        <span className="text-xs text-slate">{formatDate(r.generatedAt)}</span>
                        <button type="button" aria-label={`Download ${r.name}`} className="p-1 text-navy hover:text-teal-strong" onClick={() => generate.mutate({ kind: r.kind, name: r.name, existing: r })}>
                          <Download className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              </div>
            </div>
          );
        }}
      </QueryBoundary>
    </PerformanceShell>
  );
}
