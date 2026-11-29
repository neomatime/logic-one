"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { CalendarClock, MoreHorizontal, Pencil, Undo2, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { SearchField } from "@/components/common/search-field";
import { StatusBadge } from "@/components/common/section";
import { NoResults, QueryBoundary, TableSkeleton, EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { AnimatedTabs } from "@/components/animations/animated-tabs";
import { useAppMutation, useCurrentUser, useDeclarations, useObligations, usePermissions, useUsers } from "@/hooks/use-data";
import { dueStatus, formatDate, nextAnniversary } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { ComplianceObligation, Declaration } from "@/types/domain";
import { currentDeclaration, DOMAINS } from "../services/selectors";
import { ComplianceShell } from "./compliance-shell";
import { DeclarationDialog, KIND_LABEL, ObligationDialog, RequestDeclarationDialog } from "./obligation-dialogs";

export function ObligationsPage() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const obligations = useObligations();
  const declarations = useDeclarations();
  const users = useUsers();
  const { can } = usePermissions();
  const manage = can("compliance.manage") || can("compliance.assign");
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("active");
  const [domain, setDomain] = useState("");
  const [editing, setEditing] = useState<ComplianceObligation | null>(null);
  const [withdrawing, setWithdrawing] = useState<ComplianceObligation | null>(null);
  const [declaring, setDeclaring] = useState<Declaration | null>(null);
  const [requesting, setRequesting] = useState(false);

  const update = useAppMutation({
    mutationFn: (v: { id: string; status: ComplianceObligation["status"] }) => repositories.compliance.updateObligation(v.id, { status: v.status }),
    invalidate: ["compliance"],
    success: "Status updated",
  });
  const withdraw = useAppMutation({
    mutationFn: (v: { id: string; reason: string }) => repositories.compliance.withdrawObligation(v.id, v.reason),
    invalidate: ["compliance"],
    success: "Assignment withdrawn and recorded in the audit log",
  });

  const userName = (id: string) => {
    const u = users.data?.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : "—";
  };

  const primaryAction = (o: ComplianceObligation) => {
    if (o.status === "completed" || o.status === "withdrawn" || o.assigneeId !== user?.id) return null;
    if (o.kind === "policy-acknowledgement") return <Button size="sm" variant="secondary" onClick={() => router.push(`/compliance/policies?policy=${o.linkedPolicyId}`)}>Review policy</Button>;
    if (o.kind === "training") return <Button size="sm" variant="secondary" onClick={() => router.push(`/learning/library/${o.linkedCourseId}`)}>Open course</Button>;
    if (o.kind === "declaration") {
      const d = declarations.data?.find((x) => x.id === o.linkedDeclarationId);
      return d ? <Button size="sm" onClick={() => setDeclaring(d)}>Complete declaration</Button> : null;
    }
    return o.status === "open" ? (
      <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: o.id, status: "in-progress" })}>Start</Button>
    ) : (
      <Button size="sm" onClick={() => update.mutate({ id: o.id, status: "completed" })}>Mark complete</Button>
    );
  };

  const columns: ColumnDef<ComplianceObligation, unknown>[] = [
    {
      id: "title",
      header: "Obligation",
      accessorFn: (o) => o.title,
      cell: ({ row }) => (
        <span>
          <span className="block text-navy">{row.original.title}</span>
          <span className="block max-w-[420px] truncate text-xs text-slate">{row.original.withdrawnReason ? `Withdrawn: ${row.original.withdrawnReason}` : row.original.description}</span>
        </span>
      ),
    },
    { id: "kind", header: "Type", accessorFn: (o) => KIND_LABEL[o.kind], cell: ({ getValue }) => <Badge>{getValue() as string}</Badge> },
    { id: "domain", header: "Domain", accessorFn: (o) => o.domain },
    ...(scope === "all" ? [{ id: "assignee", header: "Assignee", accessorFn: (o: ComplianceObligation) => userName(o.assigneeId) } as ColumnDef<ComplianceObligation, unknown>] : []),
    {
      id: "due",
      header: "Due",
      accessorFn: (o) => o.dueDate,
      cell: ({ row }) => {
        const o = row.original;
        if (o.status === "completed" || o.status === "withdrawn") return <span className="text-slate">{formatDate(o.dueDate)}</span>;
        const d = dueStatus(o.dueDate);
        return (
          <span className="block">
            <span className="block tabular">{formatDate(o.dueDate)}</span>
            <span className={d.tone === "overdue" ? "text-xs text-danger-fg" : d.tone === "today" || d.tone === "soon" ? "text-xs text-amber-fg" : "text-xs text-slate"}>{d.label}</span>
          </span>
        );
      },
    },
    { id: "status", header: "Status", accessorFn: (o) => o.status, cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableSorting: false,
      cell: ({ row }) => {
        const o = row.original;
        return (
          <span className="flex items-center justify-end gap-2">
            {primaryAction(o)}
            {manage && o.status !== "withdrawn" && o.status !== "completed" ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Manage ${o.title}`}>
                  <MoreHorizontal className="size-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={() => setEditing(o)}><Pencil /> Edit / reassign</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onSelect={() => setWithdrawing(o)}><Undo2 /> Withdraw assignment</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </span>
        );
      },
    },
  ];

  return (
    <ComplianceShell
      actions={
        manage ? (
          <Button variant="secondary" onClick={() => setRequesting(true)}>
            <UserPlus /> Request Declaration
          </Button>
        ) : undefined
      }
    >
      <QueryBoundary queries={[declarations]} skeleton={null}>
        {() => {
          const d = user ? currentDeclaration(user.id, declarations.data!) : undefined;
          const next = user ? nextAnniversary(new Date(user.employmentStartDate)) : null;
          const outstanding = d && !d.submittedAt;
          const due = outstanding ? dueStatus(d.dueDate) : null;
          return (
            <section aria-label="Annual declaration" className="flex flex-col gap-4 border border-line bg-white p-5 md:flex-row md:items-center">
              <CalendarClock className="size-9 shrink-0 text-teal" strokeWidth={1.3} aria-hidden />
              <div className="flex-1">
                <h2 className="text-lg text-navy">Annual Compliance Declaration</h2>
                <p className="text-sm text-slate">
                  Declarations are due each year on your employment anniversary ({next ? formatDate(next, "dd MMMM") : "—"}). This is separate from acknowledging individual policies.
                </p>
              </div>
              {outstanding ? (
                <div className="flex items-center gap-3">
                  <Badge tone={due?.tone === "overdue" ? "danger" : "amber"}>{due?.label}</Badge>
                  <Button onClick={() => setDeclaring(d)}>Complete declaration</Button>
                </div>
              ) : d ? (
                <div className="flex items-center gap-3">
                  <Badge tone="success">{d.cycleLabel} submitted {formatDate(d.submittedAt)}</Badge>
                  <Button variant="secondary" onClick={() => setDeclaring(d)}>View</Button>
                </div>
              ) : (
                <Badge>No declaration requested yet</Badge>
              )}
            </section>
          );
        }}
      </QueryBoundary>

      <div className="flex flex-col gap-3 border-b border-line lg:flex-row lg:items-end lg:justify-between">
        {manage ? (
          <AnimatedTabs label="Obligation scope" items={[{ label: "My Obligations", value: "mine" }, { label: "All Employees", value: "all" }]} active={scope} onChange={(v) => setScope(v as "mine" | "all")} />
        ) : (
          <h2 className="pb-3 text-[22px] font-normal text-navy">My Obligations</h2>
        )}
        <div className="grid grid-cols-2 gap-3 pb-3 sm:flex">
          <SearchField className="col-span-2 sm:w-64" value={query} onChange={setQuery} label="Search obligations" placeholder="Search obligations..." />
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-40">
            <option value="active">Open & in progress</option>
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="withdrawn">Withdrawn</option>
          </Select>
          <Select aria-label="Filter by domain" value={domain} onChange={(e) => setDomain(e.target.value)} className="sm:w-48">
            <option value="">All domains</option>
            {DOMAINS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="border border-line bg-white">
        <QueryBoundary queries={[obligations, users]} skeleton={<TableSkeleton />}>
          {() => {
            const base = obligations.data!.filter((o) => scope === "all" || o.assigneeId === user?.id);
            const rows = base.filter(
              (o) =>
                (!status || (status === "active" ? o.status === "open" || o.status === "in-progress" : o.status === status)) &&
                (!domain || o.domain === domain) &&
                (!query || o.title.toLowerCase().includes(query.toLowerCase()) || userName(o.assigneeId).toLowerCase().includes(query.toLowerCase())),
            );
            if (rows.length === 0)
              return query || domain || status !== "active" ? (
                <NoResults onReset={() => { setQuery(""); setDomain(""); setStatus("active"); }} />
              ) : (
                <EmptyState title="No open obligations" description="You are up to date with your compliance obligations." />
              );
            return <DataTable caption="Compliance obligations" data={rows} columns={columns} getRowId={(o) => o.id} initialSorting={[{ id: "due", desc: false }]} />;
          }}
        </QueryBoundary>
      </div>

      <ObligationDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} obligation={editing ?? undefined} />
      <DeclarationDialog key={declaring?.id ?? "none"} declaration={declaring} onOpenChange={(o) => !o && setDeclaring(null)} />
      <RequestDeclarationDialog open={requesting} onOpenChange={setRequesting} />
      <ConfirmationDialog
        open={!!withdrawing}
        onOpenChange={(o) => !o && setWithdrawing(null)}
        destructive
        requireReason
        reasonLabel="Reason for withdrawal"
        title="Withdraw this assignment?"
        description={`“${withdrawing?.title}” will be withdrawn for ${withdrawing ? userName(withdrawing.assigneeId) : ""}. The record is kept and an audit entry is created.`}
        confirmLabel="Withdraw"
        onConfirm={(reason) => withdraw.mutateAsync({ id: withdrawing!.id, reason })}
      />
    </ComplianceShell>
  );
}
