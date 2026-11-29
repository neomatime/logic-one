"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { AlertOctagon, Gauge, Lock, PackageCheck, Plus, ShieldCheck, Target, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { MetricCard } from "@/components/charts/charts";
import { DataTable } from "@/components/common/data-table";
import { SearchField } from "@/components/common/search-field";
import { SectionCard } from "@/components/common/section";
import { EmptyState, NoResults, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge, ProgressBar, Skeleton } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { STATUS_LABEL, STATUS_TONE } from "@/features/kpis/services/kpi-logic";
import { TASK_STATUS_LABEL } from "@/features/my-work/services/work-logic";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { average } from "@/lib/utils";
import type { TaskStatus } from "@/types/domain";
import { PerformanceShell } from "../../components/performance-shell";
import { useTeamData, type TeamMemberRow } from "../hooks/use-team-data";
import { WORKLOAD_LABEL, WORKLOAD_TONE, type PeriodKey } from "../services/capacity";
import { AssignTaskDialog, SUPPORT_LABEL, SupportActionDialog } from "./team-actions";
import { EscalationList, TeamTaskList } from "./workload-lists";

const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "fortnight", label: "Next 2 weeks" },
  { value: "month", label: "This month" },
];

export function UtilisationBar({ row }: { row: TeamMemberRow }) {
  const u = row.capacity.utilisation;
  if (u === null) return <Badge tone="neutral">Capacity Unknown</Badge>;
  return (
    <span className="flex w-40 items-center gap-2">
      <ProgressBar value={Math.min(u, 100)} tone={row.capacity.status === "over" ? "amber" : "teal"} label={`${row.user.firstName} capacity utilisation`} />
      <span className={row.capacity.status === "over" ? "w-11 text-right text-[13px] font-medium text-danger-fg tabular" : "w-11 text-right text-[13px] tabular"}>{Math.round(u)}%</span>
    </span>
  );
}

