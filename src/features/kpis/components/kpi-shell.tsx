"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { DataTable } from "@/components/common/data-table";
import { EmptyState } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Badge, ProgressBar } from "@/components/ui/display";
import { usePermissions } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { downloadTextFile, toCsv } from "@/lib/utils";
import type { KpiAgreement, User } from "@/types/domain";
import { agreementScore, nextAction, STATUS_LABEL, STATUS_TONE } from "../services/kpi-logic";
import { AgreementFormDialog } from "./kpi-dialogs";

export const KPI_TABS = [
  { label: "My KPIs", href: "/kpis" },
  { label: "Team KPIs", href: "/kpis/team" },
  { label: "Approvals", href: "/kpis/approvals" },
  { label: "History", href: "/kpis/history" },
  { label: "Work & evidence", href: "/kpis/work" },
];

export function KpiShell({ children }: { children: React.ReactNode }) {
  const { can } = usePermissions();
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-5">
      <PageHero title="KPIs" description="Digital KPI agreements: agree objectives, sign off, track progress and complete reviews in one traceable record." />
      <div className="flex flex-col gap-3 border-b border-line md:flex-row md:items-end md:justify-between">
        <AnimatedTabs label="KPI sections" items={KPI_TABS} />
        {can("kpi.manage-team") ? (
          <div className="pb-3">
            <Button onClick={() => setCreating(true)}>
              <Plus /> New KPI Agreement
            </Button>
          </div>
        ) : null}
      </div>
      {children}
      {creating ? <AgreementFormDialog open onOpenChange={setCreating} /> : null}
    </div>
  );
}

export function StatusPill({ agreement }: { agreement: KpiAgreement }) {
  return <Badge tone={STATUS_TONE[agreement.status]}>{STATUS_LABEL[agreement.status]}</Badge>;
}

export function personName(users: User[], id: string) {
  const u = users.find((x) => x.id === id);
  return u ? `${u.firstName} ${u.lastName}` : "—";
}

/** Exports a signed or completed agreement as a CSV record. */
export function exportAgreement(a: KpiAgreement, users: User[]) {
  const finalFor = (id: string) => a.finalAssessment?.managerRatings.find((r) => r.objectiveId === id)?.rating ?? "";
  const selfFor = (id: string) => a.finalAssessment?.selfRatings.find((r) => r.objectiveId === id)?.rating ?? "";
  const rows = a.objectives.map((o) => ({
    Agreement: a.title,
    Employee: personName(users, a.employeeId),
    Manager: personName(users, a.managerId),
    Cycle: a.cycle,
    Version: a.version,
    Status: STATUS_LABEL[a.status],
    Objective: o.title,
    "Focus area": o.focusArea,
    "Weight %": o.weight,
    Target: `${o.target} ${o.unit}`,
    Actual: `${o.actual} ${o.unit}`,
    "Self rating": selfFor(o.id),
    "Manager rating": finalFor(o.id),
    "Overall rating": a.finalAssessment?.overallRating ?? "",
    "Employee disagreement": a.finalAssessment?.disagreement ?? "",
    Attestations: a.attestations.map((s) => `${s.role} ${s.userName} v${s.agreementVersion} ${s.signedAt} (demo)`).join(" | "),
  }));
  downloadTextFile(`kpi-agreement-${a.cycle}-${personName(users, a.employeeId).replace(/\s+/g, "-").toLowerCase()}.csv`, toCsv(rows));
}

export function AgreementsTable({ data, users, caption, empty, showEmployee = true, showNext = true }: { data: KpiAgreement[]; users: User[]; caption: string; empty?: React.ReactNode; showEmployee?: boolean; showNext?: boolean }) {
  const router = useRouter();
  const columns: ColumnDef<KpiAgreement, unknown>[] = [
    ...(showEmployee
      ? [{ id: "employee", header: "Employee", accessorFn: (a: KpiAgreement) => personName(users, a.employeeId), cell: ({ row }: { row: { original: KpiAgreement } }) => <span><span className="block text-navy">{personName(users, row.original.employeeId)}</span><span className="block text-xs text-slate">{users.find((u) => u.id === row.original.employeeId)?.jobTitle}</span></span> } as ColumnDef<KpiAgreement, unknown>]
      : []),
    { id: "title", header: "Agreement", accessorFn: (a) => a.title, cell: ({ row }) => <span><span className="block text-navy">{row.original.title}</span><span className="block text-xs text-slate">Cycle {row.original.cycle} · v{row.original.version}</span></span> },
    { id: "status", header: "Status", accessorFn: (a) => STATUS_LABEL[a.status], cell: ({ row }) => <StatusPill agreement={row.original} /> },
    {
      id: "score",
      header: "Score",
      accessorFn: (a) => agreementScore(a),
      cell: ({ row }) => (
        <span className="flex w-32 items-center gap-2">
          <ProgressBar value={agreementScore(row.original)} label="Agreement score" />
          <span className="w-9 text-right text-[13px] tabular">{Math.round(agreementScore(row.original))}%</span>
        </span>
      ),
    },
    ...(showNext
      ? [{ id: "next", header: "Next step", accessorFn: (a: KpiAgreement) => nextAction(a).label, cell: ({ row }: { row: { original: KpiAgreement } }) => { const n = nextAction(row.original); return n.party ? <span className="text-[13px]"><span className="block text-graphite">{n.label}</span><span className="block text-xs text-slate">by {n.party === "employee" ? personName(users, row.original.employeeId) : personName(users, row.original.managerId)}</span></span> : <span className="text-xs text-slate">{row.original.completedAt ? `Completed ${formatDate(row.original.completedAt)}` : "—"}</span>; } } as ColumnDef<KpiAgreement, unknown>]
      : []),
  ];
  return (
    <DataTable
      caption={caption}
      data={data}
      columns={columns}
      getRowId={(a) => a.id}
      onRowClick={(a) => router.push(`/kpis/${a.id}`)}
      empty={empty ?? <EmptyState title="No agreements" />}
    />
  );
}
