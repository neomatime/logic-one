"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal, PlusCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DataTable } from "@/components/common/data-table";
import { EmptyState, QueryBoundary, TableSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { FormField, Input, Textarea } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useAssessments, useAssignments, useCompetence, useCurrentUser, usePermissions, useProgress, useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { CompetenceRecord, CompetenceStatus, Course, User } from "@/types/domain";
import { competenceScope, learnerStatus, STATUS_LABEL } from "../services/competence";

const grantSchema = z.object({
  extra: z.coerce.number<string | number>().int().min(1, "Grant at least 1 attempt").max(5, "Grant no more than 5 attempts"),
  reason: z.string().trim().min(5, "Enter a reason of at least 5 characters"),
});

export function GrantAttemptsDialog({ courseId, userId, open, onOpenChange }: { courseId: string; userId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const form = useForm<z.input<typeof grantSchema>, unknown, z.output<typeof grantSchema>>({
    resolver: zodResolver(grantSchema),
    defaultValues: { extra: 1, reason: "" },
  });
  const mutation = useAppMutation({
    mutationFn: (values: z.output<typeof grantSchema>) => repositories.learning.grantAttempts(courseId, userId, values.extra, values.reason),
    invalidate: ["learning", "compliance"],
    success: "Extra attempts granted",
    onSuccess: () => onOpenChange(false),
  });
  const errors = form.formState.errors;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
          <DialogHeader title="Grant extra attempts" description="This change needs a reason and is recorded in the competence history and audit log." />
          <DialogBody className="space-y-4">
            <FormField label="Extra attempts" htmlFor="grant-attempts" error={errors.extra?.message}>
              <Input id="grant-attempts" type="number" min={1} max={5} {...form.register("extra")} />
            </FormField>
            <FormField label="Reason" htmlFor="grant-reason" error={errors.reason?.message}>
              <Textarea id="grant-reason" {...form.register("reason")} />
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={mutation.isPending}>Grant attempts</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface RosterRow {
  user: User;
  record?: CompetenceRecord;
  status: CompetenceStatus;
}

function statusTone(status: CompetenceStatus) {
  if (status === "competent" || status === "completed") return "success" as const;
  if (status === "expired" || status === "not-yet-competent") return "danger" as const;
  if (status === "in-progress") return "info" as const;
  return "neutral" as const;
}

export function CompetenceRoster({ course }: { course: Course }) {
  const assignments = useAssignments();
  const competence = useCompetence();
  const progress = useProgress();
  const assessments = useAssessments();
  const users = useUsers();
  const { data: viewer } = useCurrentUser();
  const { can } = usePermissions();
  const scope = competenceScope(can);
  const [granting, setGranting] = useState<RosterRow | null>(null);

  return (
    <section aria-label="Competence roster" className="border border-line bg-white">
      <header className="border-b border-line px-5 py-4">
        <h2 className="text-xl font-normal text-navy">Competence</h2>
        <p className="mt-1 text-sm text-slate">Status, validity and final-test attempts for assigned learners.</p>
      </header>
      <QueryBoundary queries={[assignments, competence, progress, assessments, users]} skeleton={<TableSkeleton rows={4} columns={5} />}>
        {() => {
          const now = new Date();
          const courseAssessments = assessments.data!.filter((a) => a.courseId === course.id);
          const courseRecords = competence.data!.filter((record) => record.courseId === course.id);
          const userIds = new Set([
            ...assignments.data!.filter((assignment) => assignment.courseId === course.id).map((assignment) => assignment.userId),
            ...courseRecords.map((record) => record.userId),
          ]);
          // Managers (learning.assign only) see their reporting line; authors, HR and admins see everyone.
          const inScope = (user: User) => scope === "all" || (scope === "team" && !!viewer && user.managerId === viewer.id);
          const rows: RosterRow[] = users.data!
            .filter((user) => userIds.has(user.id) && inScope(user))
            .map((user) => {
              const record = courseRecords.find((r) => r.userId === user.id);
              const userProgress = progress.data!.find((p) => p.userId === user.id && p.courseId === course.id);
              return { user, record, status: learnerStatus(course, userProgress, record, courseAssessments, now) };
            });
          const columns: ColumnDef<RosterRow, unknown>[] = [
            {
              id: "name",
              header: "Name",
              accessorFn: (row) => `${row.user.firstName} ${row.user.lastName}`,
              cell: ({ row }) => <span><span className="block text-navy">{row.original.user.firstName} {row.original.user.lastName}</span><span className="block text-xs text-slate">{row.original.user.jobTitle}</span></span>,
            },
            {
              id: "status",
              header: "Status",
              accessorFn: (row) => STATUS_LABEL[row.status],
              cell: ({ row }) => <Badge tone={statusTone(row.original.status)}>{STATUS_LABEL[row.original.status]}</Badge>,
            },
            { id: "valid", header: "Valid until", accessorFn: (row) => row.record?.expiresAt ?? "", cell: ({ row }) => formatDate(row.original.record?.expiresAt) },
            { id: "attempts", header: "Attempts", accessorFn: (row) => row.record?.attemptsUsed ?? 0, cell: ({ row }) => `${row.original.record?.attemptsUsed ?? 0}/${row.original.record?.attemptsAllowed ?? course.competence.maxAttempts}` },
            {
              id: "actions",
              header: "",
              enableSorting: false,
              cell: ({ row }) => {
                const record = row.original.record;
                const eligible = !!record && (record.status === "not-yet-competent" || (record.status === "in-progress" && record.attemptsUsed > 0));
                if (!eligible) return null;
                return (
                  <DropdownMenu>
                    <DropdownMenuTrigger className="p-1.5 text-navy hover:bg-line-soft" aria-label={`Actions for ${row.original.user.firstName} ${row.original.user.lastName}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setGranting(row.original)}><PlusCircle /> Grant extra attempts</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              },
            },
          ];

          return rows.length ? (
            <DataTable caption={`${course.title} competence roster`} data={rows} columns={columns} getRowId={(row) => row.user.id} initialSorting={[{ id: "name", desc: false }]} />
          ) : (
            <EmptyState title="No learners assigned" description="Assign this course to employees to track their competence status." />
          );
        }}
      </QueryBoundary>
      {granting ? <GrantAttemptsDialog courseId={course.id} userId={granting.user.id} open onOpenChange={(open) => !open && setGranting(null)} /> : null}
    </section>
  );
}
