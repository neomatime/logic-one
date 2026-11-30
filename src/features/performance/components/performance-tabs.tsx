"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, BarChart3, CalendarCheck, CalendarDays, CheckCircle2, ClipboardCheck, GraduationCap, Layers, RefreshCw, ShieldCheck, Star, Target, TrendingUp, Users } from "lucide-react";
import { useState } from "react";
import { BarList, MetricCard, ProgressRing, SegmentDonut, SegmentLegend, TrendChart } from "@/components/charts/charts";
import { DataTable } from "@/components/common/data-table";
import { SectionCard } from "@/components/common/section";
import { EmptyState, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { acknowledgementRate, latestVersion, openObligations } from "@/features/compliance/services/selectors";
import { learnerStatus, STATUS_LABEL } from "@/features/learning/services/competence";
import { topLearningAreas } from "@/features/learning/services/selectors";
import { useAcknowledgements, useAppMutation, useAssessments, useCompetence, useComplianceAssessments, useComplianceEvents, useCurrentUser, useIncidents, usePolicies, useProgress, useTrainingSessions } from "@/hooks/use-data";
import { formatDate, formatTimeRange } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { average } from "@/lib/utils";
import type { CompetenceRecord, CompetenceStatus, Course, DevelopmentPlan, User } from "@/types/domain";
import { usePerformanceBundle } from "../hooks/use-performance-bundle";
import { focusAreaScores, learningCompetence, previousValue, teamMetrics, trendSeries } from "../services/metrics";
import { DevelopmentPlanDialog } from "./performance-dialogs";
import { PerformanceShell, usePeriod } from "./performance-shell";
import { PlanStepper, signed, STAGE_ORDER } from "./shared";

const FOCUS_ICON = { Objectives: Target, "Delivery & Execution": Layers, Collaboration: Users, "Capability Growth": TrendingUp, "Value & Impact": Star };

interface TeamCompetenceRow {
  user: User;
  course: Course;
  record?: CompetenceRecord;
  status: CompetenceStatus;
}

export function TeamCompetenceTable({ users, courses, managerId }: { users: User[]; courses: Course[]; managerId: string }) {
  const competence = useCompetence();
  const progress = useProgress();
  const assessments = useAssessments();
  return (
    <SectionCard title="Competence" description="Current competence status for your reporting line.">
      <QueryBoundary queries={[competence, progress, assessments]} skeleton={<TableSkeleton rows={5} columns={4} />}>
        {() => {
          const now = new Date();
          const team = users.filter((user) => user.managerId === managerId && user.status === "active");
          const testedCourses = courses.filter((course) => course.competence.required);
          const priority = { expired: 0, "not-yet-competent": 1, "in-progress": 2, competent: 3, completed: 4, "not-started": 5 } as const;
          const rows: TeamCompetenceRow[] = team
            .flatMap((user) =>
              testedCourses.map((course) => {
                const record = competence.data!.find((r) => r.userId === user.id && r.courseId === course.id);
                const userProgress = progress.data!.find((p) => p.userId === user.id && p.courseId === course.id);
                const status = learnerStatus(course, userProgress, record, assessments.data!.filter((a) => a.courseId === course.id), now);
                return { user, course, record, status };
              }),
            )
            .sort((a, b) => {
              const byStatus = priority[a.status] - priority[b.status];
              if (byStatus) return byStatus;
              return `${a.user.firstName} ${a.user.lastName} ${a.course.title}`.localeCompare(`${b.user.firstName} ${b.user.lastName} ${b.course.title}`);
            });
          const columns: ColumnDef<TeamCompetenceRow, unknown>[] = [
            { id: "person", header: "Person", accessorFn: (row) => `${row.user.firstName} ${row.user.lastName}`, cell: ({ row }) => <span className="text-navy">{row.original.user.firstName} {row.original.user.lastName}</span> },
            { id: "course", header: "Course", accessorFn: (row) => row.course.title },
            {
              id: "status",
              header: "Status",
              accessorFn: (row) => STATUS_LABEL[row.status],
              cell: ({ row }) => {
                const status = row.original.status;
                const tone = status === "competent" || status === "completed" ? "success" : status === "expired" || status === "not-yet-competent" ? "danger" : status === "in-progress" ? "info" : "neutral";
                return <Badge tone={tone}>{STATUS_LABEL[status]}</Badge>;
              },
            },
            { id: "valid", header: "Valid until", accessorFn: (row) => row.record?.expiresAt ?? "", cell: ({ row }) => formatDate(row.original.record?.expiresAt) },
          ];

          return rows.length ? <DataTable caption="Team competence" data={rows} columns={columns} getRowId={(row) => `${row.user.id}-${row.course.id}`} /> : <EmptyState title="No team competence records" description="Assigned competence courses will appear here." />;
        }}
      </QueryBoundary>
    </SectionCard>
  );
}

/** The signed-in user's development plan card with stage progression and editing. */
export function DevelopmentPlanCard({ plan, title, description, labels }: { plan?: DevelopmentPlan; title: string; description: string; labels?: string[] }) {
  const [editing, setEditing] = useState<"edit" | "new" | null>(null);
  const advance = useAppMutation({
    mutationFn: (p: DevelopmentPlan) => {
      const next = STAGE_ORDER[Math.min(STAGE_ORDER.indexOf(p.stage) + 1, STAGE_ORDER.length - 1)]!;
      return repositories.performance.updateDevelopmentPlan(p.id, { stage: next, status: p.status === "draft" && next !== "define-goals" ? "active" : p.status });
    },
    invalidate: ["performance"],
    success: "Plan moved to the next stage",
  });
  const archive = useAppMutation({ mutationFn: (p: DevelopmentPlan) => repositories.performance.updateDevelopmentPlan(p.id, { status: "archived" }), invalidate: ["performance"], success: "Plan archived" });
  return (
    <SectionCard
      title={title}
      description={description}
      action={plan ? <Button size="sm" variant="link" onClick={() => setEditing("edit")}>View Plan</Button> : <Button size="sm" onClick={() => setEditing("new")}>Create plan</Button>}
    >
      {plan ? (
        <div className="space-y-5 pt-2">
          <PlanStepper plan={plan} labels={labels} />
          <div className="flex flex-wrap gap-2">
            {plan.stage !== "complete-review" ? (
              <Button size="sm" variant="secondary" pending={advance.isPending} onClick={() => advance.mutate(plan)}>
                {plan.stage === "define-goals" ? "Submit for approval" : plan.stage === "approve-plan" ? "Start plan" : "Complete & request review"}
              </Button>
            ) : (
              <Button size="sm" variant="secondary" pending={archive.isPending} onClick={() => archive.mutate(plan)}>Archive completed plan</Button>
            )}
          </div>
        </div>
      ) : (
        <p className="py-4 text-sm text-slate">You do not have an active development plan.</p>
      )}
      <DevelopmentPlanDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} plan={editing === "edit" ? plan : undefined} />
    </SectionCard>
  );
}