function CapacityChart({ rows, healthy, approaching }: { rows: TeamMemberRow[]; healthy: number; approaching: number }) {
  const data = rows.filter((r) => r.capacity.utilisation !== null).map((r) => ({ name: `${r.user.firstName} ${r.user.lastName.charAt(0)}.`, value: Math.round(r.capacity.utilisation!), status: r.capacity.status }));
  const colour = { over: "#b42318", approaching: "#e0a526", healthy: "#00a7a0", available: "#2fc3d5", unknown: "#8b96a3" } as const;
  if (!data.length) return <p className="text-sm text-slate">No capacity data recorded yet.</p>;
  return (
    <div className="w-full" style={{ height: Math.max(180, data.length * 30) }} role="img" aria-label={`Capacity utilisation: ${data.map((d) => `${d.name} ${d.value}%`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
          <XAxis type="number" domain={[0, (max: number) => Math.max(120, max + 10)]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 11, fill: "var(--color-slate)" }} axisLine={{ stroke: "var(--color-line)" }} tickLine={false} />
          <YAxis type="category" dataKey="name" width={86} tick={{ fontSize: 12, fill: "var(--color-graphite)" }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "var(--color-line-soft)" }} contentStyle={{ borderRadius: 0, border: "1px solid var(--color-line)", fontSize: 12, background: "var(--color-white)" }} formatter={(v) => [`${v}%`, "Utilisation"]} />
          <ReferenceLine x={healthy} stroke="var(--color-steel)" strokeDasharray="3 3" />
          <ReferenceLine x={approaching} stroke="#b42318" strokeDasharray="3 3" />
          <Bar dataKey="value" barSize={14} animationDuration={500}>
            {data.map((d) => <Cell key={d.name} fill={colour[d.status]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TeamPerformance() {
  const router = useRouter();
  const [period, setPeriod] = useState<PeriodKey>("fortnight");
  const [department, setDepartment] = useState("");
  const [employee, setEmployee] = useState("");
  const [taskStatus, setTaskStatus] = useState<"" | TaskStatus>("");
  const [query, setQuery] = useState("");
  const [workTab, setWorkTab] = useState("overdue");
  const [assigning, setAssigning] = useState(false);
  const [support, setSupport] = useState(false);
  const data = useTeamData(period);
  const resolve = useAppMutation({ mutationFn: (id: string) => repositories.team.updateSupportAction(id, { status: "resolved" }), invalidate: ["work"], success: "Marked as resolved" });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.team.deleteSupportAction(id), invalidate: ["work"], success: "Record deleted" });

  if (!data.permissionsLoading && !data.authorised) {
    return (
      <PerformanceShell ownFilters>
        <div className="border border-line bg-white"><EmptyState icon={Lock} title="For managers" description="Team Performance shows information about your reporting line. Switch the demo role to Manager to explore it." /></div>
      </PerformanceShell>
    );
  }

  return (
    <PerformanceShell ownFilters description="See how your team is delivering, whether workload is fair, and where support is needed.">
      <p className="flex items-start gap-2 text-[13px] text-slate">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden />
        Outcomes and capacity, not activity. No activity monitoring, presence tracking or task-count rankings. Over-capacity is a workload risk to manage, not a performance judgement. Personal notes are never shown.
      </p>

      <QueryBoundary queries={data.queries} skeleton={<div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[112px]" />)}</div><Skeleton className="h-72" /></div>}>
        {() => {
          const org = data.org!;
          const filtered = data.rows.filter((r) => (!department || r.user.departmentId === department) && (!employee || r.user.id === employee));
          const tableRows = filtered.filter((r) => !query || `${r.user.firstName} ${r.user.lastName} ${r.user.jobTitle} ${r.department}`.toLowerCase().includes(query.toLowerCase()));
          const members = data.snapshot!.members;
          const scope = new Set(filtered.map((r) => r.user.id));
          const items = data.snapshot!.items.filter((t) => scope.has(t.userId) && (!taskStatus || t.status === taskStatus));

          const kpiScores = filtered.map((r) => r.kpi.score).filter((s): s is number => s !== null);
          const due = filtered.reduce((s, r) => s + r.delivery.due, 0);
          const done = filtered.reduce((s, r) => s + r.delivery.completed, 0);
          const known = filtered.filter((r) => r.capacity.utilisation !== null);
          const totalAvailable = known.reduce((s, r) => s + (r.capacity.available ?? 0), 0);
          const totalAssigned = known.reduce((s, r) => s + r.capacity.assigned, 0);
          const risks = filtered.filter((r) => r.capacity.status === "over");
          const blocked = items.filter((t) => t.status === "blocked");

          const lists: Record<string, typeof items> = {
            assigned: items.filter((t) => t.status === "not-started"),
            progress: items.filter((t) => t.status === "in-progress"),
            completed: filtered.flatMap((r) => r.delivery.completedItems).filter((t) => !taskStatus || t.status === taskStatus),
            upcoming: filtered.flatMap((r) => r.delivery.upcoming).filter((t) => !taskStatus || t.status === taskStatus),
            overdue: filtered.flatMap((r) => r.delivery.overdue).filter((t) => !taskStatus || t.status === taskStatus),
            blocked,
          };
          const escalations = filtered.flatMap((r) => r.delivery.escalations);

          const columns: ColumnDef<TeamMemberRow, unknown>[] = [
            { id: "employee", header: "Employee", accessorFn: (r) => `${r.user.firstName} ${r.user.lastName}`, cell: ({ row }) => <span className="text-navy">{row.original.user.firstName} {row.original.user.lastName}</span> },
            { id: "position", header: "Position", accessorFn: (r) => r.user.jobTitle },
            { id: "department", header: "Department", accessorFn: (r) => r.department },
            { id: "kpi", header: "KPI Achievement", accessorFn: (r) => r.kpi.score ?? -1, cell: ({ row }) => (row.original.kpi.score === null ? <Badge tone="amber">{row.original.kpi.agreement ? STATUS_LABEL[row.original.kpi.agreement.status] : "No agreement"}</Badge> : <span className="tabular">{Math.round(row.original.kpi.score)}%</span>) },
            { id: "commitments", header: "Commitments", accessorFn: (r) => r.commitments, cell: ({ getValue }) => <span className="tabular">{getValue() as number}</span> },
            { id: "delivery", header: "Delivery", accessorFn: (r) => r.delivery.progress ?? -1, cell: ({ row }) => (row.original.delivery.progress === null ? <span className="text-xs text-slate">Nothing due</span> : <span className="tabular">{row.original.delivery.completed}/{row.original.delivery.due}</span>) },
            { id: "capacity", header: "Capacity", accessorFn: (r) => r.capacity.utilisation ?? -1, cell: ({ row }) => <UtilisationBar row={row.original} /> },
            { id: "blockers", header: "Blockers", accessorFn: (r) => r.delivery.blocked.length, cell: ({ getValue }) => ((getValue() as number) ? <Badge tone="danger">{getValue() as number}</Badge> : <span className="text-slate">0</span>) },
            { id: "status", header: "Workload", accessorFn: (r) => r.capacity.status, cell: ({ row }) => <Badge tone={WORKLOAD_TONE[row.original.capacity.status]}>{WORKLOAD_LABEL[row.original.capacity.status]}</Badge> },
          ];

          return (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
                <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-4">
                  <Select aria-label="Team or department" value={department} onChange={(e) => setDepartment(e.target.value)}><option value="">All departments</option>{data.departments.filter((d) => data.rows.some((r) => r.user.departmentId === d.id)).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
                  <Select aria-label="Reporting period" value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)}>{PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>
                  <Select aria-label="Employee" value={employee} onChange={(e) => setEmployee(e.target.value)}><option value="">All team members</option>{members.map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}</Select>
                  <Select aria-label="Task status" value={taskStatus} onChange={(e) => setTaskStatus(e.target.value as TaskStatus | "")}><option value="">All task statuses</option>{Object.entries(TASK_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                </div>
                <div className="flex gap-3">
                  <Button variant="secondary" onClick={() => setSupport(true)}>Record support action</Button>
                  <Button onClick={() => setAssigning(true)}><Plus /> Assign commitment</Button>
                </div>
              </div>
              <p className="text-xs text-slate">{formatDate(data.range.start)} – {formatDate(data.range.end)} · {filtered.length} team member{filtered.length === 1 ? "" : "s"} in your reporting line</p>

              <section aria-label="Team overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <MetricCard icon={Target} value={kpiScores.length ? `${Math.round(average(kpiScores))}%` : "—"} label="Team KPI Achievement" footer={<span className="text-xs text-slate">{kpiScores.length} signed agreements</span>} />
                <MetricCard icon={PackageCheck} value={due ? `${Math.round((done / due) * 100)}%` : "—"} label="Delivery Progress" footer={<span className="text-xs text-slate">{done} of {due} commitments due</span>} />
                <MetricCard icon={Gauge} value={totalAvailable ? `${Math.round((totalAssigned / totalAvailable) * 100)}%` : "—"} label="Team Capacity Utilisation" footer={<span className="text-xs text-slate">{Math.round(totalAssigned)} h of {Math.round(totalAvailable)} h · {filtered.length - known.length} unknown</span>} />
                <MetricCard icon={AlertOctagon} value={String(blocked.length)} label="Blocked Tasks" footer={<Badge tone={blocked.length ? "danger" : "success"}>{blocked.length ? "Needs intervention" : "None"}</Badge>} />
                <MetricCard icon={Users} value={String(risks.length)} label="Capacity Risks" footer={<span className="text-xs text-slate">{risks.length ? risks.map((r) => r.user.firstName).join(", ") : "No one over capacity"}</span>} />
              </section>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                <SectionCard title="Team Capacity" description={`Healthy ≤ ${org.capacityHealthyMax}% · Approaching ≤ ${org.capacityApproachingMax}% · Over above ${org.capacityApproachingMax}%. Workload indicators, not ratings.`}>
                  <CapacityChart rows={filtered} healthy={org.capacityHealthyMax} approaching={org.capacityApproachingMax} />
                </SectionCard>
                <SectionCard title="Capacity by person" description="Available = scheduled hours − approved leave − known commitments.">
                  <ul className="divide-y divide-line">
                    {filtered.map((r) => (
                      <li key={r.user.id}>
                        <Link href={`/performance/team/${r.user.id}`} className="flex flex-wrap items-center gap-3 py-2.5 text-sm hover:text-teal-strong">
                          <span className="min-w-36 flex-1"><span className="block text-navy">{r.user.firstName} {r.user.lastName}</span><span className="block text-xs text-slate">{r.user.jobTitle}</span></span>
                          <span className="w-28 text-xs text-slate tabular">{r.capacity.available === null ? "No capacity data" : `${Math.round(r.capacity.assigned)} / ${Math.round(r.capacity.available)} h`}{r.capacity.unestimated ? ` · ${r.capacity.unestimated} unestimated` : ""}</span>
                          <span className="w-24 text-xs text-slate">{r.delivery.upcoming.length} due in 7 days</span>
                          <Badge tone={WORKLOAD_TONE[r.capacity.status]}>{WORKLOAD_LABEL[r.capacity.status]}{r.capacity.utilisation !== null ? ` · ${Math.round(r.capacity.utilisation)}%` : ""}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              </div>

              <SectionCard title="Team Members" description="Select a team member for their authorised work, KPI and capacity details." action={<SearchField className="w-64" value={query} onChange={setQuery} label="Search team members" placeholder="Search team members..." />} bodyClassName="px-0 pb-0">
                {tableRows.length === 0 ? <NoResults onReset={() => { setQuery(""); setDepartment(""); setEmployee(""); }} /> : (
                  <DataTable caption="Team members" data={tableRows} columns={columns} getRowId={(r) => r.user.id} initialSorting={[{ id: "capacity", desc: true }]} onRowClick={(r) => router.push(`/performance/team/${r.user.id}`)} />
                )}
              </SectionCard>

              <SectionCard title="Delivery & Workload" description="From My Work. Employee-owned records are read-only; you can change only commitments you assigned.">
                <div className="mb-3 border-b border-line">
                  <AnimatedTabs
                    label="Workload views"
                    active={workTab}
                    onChange={setWorkTab}
                    items={[
                      { label: "Overdue", value: "overdue", count: lists.overdue!.length },
                      { label: "Upcoming", value: "upcoming", count: lists.upcoming!.length },
                      { label: "Blocked", value: "blocked", count: lists.blocked!.length },
                      { label: "In progress", value: "progress", count: lists.progress!.length },
                      { label: "Assigned", value: "assigned", count: lists.assigned!.length },
                      { label: "Completed", value: "completed", count: lists.completed!.length },
                      { label: "Escalations", value: "escalations", count: escalations.length },
                    ]}
                  />
                </div>
                <div role="tabpanel">
                  {workTab === "escalations" ? <EscalationList entries={escalations} members={members} /> : <TeamTaskList tasks={lists[workTab] ?? []} members={members} empty="Nothing in this view." />}
                </div>
              </SectionCard>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <SectionCard title="Performance Against KPIs" description="From the KPI module. Open an agreement to review, sign or assess it." href="/kpis/team" linkLabel="Team KPIs">
                  <ul className="divide-y divide-line">
                    {filtered.map((r) => (
                      <li key={r.user.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                        <span className="min-w-36 flex-1 text-navy">{r.user.firstName} {r.user.lastName}</span>
                        {r.kpi.agreement ? <Badge tone={STATUS_TONE[r.kpi.agreement.status]}>{STATUS_LABEL[r.kpi.agreement.status]}</Badge> : <Badge tone="amber">No agreement</Badge>}
                        <span className="w-14 text-right tabular">{r.kpi.score === null ? "—" : `${Math.round(r.kpi.score)}%`}</span>
                        <span className="w-40 text-xs text-slate">{r.kpi.attention.length ? `${r.kpi.attention.length} objective(s) need attention` : r.kpi.reviewDue ? "Quarterly review due" : ""}</span>
                        {r.kpi.agreement ? <Link className="text-xs font-medium text-teal-strong hover:text-navy" href={`/kpis/${r.kpi.agreement.id}`}>Open agreement</Link> : null}
                        {r.kpi.agreement ? <Link className="text-xs font-medium text-teal-strong hover:text-navy" href={`/kpis/${r.kpi.agreement.id}/evidence`}>Evidence</Link> : null}
                      </li>
                    ))}
                  </ul>
                </SectionCard>
                <SectionCard title="Support actions" description="What you have done to address workload and blockers.">
                  {data.snapshot!.supportActions.length === 0 ? <p className="py-4 text-sm text-slate">No support actions recorded.</p> : (
                    <ul className="max-h-96 divide-y divide-line overflow-y-auto">
                      {[...data.snapshot!.supportActions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a) => {
                        const u = members.find((m) => m.id === a.employeeId);
                        return (
                          <li key={a.id} className="flex items-start gap-2 py-2.5 text-sm">
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2 text-navy">{u ? `${u.firstName} ${u.lastName}` : "—"} <Badge className="h-5 text-[11px]">{SUPPORT_LABEL[a.type]}</Badge>{a.status === "open" ? <Badge tone="amber" className="h-5 text-[11px]">Open</Badge> : null}</span>
                              <span className="block text-[13px] text-graphite">{a.note}</span>
                              <span className="block text-xs text-slate">{formatDate(a.createdAt)}</span>
                            </span>
                            {a.status === "open" ? <Button size="sm" variant="ghost" onClick={() => resolve.mutate(a.id)}>Resolve</Button> : null}
                            {a.type !== "reassigned" && a.type !== "reprioritised" ? <Button size="icon-sm" variant="ghost" aria-label="Delete support action" onClick={() => remove.mutate(a.id)}><Trash2 /></Button> : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </SectionCard>
              </div>
              {assigning ? <AssignTaskDialog members={members} onOpenChange={setAssigning} /> : null}
              {support ? <SupportActionDialog members={members} onOpenChange={setSupport} /> : null}
            </div>
          );
        }}
      </QueryBoundary>
    </PerformanceShell>
  );
}
