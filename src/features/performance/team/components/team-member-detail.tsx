"use client";

import { ChevronRight, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressRing } from "@/components/charts/charts";
import { SectionCard } from "@/components/common/section";
import { EmptyState, QueryBoundary } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Badge, Skeleton } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { STATUS_LABEL, STATUS_TONE } from "@/features/kpis/services/kpi-logic";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { useTeamData } from "../hooks/use-team-data";
import { WORKLOAD_LABEL, WORKLOAD_TONE, type PeriodKey } from "../services/capacity";
import { AssignTaskDialog, CapacityDialog, SUPPORT_LABEL, SupportActionDialog } from "./team-actions";
import { UtilisationBar } from "./team-performance";
import { EscalationList, TeamTaskList } from "./workload-lists";

export function TeamMemberDetail({ userId }: { userId: string }) {
  const router = useRouter();
  const [period, setPeriod] = useState<PeriodKey>("fortnight");
  const data = useTeamData(period);
  const [dialog, setDialog] = useState<"assign" | "support" | "capacity" | null>(null);
  const removeLeave = useAppMutation({ mutationFn: (id: string) => repositories.team.deleteAvailability(id), invalidate: ["work", "performance"], success: "Period removed" });

  return (
    <QueryBoundary queries={data.queries} skeleton={<div className="space-y-5"><Skeleton className="h-[180px]" /><Skeleton className="h-[360px]" /></div>}>
      {() => {
        const row = data.rows.find((r) => r.user.id === userId);
        if (!data.authorised || !row) {
          return <div className="border border-line bg-white"><EmptyState title="Not available" description="This person is not in your authorised reporting line." action={<Button onClick={() => router.push("/performance/team")}>Back to Team Performance</Button>} /></div>;
        }
        const snapshot = data.snapshot!;
        const items = snapshot.items.filter((t) => t.userId === userId);
        const profile = snapshot.profiles.find((p) => p.userId === userId);
        const leave = snapshot.availability.filter((a) => a.userId === userId && new Date(a.end) >= data.range.start);
        const actions = snapshot.supportActions.filter((a) => a.employeeId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const active = items.filter((t) => ["not-started", "in-progress", "blocked"].includes(t.status));
        return (
          <div className="space-y-5">
            <PageHero
              eyebrow={
                <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-navy">
                  <Link href="/performance/team" className="hover:text-teal-strong">Team Performance</Link>
                  <ChevronRight className="size-4 text-slate" aria-hidden />
                  <span>{row.user.firstName} {row.user.lastName}</span>
                </nav>
              }
              title={`${row.user.firstName} ${row.user.lastName}`}
              description={`${row.user.jobTitle} · ${row.department}`}
            >
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Badge tone={WORKLOAD_TONE[row.capacity.status]}>{WORKLOAD_LABEL[row.capacity.status]}</Badge>
                <Select aria-label="Reporting period" className="w-44" value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>
                  <option value="week">This week</option><option value="fortnight">Next 2 weeks</option><option value="month">This month</option>
                </Select>
                <Button size="sm" onClick={() => setDialog("assign")}><Plus /> Assign commitment</Button>
                <Button size="sm" variant="secondary" onClick={() => setDialog("support")}>Record support action</Button>
              </div>
            </PageHero>

            <div className="grid gap-5 xl:grid-cols-3">
              <SectionCard title="Capacity" action={<Button size="sm" variant="secondary" onClick={() => setDialog("capacity")}>Edit capacity</Button>}>
                {row.capacity.available === null ? (
                  <p className="text-sm text-slate">Capacity Unknown — no scheduled hours recorded. Add capacity information before assessing workload.</p>
                ) : (
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between"><dt className="text-slate">Available in period</dt><dd className="tabular">{Math.round(row.capacity.available)} h</dd></div>
                    <div className="flex justify-between"><dt className="text-slate">Estimated assigned work</dt><dd className="tabular">{Math.round(row.capacity.assigned)} h</dd></div>
                    <div className="flex justify-between"><dt className="text-slate">Unestimated commitments</dt><dd className="tabular">{row.capacity.unestimated}</dd></div>
                    <div className="flex items-center justify-between pt-1"><dt className="text-slate">Utilisation</dt><dd><UtilisationBar row={row} /></dd></div>
                    <p className="pt-1 text-xs text-slate">{profile ? `${profile.weeklyHours} h/week scheduled, ${profile.reservedWeeklyHours} h/week other commitments.${profile.note ? ` ${profile.note}` : ""}` : ""}</p>
                  </dl>
                )}
                {leave.length ? (
                  <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                    {leave.map((a) => (
                      <li key={a.id} className="flex items-center gap-2">
                        <Badge>{a.type === "leave" ? "Leave" : a.type === "training" ? "Training" : a.type === "public-holiday" ? "Public holiday" : "Unavailable"}</Badge>
                        <span className="flex-1 text-graphite">{formatDate(a.start)} – {formatDate(a.end)}</span>
                        <Button size="icon-sm" variant="ghost" aria-label="Remove period" onClick={() => removeLeave.mutate(a.id)}><Trash2 /></Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </SectionCard>

              <SectionCard title="KPI progress" description="From the KPI module.">
                {row.kpi.agreement ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-4">
                      <ProgressRing value={row.kpi.score ?? 0} size={104} sublabel={row.kpi.score === null ? "Not signed" : "Weighted"} />
                      <div className="space-y-1.5 text-sm">
                        <Badge tone={STATUS_TONE[row.kpi.agreement.status]}>{STATUS_LABEL[row.kpi.agreement.status]}</Badge>
                        {row.kpi.reviewDue ? <p className="text-amber-fg">Quarterly review due</p> : null}
                      </div>
                    </div>
                    {row.kpi.attention.length ? <ul className="text-sm">{row.kpi.attention.map((o) => <li key={o.id} className="flex justify-between"><span className="text-graphite">{o.title}</span><span className="text-amber-fg tabular">{Math.round(o.achievement)}%</span></li>)}</ul> : null}
                    <div className="flex gap-4">
                      <Link className="text-sm font-medium text-teal-strong hover:text-navy" href={`/kpis/${row.kpi.agreement.id}`}>Open agreement</Link>
                      <Link className="text-sm font-medium text-teal-strong hover:text-navy" href={`/kpis/${row.kpi.agreement.id}/evidence`}>Work evidence</Link>
                    </div>
                  </div>
                ) : <p className="text-sm text-slate">No KPI agreement for this cycle. Create one under KPIs.</p>}
              </SectionCard>

              <SectionCard title="Delivery" description="Commitments due in the period.">
                <div className="space-y-2 text-sm">
                  <p className="text-3xl font-light text-navy tabular">{row.delivery.progress === null ? "—" : `${Math.round(row.delivery.progress)}%`}</p>
                  <p className="text-slate">{row.delivery.completed} of {row.delivery.due} commitments due · {active.length} active · {row.delivery.blocked.length} blocked</p>
                  <p className="border-t border-line pt-2 text-xs text-slate">
                    Context only, not job performance: {row.obligations.training} mandatory training and {row.obligations.compliance} compliance obligation(s) open.
                  </p>
                </div>
              </SectionCard>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <SectionCard title="Overdue & blocked"><TeamTaskList tasks={[...row.delivery.overdue, ...row.delivery.blocked.filter((b) => !row.delivery.overdue.includes(b))]} members={snapshot.members} showOwner={false} empty="Nothing overdue or blocked." /></SectionCard>
              <SectionCard title="Upcoming deadlines (7 days)"><TeamTaskList tasks={row.delivery.upcoming} members={snapshot.members} showOwner={false} empty="No deadlines in the next 7 days." /></SectionCard>
              <SectionCard title="All active commitments"><TeamTaskList tasks={active} members={snapshot.members} showOwner={false} empty="No active commitments." /></SectionCard>
              <SectionCard title="Completed in period & escalations">
                <TeamTaskList tasks={row.delivery.completedItems} members={snapshot.members} showOwner={false} empty="No completed deliverables in this period." />
                <h3 className="mt-4 mb-1 text-sm font-medium text-navy">Documented escalations</h3>
                <EscalationList entries={row.delivery.escalations} members={snapshot.members} />
              </SectionCard>
            </div>

            <SectionCard title="Support actions">
              {actions.length === 0 ? <p className="text-sm text-slate">None recorded.</p> : (
                <ul className="divide-y divide-line">
                  {actions.map((a) => <li key={a.id} className="py-2.5 text-sm"><span className="flex items-center gap-2"><Badge className="h-5 text-[11px]">{SUPPORT_LABEL[a.type]}</Badge><span className="text-xs text-slate">{formatDate(a.createdAt)}</span>{a.status === "open" ? <Badge tone="amber" className="h-5 text-[11px]">Open</Badge> : null}</span><span className="mt-0.5 block text-graphite">{a.note}</span></li>)}
                </ul>
              )}
            </SectionCard>

            {dialog === "assign" ? <AssignTaskDialog members={snapshot.members} defaultEmployee={userId} onOpenChange={(o) => !o && setDialog(null)} /> : null}
            {dialog === "support" ? <SupportActionDialog members={snapshot.members} defaultEmployee={userId} onOpenChange={(o) => !o && setDialog(null)} /> : null}
            {dialog === "capacity" ? <CapacityDialog user={row.user} profile={profile} onOpenChange={(o) => !o && setDialog(null)} /> : null}
          </div>
        );
      }}
    </QueryBoundary>
  );
}
