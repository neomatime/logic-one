"use client";

import { AlertTriangle, CalendarDays, CheckSquare, Landmark, Layers, Lock, Network, ShieldCheck, HardHat, Settings2 } from "lucide-react";
import Link from "next/link";
import { BarList, MetricCard } from "@/components/charts/charts";
import { SectionCard } from "@/components/common/section";
import { QueryBoundary } from "@/components/common/states";
import { Badge } from "@/components/ui/display";
import { Checkbox } from "@/components/ui/menus";
import { useAppMutation, useComplianceAssessments, useComplianceEvents, useCurrentUser, useIncidents, useObligations, usePolicies, useSnapshots } from "@/hooks/use-data";
import { daysUntil, dueStatus, formatDate, formatTimeRange } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { ComplianceDomain, ComplianceObligation } from "@/types/domain";
import { complianceScore, domainScores, openObligations } from "../services/selectors";
import { ComplianceShell } from "./compliance-shell";

const DOMAIN_ICONS: Record<ComplianceDomain, React.ReactNode> = {
  Regulatory: <Landmark className="size-5 shrink-0 text-teal" strokeWidth={1.5} />,
  "Internal Governance": <Network className="size-5 shrink-0 text-teal" strokeWidth={1.5} />,
  "Information Security": <Lock className="size-5 shrink-0 text-teal" strokeWidth={1.5} />,
  "Health, Safety & Environment": <HardHat className="size-5 shrink-0 text-teal" strokeWidth={1.5} />,
  "Operational Controls": <Settings2 className="size-5 shrink-0 text-teal" strokeWidth={1.5} />,
};

function taskHref(o: ComplianceObligation) {
  if (o.kind === "policy-acknowledgement") return `/compliance/policies?policy=${o.linkedPolicyId}`;
  if (o.kind === "training") return `/learning/library/${o.linkedCourseId}`;
  return "/compliance/obligations";
}

