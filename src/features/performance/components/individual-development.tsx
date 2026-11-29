"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Award, Briefcase, CalendarDays, CheckCircle2, Code2, FileText, GraduationCap, Layers, MoreHorizontal, Pencil, Plus, Trash2, Undo2, Users, Factory } from "lucide-react";
import { useState } from "react";
import { MetricCard, ProgressRing } from "@/components/charts/charts";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { SectionCard, StatusBadge } from "@/components/common/section";
import { EmptyState, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge, ProgressBar } from "@/components/ui/display";
import { Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useCurrentUser, useFundingRequests } from "@/hooks/use-data";
import { dueStatus, formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { formatCurrency } from "@/lib/utils";
import type { ExternalTraining, FundingRequest } from "@/types/domain";
import { usePerformanceBundle } from "../hooks/use-performance-bundle";
import { externalLearningBudget, teamMetrics } from "../services/metrics";
import { ExternalTrainingDialog, FundingRequestDialog, MyRequestsDialog } from "./performance-dialogs";
import { DevelopmentPlanCard } from "./performance-tabs";
import { PerformanceShell } from "./performance-shell";

const FOCUS = [
  { key: "Business & Leadership", icon: Briefcase },
  { key: "Technology & Digital", icon: Code2 },
  { key: "Operations & Industry", icon: Factory },
  { key: "Professional Certifications", icon: Users },
] as const;

export function IndividualDevelopment() {
  const { queries, bundle } = usePerformanceBundle();
  const funding = useFundingRequests();
  const { data: user } = useCurrentUser();
  const [dialog, setDialog] = useState<{ record?: ExternalTraining } | null>(null);
  const [withdrawing, setWithdrawing] = useState<ExternalTraining | null>(null);
  const [deleting, setDeleting] = useState<ExternalTraining | null>(null);
  const [requestDialog, setRequestDialog] = useState<{ request?: FundingRequest } | null>(null);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const withdraw = useAppMutation({ mutationFn: (id: string) => repositories.performance.updateExternalTraining(id, { status: "withdrawn" }), invalidate: ["performance"], success: "Programme withdrawn" });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.performance.deleteExternalTraining(id), invalidate: ["performance"], success: "Planned record removed" });
  const toggleMilestone = useAppMutation({
    mutationFn: (v: { record: ExternalTraining; id: string; done: boolean }) => repositories.performance.updateExternalTraining(v.record.id, { milestones: v.record.milestones.map((m) => (m.id === v.id ? { ...m, done: v.done } : m)) }),
    invalidate: ["performance"],
    success: (_r, v) => (v.done ? "Milestone completed" : "Milestone reopened"),
  });

  const columns: ColumnDef<ExternalTraining, unknown>[] = [
    {
      id: "programme",
      header: "Programme / Certification",
      accessorFn: (t) => t.programme,
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center bg-mist">
            {row.original.type === "Academic" ? <GraduationCap className="size-5 text-teal-strong" strokeWidth={1.5} /> : <Award className="size-5 text-teal-strong" strokeWidth={1.5} />}
          </span>
          <span className="max-w-[260px] text-navy">{row.original.programme}</span>
        </span>
      ),
    },
    { id: "provider", header: "Provider", accessorFn: (t) => t.provider, cell: ({ getValue }) => <span className="block max-w-[160px] text-[13px]">{getValue() as string}</span> },
    { id: "type", header: "Type", accessorFn: (t) => t.type, cell: ({ getValue }) => <Badge tone="info">{getValue() as string}</Badge> },
    {
      id: "progress",
      header: "Progress",
      accessorFn: (t) => t.progress,
      cell: ({ row }) => (
        <span className="flex w-36 items-center gap-2">
          <ProgressBar value={row.original.progress} label={`${row.original.programme} progress`} />
          <span className="w-9 text-right text-[13px] tabular">{row.original.progress}%</span>
        </span>
      ),
    },
    { id: "target", header: "Target Completion", accessorFn: (t) => t.targetCompletion, cell: ({ row }) => formatDate(row.original.targetCompletion) },
    { id: "status", header: "Status", accessorFn: (t) => t.status, cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      size: 48,
      cell: ({ row }) => {
        const t = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${t.programme}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => setDialog({ record: t })}><Pencil /> Edit & update progress</DropdownMenuItem>
              {t.status === "in-progress" ? <><DropdownMenuSeparator /><DropdownMenuItem destructive onSelect={() => setWithdrawing(t)}><Undo2 /> Withdraw</DropdownMenuItem></> : null}
              {t.status === "planned" ? <><DropdownMenuSeparator /><DropdownMenuItem destructive onSelect={() => setDeleting(t)}><Trash2 /> Remove</DropdownMenuItem></> : null}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <PerformanceShell description="Track individual development, external learning and professional growth across the team.">
      <QueryBoundary queries={[...queries, funding]}>
        {() => {
          const b = bundle!;
          const m = teamMetrics(b);
          const budget = externalLearningBudget(b);
          const mine = b.training.filter((t) => t.userId === user?.id);
          const visible = showAll ? mine : mine.filter((t) => t.status !== "withdrawn");
          const milestones = mine
            .filter((t) => t.status === "in-progress")
            .flatMap((t) => t.milestones.filter((ms) => !ms.done).map((ms) => ({ ms, record: t })))
            .sort((a, z) => a.ms.dueDate.localeCompare(z.ms.dueDate))
            .slice(0, 4);
          const plan = b.plans.find((p) => p.userId === user?.id && p.status !== "archived");
          const myRequests = funding.data!.filter((r) => r.userId === user?.id).sort((a, z) => z.createdAt.localeCompare(a.createdAt));
          return (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <MetricCard icon={GraduationCap} value={String(m.activeExternalPlans)} label="Active External Learning Plans" footer={<span className="text-xs text-slate">Across {new Set(b.training.filter((t) => t.status === "in-progress").map((t) => t.userId)).size} people</span>} />
                <MetricCard icon={Award} value={String(m.certificationsInProgress)} label="Certifications in Progress" />
                <MetricCard icon={Layers} value={String(m.academicProgrammes)} label="Academic Programmes" sublabel="(Honours / Master's / MBA)" />
                <MetricCard icon={CheckCircle2} value={String(m.completedThisPeriod)} label="Completed (Last 12 Months)" />
                <MetricCard icon={Users} value={`${Math.round(m.developmentAdherence)}%`} label="Development Plan Adherence" footer={<span className="text-xs text-slate">Approved plans with no overdue milestones</span>} />
              </div>

              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
                <SectionCard
                  title="My External Training"
                  description="External academic qualifications, professional certifications and approved training."
                  action={
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-xs text-slate"><Checkbox checked={showAll} onCheckedChange={(v) => setShowAll(v === true)} /> Show withdrawn</label>
                      <Button size="sm" onClick={() => setDialog({})}><Plus /> Add</Button>
                    </div>
                  }
                  bodyClassName="px-0"
                >
                  <DataTable caption="My external training" data={visible} columns={columns} getRowId={(t) => t.id} initialSorting={[{ id: "target", desc: false }]} empty={<EmptyState icon={GraduationCap} title="No external training recorded" description="Add your studies and certifications to track progress." />} />
                </SectionCard>

                <div className="flex flex-col gap-5">
                  <SectionCard title="External Learning Budget" description="Team allocation for the last 12 months">
                    <div className="flex items-center gap-6">
                      <ProgressRing value={budget.percent} size={128} sublabel="Utilised" />
                      <dl className="flex-1 space-y-2.5 text-sm">
                        {[["Allocated", budget.allocated, "bg-teal-strong"], ["Utilised", budget.utilised, "bg-cyan"], ["Available", budget.available, "bg-line"]].map(([k, v, c]) => (
                          <div key={k as string} className="flex items-center gap-2">
                            <span className={`size-3 ${c}`} aria-hidden />
                            <dt className="flex-1 text-graphite">{k}</dt>
                            <dd className="font-medium text-navy tabular">{formatCurrency(v as number)}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </SectionCard>
                  <SectionCard title="Upcoming Milestones">
                    {milestones.length === 0 ? <p className="py-4 text-sm text-slate">No open milestones.</p> : (
                      <ul className="divide-y divide-line">
                        {milestones.map(({ ms, record }) => {
                          const due = dueStatus(ms.dueDate);
                          return (
                            <li key={`${record.id}-${ms.id}`} className="flex items-center gap-3 py-2.5 text-sm">
                              <Checkbox aria-label={`Mark ${ms.title} as done`} checked={ms.done} onCheckedChange={(v) => toggleMilestone.mutate({ record, id: ms.id, done: v === true })} />
                              <CalendarDays className="size-5 shrink-0 text-teal" strokeWidth={1.5} aria-hidden />
                              <span className="min-w-0 flex-1"><span className="block truncate text-navy">{ms.title}</span><span className="block text-xs text-slate">{formatDate(ms.dueDate, "EEE, dd MMM yyyy")}</span></span>
                              <Badge tone={due.tone === "overdue" ? "danger" : "amber"}>{due.label}</Badge>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </SectionCard>
                </div>
              </div>

              <div className="grid gap-5 xl:grid-cols-3">
                <DevelopmentPlanCard plan={plan} title="Individual Development Plan" description="Agreed external learning and professional growth for my role." />
                <SectionCard title="External Learning Focus Areas" description="Strategic capabilities we are building across the team.">
                  <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
                    {FOCUS.map(({ key, icon: Icon }) => (
                      <li key={key} className="flex flex-col items-center gap-2 bg-white px-2 py-4 text-center">
                        <Icon className="size-7 text-teal-strong" strokeWidth={1.3} aria-hidden />
                        <span className="text-[13px] leading-tight text-graphite">{key}</span>
                        <span className="text-lg text-navy tabular">{b.training.filter((t) => t.focusArea === key && t.status === "in-progress").length}</span>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
                <SectionCard title="Support & Approvals" description="Manage requests, funding and related documents.">
                  <div className="flex flex-col gap-3 sm:flex-row xl:flex-col 2xl:flex-row">
                    <Button className="flex-1" onClick={() => setRequestDialog({})}><Plus /> Request External Training</Button>
                    <Button className="flex-1" variant="secondary" onClick={() => setRequestsOpen(true)}><FileText /> My Requests ({myRequests.length})</Button>
                  </div>
                  <p className="mt-3 text-xs text-slate">Requests are recorded in the demo. Approval routing will be handled by the backend workflow service.</p>
                </SectionCard>
              </div>

              <MyRequestsDialog open={requestsOpen} onOpenChange={setRequestsOpen} requests={myRequests} onEdit={(r) => { setRequestsOpen(false); setRequestDialog({ request: r }); }} />
            </div>
          );
        }}
      </QueryBoundary>
      <ExternalTrainingDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} record={dialog?.record} />
      <FundingRequestDialog open={!!requestDialog} onOpenChange={(o) => !o && setRequestDialog(null)} request={requestDialog?.request} />
      <ConfirmationDialog open={!!withdrawing} onOpenChange={(o) => !o && setWithdrawing(null)} destructive title="Withdraw from programme?" description={`“${withdrawing?.programme}” will be marked as withdrawn. The record and history are kept.`} confirmLabel="Withdraw" onConfirm={() => withdraw.mutateAsync(withdrawing!.id)} />
      <ConfirmationDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} destructive title="Remove planned training?" description={`“${deleting?.programme}” will be removed.`} confirmLabel="Remove" onConfirm={() => remove.mutateAsync(deleting!.id)} />
    </PerformanceShell>
  );
}
