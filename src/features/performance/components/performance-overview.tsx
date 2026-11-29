"use client";

import { AlertTriangle, ArrowRight, BarChart3, GraduationCap, ShieldCheck, Target, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { MetricCard, SegmentDonut, SegmentLegend, TrendChart } from "@/components/charts/charts";
import { SectionCard } from "@/components/common/section";
import { QueryBoundary } from "@/components/common/states";
import { Badge } from "@/components/ui/display";
import { agreementScore, currentAgreements, STATUS_LABEL, STATUS_TONE } from "@/features/kpis/services/kpi-logic";
import { openObligations } from "@/features/compliance/services/selectors";
import { useCurrentUser } from "@/hooks/use-data";
import { average } from "@/lib/utils";
import { usePerformanceBundle } from "../hooks/use-performance-bundle";
import { focusAreaScores, previousValue, teamMetrics, trendSeries } from "../services/metrics";
import { PerformanceShell, usePeriod } from "./performance-shell";
import { KeyInsight, signed } from "./shared";

export function PerformanceOverview() {
  const { queries, bundle } = usePerformanceBundle();
  const { granularity, label } = usePeriod();
  const { data: user } = useCurrentUser();

  return (
    <PerformanceShell>
      <QueryBoundary queries={queries}>
        {() => {
          const b = bundle!;
          const m = teamMetrics(b);
          const delta = (field: "overall" | "learning" | "compliance" | "development", live: number) => {
            const prev = previousValue(b.snapshots, granularity, field);
            return prev === undefined ? undefined : live - prev;
          };
          const trend = trendSeries(b.snapshots, granularity, "overall", m.overall);
          const spark = (field: "overall" | "learning" | "compliance" | "development", live: number) => trendSeries(b.snapshots, granularity, field, live).map((p) => p.value);
          const focus = focusAreaScores(b.kpis);
          const areas = [
            { label: "Learning", value: m.learningCompletion },
            { label: "Compliance", value: m.compliance },
            { label: "Operations", value: focus.find((f) => f.label === "Delivery & Execution")?.value ?? 0 },
            { label: "People", value: focus.find((f) => f.label === "Collaboration")?.value ?? 0 },
            { label: "Governance", value: m.domains.find((d) => d.label === "Internal Governance")?.value ?? 0 },
          ];
          const open = openObligations(b.obligations).length;
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <MetricCard icon={BarChart3} value={`${Math.round(m.overall)}%`} label="Overall Performance" delta={delta("overall", m.overall)} trend={spark("overall", m.overall)} />
                <MetricCard icon={GraduationCap} value={`${Math.round(m.learningCompletion)}%`} label="Learning Completion" delta={delta("learning", m.learningCompletion)} trend={spark("learning", m.learningCompletion)} />
                <MetricCard icon={ShieldCheck} value={`${Math.round(m.compliance)}%`} label="Compliance Adherence" delta={delta("compliance", m.compliance)} trend={spark("compliance", m.compliance)} />
                <MetricCard icon={Users} value={`${Math.round(m.teamEffectiveness)}%`} label="Team Effectiveness" footer={<span className="text-xs text-slate">Collaboration and delivery KPIs</span>} />
                <MetricCard icon={Target} value={`${Math.round(m.strategicEnablement)}%`} label="Strategic Enablement" footer={<span className="text-xs text-slate">Objectives and value KPIs</span>} />
              </div>

              <div className="grid gap-5 xl:grid-cols-3">
                <SectionCard title="Performance Trend" description="Overall performance over time" action={<span className="text-right text-xs text-slate"><span className="block text-lg text-teal-strong">{signed(delta("overall", m.overall) ?? 0)}</span>vs. {label}</span>}>
                  <TrendChart data={trend} domain={[75, 100]} label="Overall performance" />
                </SectionCard>
                <SectionCard title="Performance by Area">
                  <div className="flex flex-col items-center gap-6 sm:flex-row">
                    <SegmentDonut segments={areas} centre={`${Math.round(average(areas.map((a) => a.value)))}%`} caption="Overall" size={160} />
                    <SegmentLegend items={areas} />
                  </div>
                </SectionCard>
                <SectionCard title="Key Insights">
                  <ul className="divide-y divide-line">
                    <KeyInsight icon={TrendingUp} title={`Performance ${(delta("overall", m.overall) ?? 0) >= 0 ? "improved" : "declined"} by ${Math.abs(Math.round(delta("overall", m.overall) ?? 0))}%`} body={`Driven by ${Math.round(m.learningCompletion)}% learning completion across ${m.learning.total} assignments.`} />
                    <KeyInsight icon={ShieldCheck} title={`Compliance at ${Math.round(m.compliance)}%`} body={`${open} obligations are open; ${b.obligations.filter((o) => o.status === "completed").length} are completed.`} />
                    <KeyInsight icon={Users} title={`Team effectiveness at ${Math.round(m.teamEffectiveness)}%`} body="Based on collaboration and on-time delivery objectives." />
                  </ul>
                </SectionCard>
              </div>

              <section aria-label="Focus areas" className="grid gap-px border border-line bg-line lg:grid-cols-[260px_repeat(3,1fr)]">
                <div className="bg-white p-5">
                  <h2 className="text-[19px] text-navy">Focus Areas</h2>
                  <p className="mt-1 text-[13px] text-slate">Priority actions to sustain and improve performance.</p>
                </div>
                {[
                  { icon: GraduationCap, title: "Improve Learning Completion", target: "≥ 90%", current: `${Math.round(m.learningCompletion)}%`, href: "/learning" },
                  { icon: AlertTriangle, title: "Close Open Obligations", target: "0", current: String(open), href: "/compliance/obligations" },
                  { icon: Target, title: "Drive Team Engagement", target: "≥ 90%", current: `${Math.round(m.teamEffectiveness)}%`, href: "/performance/learning" },
                ].map(({ icon: Icon, title, target, current, href }) => (
                  <Link key={title} href={href} className="group flex items-center gap-4 bg-white p-5 transition-colors hover:bg-mist-soft">
                    <Icon className="size-8 shrink-0 text-navy" strokeWidth={1.3} aria-hidden />
                    <span className="flex-1">
                      <span className="block text-[15px] font-medium text-navy">{title}</span>
                      <span className="block text-[13px] text-slate">Target: {target} | Current: {current}</span>
                    </span>
                    <ArrowRight className="size-5 text-teal transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                ))}
              </section>

              <SectionCard title="KPI Agreements" description="Results flow in from the KPI module. Agreements are managed under KPIs." href="/kpis" linkLabel="Open KPIs">
                {(() => {
                  const mine = currentAgreements(b.agreements).find((a) => a.employeeId === user?.id);
                  const team = currentAgreements(b.agreements).filter((a) => a.managerId === user?.id);
                  const counts = team.reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.status]: (acc[a.status] ?? 0) + 1 }), {});
                  return (
                    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                      <div>
                        <p className="text-sm text-slate">My {mine?.cycle} agreement</p>
                        {mine ? (
                          <div className="mt-2 flex items-center gap-4">
                            <span className="text-3xl font-light text-navy tabular">{Math.round(agreementScore(mine))}%</span>
                            <Badge tone={STATUS_TONE[mine.status]}>{STATUS_LABEL[mine.status]}</Badge>
                          </div>
                        ) : (
                          <p className="mt-2 text-sm text-slate">No agreement for this cycle.</p>
                        )}
                      </div>
                      {team.length ? (
                        <ul className="flex flex-wrap gap-2" aria-label="Team agreement status">
                          {Object.entries(counts).map(([status, n]) => (
                            <li key={status}>
                              <Badge tone={STATUS_TONE[status as keyof typeof STATUS_TONE]}>{n} {STATUS_LABEL[status as keyof typeof STATUS_LABEL]}</Badge>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  );
                })()}
              </SectionCard>
            </div>
          );
        }}
      </QueryBoundary>
    </PerformanceShell>
  );
}
