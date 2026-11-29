"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { MetricCard } from "@/components/charts/charts";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { DataTable } from "@/components/common/data-table";
import { StatusBadge } from "@/components/common/section";
import { EmptyState, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useComplianceAssessments, useIncidents, usePermissions, useUsers } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { ComplianceAssessment, Incident } from "@/types/domain";
import { DOMAINS } from "../services/selectors";
import { ComplianceShell } from "./compliance-shell";

const domainEnum = z.enum(["Regulatory", "Internal Governance", "Information Security", "Health, Safety & Environment", "Operational Controls"]);

/* Assessments --------------------------------------------------------------- */

const assessmentSchema = z
  .object({
    title: z.string().trim().min(4, "Enter a title"),
    domain: domainEnum,
    type: z.enum(["Internal", "External", "Self-assessment"]),
    scheduledFor: z.string().min(1, "Choose a date"),
    ownerId: z.string().min(1, "Choose an owner"),
    status: z.enum(["scheduled", "in-progress", "completed"]),
    score: z.string().optional(),
    findings: z.coerce.number<string | number>().int().min(0),
  })
  .refine((v) => v.status !== "completed" || (v.score !== undefined && v.score !== "" && Number(v.score) >= 0 && Number(v.score) <= 100), { message: "Enter a score between 0 and 100", path: ["score"] });