export function LearningPerformance() {
  const { queries, bundle } = usePerformanceBundle();
  const { granularity } = usePeriod();
  const sessions = useTrainingSessions();
  const { data: user } = useCurrentUser();
  return (
    <PerformanceShell>
      <QueryBoundary queries={[...queries, sessions]}>
        {() => {
          const b = bundle!;
          const m = teamMetrics(b);
          const d = (f: "overall" | "learning" | "compliance", v: number) => { const p = previousValue(b.snapshots, granularity, f); return p === undefined ? undefined : v - p; };
          const spark = (f: "overall" | "learning" | "compliance", v: number) => trendSeries(b.snapshots, granularity, f, v).map((p) => p.value);
          const focus = focusAreaScores(b.kpis);
          const plan = b.plans.find((p) => p.userId === user?.id && p.status !== "archived");
          const upcoming = [
            ...sessions.data!.filter((s) => s.registeredUserIds.includes(user?.id ?? "") && new Date(s.startsAt) > new Date()).map((s) => ({ id: s.id, title: s.title, at: s.startsAt, end: s.endsAt, tag: "Learning" })),
            ...b.reviews.filter((r) => r.userId === user?.id && r.status !== "finalised" && new Date(r.scheduledFor) > new Date()).map((r) => ({ id: r.id, title: `${r.period} Performance Review`, at: r.scheduledFor, end: new Date(new Date(r.scheduledFor).getTime() + 3_600_000).toISOString(), tag: "Performance" })),
          ].sort((a, z) => a.at.localeCompare(z.at)).slice(0, 3);
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard icon={GraduationCap} value={`${Math.round(m.learningCompletion)}%`} label="Learning Completion" delta={d("learning", m.learningCompletion)} trend={spark("learning", m.learningCompletion)} />
                <MetricCard icon={BarChart3} value={`${Math.round(m.overall)}%`} label="Overall Performance" delta={d("overall", m.overall)} trend={spark("overall", m.overall)} />
                <MetricCard icon={ShieldCheck} value={`${Math.round(m.compliance)}%`} label="Compliance Adherence" delta={d("compliance", m.compliance)} trend={spark("compliance", m.compliance)} />
                <MetricCard icon={Users} value={`${Math.round(m.teamEffectiveness)}%`} label="Team Effectiveness" footer={<span className="text-xs text-slate">Collaboration and delivery KPIs</span>} />
              </div>
              <div className="grid gap-5 xl:grid-cols-2">
                <SectionCard title="Learning Performance" description="Learning progress, completions and skill development." href="/learning/library" linkLabel="View Learning Library">
                  <div className="grid gap-6 md:grid-cols-[auto_1fr]">
                    <div className="flex items-center gap-5">
                      <ProgressRing value={m.learningCompletion} size={150} sublabel="Learning Completion" />
                      <SegmentLegend
                        items={[{ label: "Completed", value: m.learning.completed }, { label: "In Progress", value: m.learning.inProgress }, { label: "Not Started", value: m.learning.notStarted }]}
                        format={(v) => String(v)}
                      />
                    </div>
                    <div className="md:border-l md:border-line md:pl-6">
                      <p className="mb-3 text-sm font-medium text-navy">Top Learning Areas</p>
                      <BarList items={topLearningAreas(b.courses, b.assignments, b.progress, 5, learningCompetence(b))} />
                    </div>
                  </div>
                </SectionCard>
                <SectionCard title="Performance Overview" description="Individual and team performance against key focus areas." href="/performance" linkLabel="View Performance Details">
                  <div className="flex flex-col gap-6 md:flex-row md:items-center">
                    <ProgressRing value={average(focus.map((f) => f.value))} size={160} sublabel="Overall Performance" />
                    <ul className="flex-1 divide-y divide-line md:border-l md:border-line md:pl-6">
                      {focus.map((f) => {
                        const Icon = FOCUS_ICON[f.label as keyof typeof FOCUS_ICON];
                        return (
                          <li key={f.label} className="flex items-center gap-3 py-2.5 text-sm">
                            <Icon className="size-5 text-teal" strokeWidth={1.5} aria-hidden />
                            <span className="flex-1 text-graphite">{f.label}</span>
                            <span className="font-medium text-navy tabular">{Math.round(f.value)}%</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </SectionCard>
                <DevelopmentPlanCard plan={plan} title="My Development Plan" description="A personalised plan to grow skills and performance." labels={["Complete Core Learning", "Apply in Role", "Build Advanced Skills", "Review & Assess"]} />
                <SectionCard title="Upcoming Learning & Performance Actions" href="/learning/calendar" linkLabel="View Calendar">
                  {upcoming.length === 0 ? <p className="py-6 text-center text-sm text-slate">Nothing scheduled.</p> : (
                    <ul className="divide-y divide-line">
                      {upcoming.map((u) => (
                        <li key={u.id} className="flex items-center gap-4 py-3">
                          <span className="flex size-11 items-center justify-center bg-mist"><CalendarDays className="size-5 text-teal-strong" strokeWidth={1.5} /></span>
                          <span className="flex-1">
                            <span className="block text-[15px] text-navy">{u.title}</span>
                            <span className="block text-[13px] text-slate">{formatDate(u.at, "EEE, dd MMM yyyy")} | {formatTimeRange(u.at, u.end)}</span>
                          </span>
                          <Badge tone={u.tag === "Learning" ? "teal" : "info"}>{u.tag}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionCard>
              </div>
              <TeamCompetenceTable users={b.users} courses={b.courses} managerId={user!.id} />
            </div>
          );
        }}
      </QueryBoundary>
    </PerformanceShell>
  );
}

export function CompliancePerformance() {
  const { queries, bundle } = usePerformanceBundle();
  const { granularity, label } = usePeriod();
  const policies = usePolicies();
  const acks = useAcknowledgements();
  const assessments = useComplianceAssessments();
  const incidents = useIncidents();
  const events = useComplianceEvents();
  return (
    <PerformanceShell>
      <QueryBoundary queries={[...queries, policies, acks, assessments, incidents, events]}>
        {() => {
          const b = bundle!;
          const m = teamMetrics(b);
          const prev = previousValue(b.snapshots, granularity, "compliance");
          const active = policies.data!.filter((p) => p.status === "active" && p.requiresAcknowledgement);
          const policyAdherence = average(active.map((p) => acknowledgementRate(p, acks.data!, b.users)));
          const all = assessments.data!;
          const due = all.filter((a) => new Date(a.scheduledFor) <= new Date());
          const assessmentCompletion = due.length ? (due.filter((a) => a.status === "completed").length / due.length) * 100 : 100;
          const scored = all.filter((a) => a.score !== null && a.score !== undefined);
          const control = average(scored.map((a) => a.score!));
          const openIncidents = incidents.data!.filter((i) => i.status !== "resolved").length;
          const live = b.obligations.filter((o) => o.status !== "withdrawn");
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <MetricCard icon={ShieldCheck} value={`${Math.round(m.compliance)}%`} label="Overall Compliance" delta={prev === undefined ? undefined : m.compliance - prev} trend={trendSeries(b.snapshots, granularity, "compliance", m.compliance).map((p) => p.value)} />
                <MetricCard icon={Layers} value={`${Math.round(policyAdherence)}%`} label="Policy Adherence" footer={<span className="text-xs text-slate">Current versions acknowledged</span>} />
                <MetricCard icon={CalendarCheck} value={`${Math.round(assessmentCompletion)}%`} label="Assessment Completion" footer={<span className="text-xs text-slate">{due.filter((a) => a.status === "completed").length} of {due.length} due</span>} />
                <MetricCard icon={AlertTriangle} value={String(openIncidents)} label="Open Incidents" footer={<Badge tone={openIncidents ? "danger" : "success"}>{openIncidents ? "Action required" : "None open"}</Badge>} />
                <MetricCard icon={ClipboardCheck} value={`${Math.round(control)}%`} label="Control Effectiveness" footer={<span className="text-xs text-slate">Average assessment score</span>} />
              </div>
              <div className="grid gap-5 xl:grid-cols-3">
                <SectionCard title="Compliance Trend" description="Overall compliance score over time." action={<span className="text-right text-xs text-slate"><span className="block text-lg text-teal-strong">{signed(prev === undefined ? 0 : m.compliance - prev)}</span>vs. {label}</span>}>
                  <TrendChart data={trendSeries(b.snapshots, granularity, "compliance", m.compliance)} domain={[85, 100]} label="Compliance score" />
                </SectionCard>
                <SectionCard title="Compliance by Domain">
                  <div className="flex flex-col items-center gap-6 sm:flex-row">
                    <SegmentDonut segments={m.domains} centre={`${Math.round(m.compliance)}%`} caption="Compliant" size={160} />
                    <SegmentLegend items={m.domains} />
                  </div>
                </SectionCard>
                <SectionCard title="Obligations & Actions" href="/compliance/obligations" linkLabel="View All">
                  <ul className="divide-y divide-line">
                    {[
                      { icon: ClipboardCheck, title: "Total Obligations", text: "Regulatory, internal and client requirements.", value: live.length, tone: "neutral" as const },
                      { icon: AlertTriangle, title: "Open Actions", text: "Items requiring attention or remediation.", value: live.filter((o) => o.status === "open").length, tone: "amber" as const },
                      { icon: RefreshCw, title: "In Progress", text: "Actions currently being addressed.", value: live.filter((o) => o.status === "in-progress").length, tone: "info" as const },
                      { icon: CheckCircle2, title: "Completed", text: "Closed and verified actions.", value: live.filter((o) => o.status === "completed").length, tone: "success" as const },
                    ].map(({ icon: Icon, title, text, value, tone }) => (
                      <li key={title} className="flex items-center gap-3 py-2.5">
                        <Icon className="size-6 text-teal" strokeWidth={1.4} aria-hidden />
                        <span className="flex-1"><span className="block text-sm text-navy">{title}</span><span className="block text-xs text-slate">{text}</span></span>
                        <Badge tone={tone} className="min-w-10 justify-center tabular">{value}</Badge>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-slate">{openObligations(b.obligations).length} obligations currently open.</p>
                </SectionCard>
              </div>
              <div className="grid gap-5 xl:grid-cols-2">
                <SectionCard title="Policy Compliance" description="Adherence to key policies and controls." href="/compliance/policies" linkLabel="View Policies">
                  <BarList items={active.map((p) => ({ label: `${p.title} v${latestVersion(p)?.version}`, value: acknowledgementRate(p, acks.data!, b.users) }))} />
                </SectionCard>
                <SectionCard title="Upcoming Compliance Activities" href="/compliance" linkLabel="View Calendar">
                  <ul className="divide-y divide-line">
                    {events.data!.filter((e) => new Date(e.startsAt) > new Date()).sort((a, z) => a.startsAt.localeCompare(z.startsAt)).slice(0, 3).map((e) => (
                      <li key={e.id} className="flex items-center gap-4 py-3">
                        <span className="flex size-11 items-center justify-center bg-mist"><CalendarDays className="size-5 text-teal-strong" strokeWidth={1.5} /></span>
                        <span className="flex-1"><span className="block text-[15px] text-navy">{e.title}</span><span className="block text-[13px] text-slate">{formatDate(e.startsAt, "EEE, dd MMM yyyy")} | {formatTimeRange(e.startsAt, e.endsAt)}</span></span>
                        <Badge tone={e.category === "Assessment" ? "info" : "teal"}>{e.category}</Badge>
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
