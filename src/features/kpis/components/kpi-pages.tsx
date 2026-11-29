"use client";

import { ArrowRight, CalendarClock, ClipboardCheck, FileCheck2, Lock, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MetricCard, ProgressRing } from "@/components/charts/charts";
import { SectionCard } from "@/components/common/section";
import { EmptyState, NoResults, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge, ProgressBar } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { useCurrentUser, useKpiAgreements, usePermissions, useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import type { KpiAgreement } from "@/types/domain";
import { agreementScore, currentAgreements, currentQuarter, HISTORY_STATUSES, nextAction, objectiveAchievement, STATUS_LABEL } from "../services/kpi-logic";
import { AgreementsTable, exportAgreement, KpiShell, personName, StatusPill } from "./kpi-shell";

export function MyKpisPage() {
  const agreements = useKpiAgreements();
  const users = useUsers();
  const { data: me } = useCurrentUser();
  return (
    <KpiShell>
      <QueryBoundary queries={[agreements, users]} skeleton={<TableSkeleton />}>
        {() => {
          const mine = agreements.data!.filter((a) => a.employeeId === me?.id);
          const current = currentAgreements(mine)[0];
          const previous = mine.filter((a) => HISTORY_STATUSES.includes(a.status) && a.id !== current?.id).sort((a, b) => b.cycle.localeCompare(a.cycle));
          if (!current) return <div className="border border-line bg-white"><EmptyState icon={Target} title="No KPI agreement yet" description="Your manager will create your agreement for this cycle. You will be asked to review and sign it." /></div>;
          const next = nextAction(current);
          const nextQuarter = currentQuarter();
          const reviewDone = current.quarterlyReviews.some((r) => r.quarter === nextQuarter);
          return (
            <div className="space-y-5">
              {next.party === "employee" ? (
                <div className="flex flex-col gap-3 border border-teal bg-mist-soft px-5 py-4 sm:flex-row sm:items-center">
                  <FileCheck2 className="size-6 text-teal-strong" aria-hidden />
                  <p className="flex-1 text-sm text-navy">Action required: <strong className="font-medium">{next.label}</strong> on your {current.cycle} agreement.</p>
                  <Button asChild><Link href={`/kpis/${current.id}`}>Open agreement</Link></Button>
                </div>
              ) : null}
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
                <SectionCard title={current.title} description={`Manager ${personName(users.data!, current.managerId)} · ${formatDate(current.periodStart)} – ${formatDate(current.periodEnd)}`} href={`/kpis/${current.id}`} linkLabel="Open agreement">
                  <div className="mb-4 flex flex-wrap items-center gap-2"><StatusPill agreement={current} /><Badge>Version {current.version}</Badge>{["active", "final-assessment", "completed"].includes(current.status) ? <Badge tone="info"><Lock className="size-3" /> Signed</Badge> : null}</div>
                  <ul className="divide-y divide-line">
                    {current.objectives.map((o) => (
                      <li key={o.id} className="grid gap-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_220px]">
                        <span><span className="block text-navy">{o.title}</span><span className="block text-xs text-slate">{o.weight}% · {o.focusArea} · target {o.target} {o.unit}</span></span>
                        <span className="flex items-center gap-2"><ProgressBar value={objectiveAchievement(o)} label={`${o.title} progress`} /><span className="w-10 text-right tabular">{Math.round(objectiveAchievement(o))}%</span></span>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
                <div className="space-y-5">
                  <SectionCard title="Progress">
                    <div className="flex items-center gap-5">
                      <ProgressRing value={agreementScore(current)} size={128} sublabel="Weighted score" />
                      <p className="text-sm text-slate">Your results update the Performance module automatically.</p>
                    </div>
                  </SectionCard>
                  <SectionCard title="Upcoming review">
                    <p className="flex items-center gap-3 text-sm text-graphite">
                      <CalendarClock className="size-5 text-teal" aria-hidden />
                      {current.status !== "active" ? "Reviews start once the agreement is signed and active." : reviewDone ? `${nextQuarter} review completed. Next review next quarter.` : `${nextQuarter} quarterly review with ${personName(users.data!, current.managerId)} is due this quarter.`}
                    </p>
                  </SectionCard>
                </div>
              </div>
              <SectionCard title="Previous assessments" bodyClassName="px-0 pb-0">
                <AgreementsTable caption="Previous KPI assessments" data={previous} users={users.data!} showEmployee={false} showNext={false} empty={<EmptyState title="No previous assessments" />} />
              </SectionCard>
            </div>
          );
        }}
      </QueryBoundary>
    </KpiShell>
  );
}

export function TeamKpisPage() {
  const agreements = useKpiAgreements();
  const users = useUsers();
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  const [status, setStatus] = useState("");
  return (
    <KpiShell>
      <QueryBoundary queries={[agreements, users]} skeleton={<TableSkeleton />}>
        {() => {
          if (!can("kpi.manage-team") && !can("kpi.oversee")) return <div className="border border-line bg-white"><EmptyState icon={Lock} title="For managers" description="Team KPIs are available to managers and HR. Switch demo role to Manager to explore." /></div>;
          const scope = can("kpi.oversee") ? agreements.data! : agreements.data!.filter((a) => a.managerId === me?.id);
          const current = currentAgreements(scope).filter((a) => a.employeeId !== me?.id || a.managerId === me?.id);
          const rows = current.filter((a) => !status || a.status === status);
          const active = current.filter((a) => a.status === "active");
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard icon={Target} value={String(current.length)} label="Team agreements" />
                <MetricCard icon={FileCheck2} value={String(current.filter((a) => nextAction(a).party).length)} label="In approval workflow" />
                <MetricCard icon={ClipboardCheck} value={String(active.filter((a) => !a.quarterlyReviews.some((r) => r.quarter === currentQuarter())).length)} label={`${currentQuarter()} reviews outstanding`} />
                <MetricCard icon={Target} value={`${Math.round(active.reduce((s, a) => s + agreementScore(a), 0) / Math.max(1, active.length))}%`} label="Average active score" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[22px] font-normal text-navy">Team agreements</h2>
                <Select aria-label="Filter by status" className="w-56" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All statuses</option>
                  {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </div>
              <div className="border border-line bg-white">
                {rows.length === 0 && status ? <NoResults onReset={() => setStatus("")} /> : <AgreementsTable caption="Team KPI agreements" data={rows} users={users.data!} empty={<EmptyState title="No team agreements yet" description="Use New KPI Agreement to create one for a direct report." />} />}
              </div>
            </div>
          );
        }}
      </QueryBoundary>
    </KpiShell>
  );
}

function ApprovalList({ title, items, users, empty }: { title: string; items: KpiAgreement[]; users: ReturnType<typeof useUsers>["data"]; empty: string }) {
  return (
    <SectionCard title={title} description={`${items.length} item${items.length === 1 ? "" : "s"}`}>
      {items.length === 0 ? <p className="py-4 text-sm text-slate">{empty}</p> : (
        <ul className="divide-y divide-line">
          {items.map((a) => {
            const n = nextAction(a);
            return (
              <li key={a.id}>
                <Link href={`/kpis/${a.id}`} className="group flex items-center gap-4 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block text-navy group-hover:text-teal-strong">{personName(users ?? [], a.employeeId)} · {a.title}</span>
                    <span className="block text-xs text-slate">{n.label || (a.finalAssessment?.disagreement ? "Employee recorded disagreement" : "")} · v{a.version} · updated {formatDate(a.updatedAt)}</span>
                  </span>
                  <StatusPill agreement={a} />
                  <ArrowRight className="size-4 text-teal" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

export function ApprovalsPage() {
  const agreements = useKpiAgreements();
  const users = useUsers();
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  return (
    <KpiShell>
      <QueryBoundary queries={[agreements, users]}>
        {() => {
          const all = agreements.data!;
          const mine = all.filter((a) => {
            const n = nextAction(a);
            return (n.party === "employee" && a.employeeId === me?.id) || (n.party === "manager" && a.managerId === me?.id);
          });
          const waiting = all.filter((a) => {
            const n = nextAction(a);
            return n.party && !mine.includes(a) && (a.employeeId === me?.id || a.managerId === me?.id);
          });
          const disputes = can("kpi.oversee") ? all.filter((a) => a.finalAssessment?.disagreement && !a.finalAssessment.hrResolution) : [];
          return (
            <div className="grid gap-5 xl:grid-cols-2">
              <ApprovalList title="Awaiting your action" items={mine} users={users.data} empty="Nothing needs your signature or approval." />
              <ApprovalList title="Awaiting others" items={waiting} users={users.data} empty="No agreements are waiting on anyone else." />
              {can("kpi.oversee") ? <ApprovalList title="Disputes for HR" items={disputes} users={users.data} empty="No open disagreements." /> : null}
            </div>
          );
        }}
      </QueryBoundary>
    </KpiShell>
  );
}

export function KpiHistoryPage() {
  const agreements = useKpiAgreements();
  const users = useUsers();
  const { data: me } = useCurrentUser();
  const { can } = usePermissions();
  return (
    <KpiShell>
      <QueryBoundary queries={[agreements, users]} skeleton={<TableSkeleton />}>
        {() => {
          const rows = agreements.data!
            .filter((a) => HISTORY_STATUSES.includes(a.status) && (can("kpi.oversee") || a.employeeId === me?.id || a.managerId === me?.id))
            .sort((a, b) => b.cycle.localeCompare(a.cycle));
          return (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate">Completed agreements, previous assessment periods and signed records. Signed records are preserved and cannot be edited.</p>
                <Button variant="secondary" disabled={rows.length === 0} onClick={() => rows.filter((r) => r.status !== "withdrawn").forEach((r) => exportAgreement(r, users.data!))}>Export all</Button>
              </div>
              <div className="border border-line bg-white">
                <AgreementsTable caption="KPI history" data={rows} users={users.data!} showNext={false} empty={<EmptyState title="No completed agreements yet" />} />
              </div>
            </div>
          );
        }}
      </QueryBoundary>
    </KpiShell>
  );
}