export function ComplianceOverview() {
  const { data: user } = useCurrentUser();
  const obligations = useObligations();
  const policies = usePolicies();
  const incidents = useIncidents();
  const assessments = useComplianceAssessments();
  const events = useComplianceEvents();
  const snapshots = useSnapshots();
  const setStatus = useAppMutation({
    mutationFn: (v: { id: string; done: boolean }) => repositories.compliance.updateObligation(v.id, { status: v.done ? "completed" : "open" }),
    invalidate: ["compliance"],
    success: (_r, v) => (v.done ? "Task completed" : "Task reopened"),
  });

  return (
    <ComplianceShell>
      <QueryBoundary queries={[obligations, policies, incidents, assessments, snapshots]} skeleton={<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[112px] animate-skeleton bg-line-soft" />)}</div>}>
        {() => {
          const score = complianceScore(obligations.data!);
          const weekly = snapshots.data!.filter((s) => s.granularity === "week").sort((a, b) => a.periodStart.localeCompare(b.periodStart));
          const open = openObligations(obligations.data!);
          const due30 = open.filter((o) => daysUntil(o.dueDate) <= 30).length;
          const activePolicies = policies.data!.filter((p) => p.status === "active");
          const reviewDue = activePolicies.filter((p) => daysUntil(p.reviewDate) <= 30).length;
          const openIncidents = incidents.data!.filter((i) => i.status !== "resolved").length;
          const upcoming = assessments.data!.filter((a) => a.status === "scheduled").sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
          return (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <MetricCard icon={ShieldCheck} value={`${Math.round(score)}%`} label="Compliance Score" delta={weekly[0] ? score - weekly[weekly.length - 1]!.compliance : undefined} trend={[...weekly.map((w) => w.compliance), score]} />
              <MetricCard icon={CheckSquare} value={String(open.length)} label="Open Obligations" footer={<Badge tone="amber">{due30} due in the next 30 days</Badge>} />
              <MetricCard icon={Layers} value={String(activePolicies.length)} label="Active Policies & SOPs" footer={<Badge tone={reviewDue ? "amber" : "success"}>{reviewDue ? `${reviewDue} due for review` : "All up to date"}</Badge>} />
              <MetricCard icon={AlertTriangle} value={String(openIncidents)} label="Open Incidents" footer={<Badge tone={openIncidents ? "danger" : "success"}>{openIncidents ? "Action required" : "None open"}</Badge>} />
              <MetricCard icon={CalendarDays} value={String(upcoming.length)} label="Upcoming Assessments" footer={<Badge>{upcoming[0] ? `Next: ${formatDate(upcoming[0].scheduledFor)}` : "None scheduled"}</Badge>} />
            </div>
          );
        }}
      </QueryBoundary>

      <div className="grid gap-5 xl:grid-cols-3">
        <SectionCard title="Compliance Obligations" href="/compliance/obligations" linkLabel="View All Obligations">
          <QueryBoundary queries={[obligations]}>
            {() => <BarList items={domainScores(obligations.data!).map((d) => ({ ...d, icon: DOMAIN_ICONS[d.label as ComplianceDomain] }))} />}
          </QueryBoundary>
          <p className="mt-4 text-xs text-slate">Share of obligations completed or not yet overdue, by domain.</p>
        </SectionCard>

        <SectionCard title="My Compliance Tasks" href="/compliance/obligations" linkLabel="View All Tasks">
          <QueryBoundary queries={[obligations]}>
            {() => {
              const mine = obligations.data!
                .filter((o) => o.assigneeId === user?.id && o.status !== "withdrawn")
                .sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed") || a.dueDate.localeCompare(b.dueDate))
                .slice(0, 5);
              if (mine.length === 0) return <p className="py-6 text-center text-sm text-slate">No compliance tasks assigned to you.</p>;
              return (
                <ul className="divide-y divide-line">
                  {mine.map((o) => {
                    const due = dueStatus(o.dueDate);
                    const done = o.status === "completed";
                    return (
                      <li key={o.id} className="flex items-center gap-3 py-3 text-sm">
                        {o.kind === "task" ? (
                          <Checkbox checked={done} aria-label={`Mark ${o.title} as ${done ? "not done" : "done"}`} disabled={setStatus.isPending} onCheckedChange={(v) => setStatus.mutate({ id: o.id, done: v === true })} />
                        ) : (
                          <Checkbox checked={done} disabled aria-label={done ? "Completed" : "Completes automatically"} />
                        )}
                        <Link href={taskHref(o)} className="flex-1 text-graphite hover:text-teal-strong">
                          {o.title}
                        </Link>
                        <Badge tone={done ? "success" : due.tone === "overdue" ? "danger" : due.tone === "today" ? "amber" : "neutral"}>{done ? "Completed" : due.label}</Badge>
                      </li>
                    );
                  })}
                </ul>
              );
            }}
          </QueryBoundary>
        </SectionCard>

        <SectionCard title="Compliance Calendar" href="/compliance/assessments" linkLabel="View Calendar">
          <QueryBoundary queries={[events]}>
            {() => (
              <ul className="divide-y divide-line">
                {events.data!
                  .filter((e) => new Date(e.endsAt) >= new Date())
                  .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                  .slice(0, 4)
                  .map((e) => (
                    <li key={e.id} className="flex gap-4 py-3">
                      <span className="flex size-12 shrink-0 flex-col items-center justify-center bg-mist text-navy">
                        <span className="text-lg leading-none tabular">{formatDate(e.startsAt, "dd")}</span>
                        <span className="text-[11px]">{formatDate(e.startsAt, "MMM")}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[15px] text-navy">{e.title}</span>
                        <span className="block text-[13px] text-slate">
                          {e.category} | {formatTimeRange(e.startsAt, e.endsAt)} · {e.location}
                        </span>
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </QueryBoundary>
        </SectionCard>
      </div>
    </ComplianceShell>
  );
}