function AssessmentDialog({ open, onOpenChange, assessment }: { open: boolean; onOpenChange: (o: boolean) => void; assessment?: ComplianceAssessment }) {
  const users = useUsers();
  const form = useForm<z.input<typeof assessmentSchema>, unknown, z.output<typeof assessmentSchema>>({
    resolver: zodResolver(assessmentSchema),
    values: assessment
      ? { title: assessment.title, domain: assessment.domain, type: assessment.type, scheduledFor: formatDate(assessment.scheduledFor, "yyyy-MM-dd"), ownerId: assessment.ownerId, status: assessment.status, score: assessment.score?.toString() ?? "", findings: assessment.findings }
      : { title: "", domain: "Regulatory", type: "Internal", scheduledFor: "", ownerId: "", status: "scheduled", score: "", findings: 0 },
  });
  const status = form.watch("status");
  const mutation = useAppMutation({
    mutationFn: (v: z.output<typeof assessmentSchema>) => {
      const input = { ...v, scheduledFor: new Date(`${v.scheduledFor}T10:00:00`).toISOString(), score: v.status === "completed" ? Number(v.score) : null };
      return assessment ? repositories.compliance.updateAssessment(assessment.id, input) : repositories.compliance.createAssessment(input);
    },
    invalidate: ["compliance"],
    success: assessment ? "Assessment updated" : "Assessment scheduled",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={assessment ? "Update assessment" : "Schedule assessment"} />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-3" label="Title" htmlFor="ca-title" error={e.title?.message}>
              <Input id="ca-title" {...form.register("title")} />
            </FormField>
            <FormField label="Domain" htmlFor="ca-domain">
              <Select id="ca-domain" {...form.register("domain")}>{DOMAINS.map((d) => <option key={d}>{d}</option>)}</Select>
            </FormField>
            <FormField label="Type" htmlFor="ca-type">
              <Select id="ca-type" {...form.register("type")}><option>Internal</option><option>External</option><option>Self-assessment</option></Select>
            </FormField>
            <FormField label="Date" htmlFor="ca-date" error={e.scheduledFor?.message}>
              <Input id="ca-date" type="date" {...form.register("scheduledFor")} />
            </FormField>
            <FormField label="Owner" htmlFor="ca-owner" error={e.ownerId?.message}>
              <Select id="ca-owner" {...form.register("ownerId")}>
                <option value="">Choose an owner</option>
                {(users.data ?? []).map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}
              </Select>
            </FormField>
            <FormField label="Status" htmlFor="ca-status">
              <Select id="ca-status" {...form.register("status")}><option value="scheduled">Scheduled</option><option value="in-progress">In progress</option><option value="completed">Completed</option></Select>
            </FormField>
            <FormField label="Findings" htmlFor="ca-findings">
              <Input id="ca-findings" type="number" min={0} {...form.register("findings")} />
            </FormField>
            {status === "completed" ? (
              <FormField label="Score (%)" htmlFor="ca-score" error={e.score?.message}>
                <Input id="ca-score" type="number" min={0} max={100} {...form.register("score")} />
              </FormField>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={mutation.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AssessmentsPage() {
  const assessments = useComplianceAssessments();
  const users = useUsers();
  const { can } = usePermissions();
  const manage = can("compliance.manage");
  const [dialog, setDialog] = useState<{ a?: ComplianceAssessment } | null>(null);
  const [cancelling, setCancelling] = useState<ComplianceAssessment | null>(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.compliance.deleteAssessment(id), invalidate: ["compliance"], success: "Assessment cancelled" });
  const name = (id: string) => { const u = users.data?.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : "—"; };

  const columns: ColumnDef<ComplianceAssessment, unknown>[] = [
    { id: "title", header: "Assessment", accessorFn: (a) => a.title, cell: ({ row }) => <span className="text-navy">{row.original.title}</span> },
    { id: "domain", header: "Domain", accessorFn: (a) => a.domain },
    { id: "type", header: "Type", accessorFn: (a) => a.type },
    { id: "date", header: "Date", accessorFn: (a) => a.scheduledFor, cell: ({ row }) => formatDate(row.original.scheduledFor) },
    { id: "owner", header: "Owner", accessorFn: (a) => name(a.ownerId) },
    { id: "status", header: "Status", accessorFn: (a) => a.status, cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { id: "score", header: "Score", accessorFn: (a) => a.score ?? -1, cell: ({ row }) => (row.original.score !== null && row.original.score !== undefined ? <span className="tabular">{row.original.score}% · {row.original.findings} findings</span> : <span className="text-slate">—</span>) },
    {
      id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, size: 56,
      cell: ({ row }) => manage ? (
        <DropdownMenu>
          <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${row.original.title}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setDialog({ a: row.original })}><Pencil /> Update</DropdownMenuItem>
            {row.original.status !== "completed" ? <><DropdownMenuSeparator /><DropdownMenuItem destructive onSelect={() => setCancelling(row.original)}><Trash2 /> Cancel assessment</DropdownMenuItem></> : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null,
    },
  ];

  return (
    <ComplianceShell actions={manage ? <Button variant="secondary" onClick={() => setDialog({})}><Plus /> Schedule Assessment</Button> : undefined}>
      <div className="border border-line bg-white">
        <QueryBoundary queries={[assessments, users]} skeleton={<TableSkeleton />}>
          {() => <DataTable caption="Compliance assessments" data={assessments.data!} columns={columns} getRowId={(a) => a.id} initialSorting={[{ id: "date", desc: false }]} empty={<EmptyState title="No assessments" />} />}
        </QueryBoundary>
      </div>
      <AssessmentDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} assessment={dialog?.a} />
      <ConfirmationDialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)} destructive title="Cancel assessment?" description={`“${cancelling?.title}” will be removed from the schedule.`} confirmLabel="Cancel assessment" onConfirm={() => remove.mutateAsync(cancelling!.id)} />
    </ComplianceShell>
  );
}

/* Incidents ------------------------------------------------------------------ */

const incidentSchema = z.object({
  title: z.string().trim().min(5, "Describe the incident in a few words"),
  domain: domainEnum,
  severity: z.enum(["low", "medium", "high"]),
  description: z.string().trim().min(10, "Add what happened, where and when"),
  status: z.enum(["open", "investigating", "resolved"]),
});

function IncidentDialog({ open, onOpenChange, incident }: { open: boolean; onOpenChange: (o: boolean) => void; incident?: Incident }) {
  const form = useForm<z.infer<typeof incidentSchema>>({
    resolver: zodResolver(incidentSchema),
    values: incident ? { title: incident.title, domain: incident.domain, severity: incident.severity, description: incident.description, status: incident.status } : { title: "", domain: "Operational Controls", severity: "medium", description: "", status: "open" },
  });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof incidentSchema>) => (incident ? repositories.compliance.updateIncident(incident.id, v) : repositories.compliance.createIncident(v)),
    invalidate: ["compliance"],
    success: incident ? "Incident updated" : "Incident reported. The Compliance Office has been notified in the demo log.",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={incident ? "Update incident" : "Report an incident"} description={incident ? `Reported ${formatDateTime(incident.reportedAt)}` : "Report safety, security, ethics or compliance concerns."} />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-3" label="Summary" htmlFor="inc-title" error={e.title?.message}><Input id="inc-title" {...form.register("title")} /></FormField>
            <FormField label="Domain" htmlFor="inc-domain"><Select id="inc-domain" {...form.register("domain")}>{DOMAINS.map((d) => <option key={d}>{d}</option>)}</Select></FormField>
            <FormField label="Severity" htmlFor="inc-severity"><Select id="inc-severity" {...form.register("severity")}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></FormField>
            {incident ? <FormField label="Status" htmlFor="inc-status"><Select id="inc-status" {...form.register("status")}><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option></Select></FormField> : null}
            <FormField className="sm:col-span-3" label="Details" htmlFor="inc-description" error={e.description?.message}><Textarea id="inc-description" rows={5} {...form.register("description")} /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={mutation.isPending}>{incident ? "Save" : "Submit report"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function IncidentsPage() {
  const incidents = useIncidents();
  const users = useUsers();
  const { can } = usePermissions();
  const manage = can("compliance.manage");
  const [dialog, setDialog] = useState<{ i?: Incident } | null>(null);
  const name = (id: string) => { const u = users.data?.find((x) => x.id === id); return u ? `${u.firstName} ${u.lastName}` : "—"; };
  const columns: ColumnDef<Incident, unknown>[] = [
    { id: "title", header: "Incident", accessorFn: (i) => i.title, cell: ({ row }) => <span><span className="block text-navy">{row.original.title}</span><span className="block max-w-[420px] truncate text-xs text-slate">{row.original.description}</span></span> },
    { id: "domain", header: "Domain", accessorFn: (i) => i.domain },
    { id: "severity", header: "Severity", accessorFn: (i) => ({ high: 3, medium: 2, low: 1 })[i.severity], cell: ({ row }) => <StatusBadge status={row.original.severity} /> },
    { id: "reported", header: "Reported", accessorFn: (i) => i.reportedAt, cell: ({ row }) => <span><span className="block">{formatDate(row.original.reportedAt)}</span><span className="block text-xs text-slate">{name(row.original.reportedBy)}</span></span> },
    { id: "status", header: "Status", accessorFn: (i) => i.status, cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, cell: ({ row }) => (manage ? <Button size="sm" variant="secondary" onClick={() => setDialog({ i: row.original })}>Update</Button> : null) },
  ];
  return (
    <ComplianceShell actions={<Button variant="secondary" onClick={() => setDialog({})}><AlertTriangle /> Report Incident</Button>}>
      <QueryBoundary queries={[incidents, users]} skeleton={<TableSkeleton />}>
        {() => {
          const list = incidents.data!;
          return (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <MetricCard icon={AlertTriangle} value={String(list.filter((i) => i.status === "open").length)} label="Open" />
                <MetricCard icon={AlertTriangle} value={String(list.filter((i) => i.status === "investigating").length)} label="Under investigation" />
                <MetricCard icon={AlertTriangle} value={String(list.filter((i) => i.status === "resolved").length)} label="Resolved" />
              </div>
              <p className="text-xs text-slate">Representative prototype screen. A full enterprise risk-management workflow is out of scope for this phase.</p>
              <div className="border border-line bg-white">
                <DataTable caption="Incidents" data={list} columns={columns} getRowId={(i) => i.id} initialSorting={[{ id: "reported", desc: true }]} empty={<EmptyState title="No incidents reported" />} />
              </div>
            </>
          );
        }}
      </QueryBoundary>
      <IncidentDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} incident={dialog?.i} />
    </ComplianceShell>
  );
}
