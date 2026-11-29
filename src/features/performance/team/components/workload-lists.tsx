"use client";

import { AlertOctagon, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { TASK_STATUS_LABEL } from "@/features/my-work/services/work-logic";
import { useAppMutation, useCurrentUser } from "@/hooks/use-data";
import { dueStatus, formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { User, WorkEntry, WorkItem } from "@/types/domain";
import { AdjustAllocationDialog, NoteActionDialog, ReassignDialog } from "./team-actions";

type Panel = { kind: "details" | "clarify" | "blocker" | "adjust" | "reassign" | "withdraw"; task: WorkItem } | null;

/** Task rows with manager actions. Employee-owned tasks are read-only; only manager-assigned ones can change. */
export function TeamTaskList({ tasks, members, showOwner = true, empty }: { tasks: WorkItem[]; members: User[]; showOwner?: boolean; empty: string }) {
  const { data: me } = useCurrentUser();
  const [panel, setPanel] = useState<Panel>(null);
  const close = (o: boolean) => !o && setPanel(null);
  const inv = ["work", "performance", "system"] as const;
  const clarify = useAppMutation({ mutationFn: (v: { id: string; note: string }) => repositories.team.requestClarification(v.id, v.note), invalidate: [...inv], success: "Clarification requested; the employee was notified" });
  const blocker = useAppMutation({ mutationFn: (v: { id: string; note: string }) => repositories.team.reviewBlocker(v.id, v.note), invalidate: [...inv], success: "Blocker review recorded" });
  const withdraw = useAppMutation({ mutationFn: (v: { id: string; note: string }) => repositories.team.withdrawAllocation(v.id, v.note), invalidate: [...inv], success: "Commitment withdrawn; the employee was notified" });
  const name = (id: string) => { const u = members.find((m) => m.id === id); return u ? `${u.firstName} ${u.lastName}` : "—"; };

  if (!tasks.length) return <p className="py-4 text-sm text-slate">{empty}</p>;
  return (
    <>
      <ul className="divide-y divide-line">
        {tasks.map((t) => {
          const due = t.dueDate && t.status !== "completed" && t.status !== "cancelled" ? dueStatus(t.dueDate) : null;
          const mine = t.assignedBy === me?.id;
          return (
            <li key={t.id} className="flex items-start gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <p className="text-navy">{t.title}</p>
                <p className="text-xs text-slate">
                  {showOwner ? `${name(t.userId)} · ` : ""}{TASK_STATUS_LABEL[t.status]}{t.estimatedHours ? ` · ${t.estimatedHours} h` : " · no estimate"}{mine ? " · assigned by you" : ""}
                </p>
                {t.status === "blocked" && t.blocker ? <p className="mt-0.5 flex items-start gap-1 text-xs text-danger-fg"><AlertOctagon className="mt-0.5 size-3 shrink-0" /> {t.blocker}</p> : null}
              </div>
              {due ? <Badge tone={due.tone === "overdue" ? "danger" : due.tone === "today" || due.tone === "soon" ? "amber" : "neutral"}>{due.label}</Badge> : t.status === "completed" ? <Badge tone="success">Completed</Badge> : null}
              <DropdownMenu>
                <DropdownMenuTrigger className="p-1 hover:bg-line-soft" aria-label={`Manager actions for ${t.title}`}><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem onSelect={() => setPanel({ kind: "details", task: t })}>Review details</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setPanel({ kind: "clarify", task: t })}>Request progress clarification</DropdownMenuItem>
                  {t.status === "blocked" ? <DropdownMenuItem onSelect={() => setPanel({ kind: "blocker", task: t })}>Review blocker</DropdownMenuItem> : null}
                  {mine && t.status !== "completed" && t.status !== "cancelled" ? (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setPanel({ kind: "adjust", task: t })}>Reprioritise</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setPanel({ kind: "reassign", task: t })}>Reassign</DropdownMenuItem>
                      <DropdownMenuItem destructive onSelect={() => setPanel({ kind: "withdraw", task: t })}>Withdraw commitment</DropdownMenuItem>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          );
        })}
      </ul>
      <Dialog open={panel?.kind === "details"} onOpenChange={close}>
        <DialogContent>
          {panel?.kind === "details" ? (
            <>
              <DialogHeader title={panel.task.title} description={`${name(panel.task.userId)} · ${TASK_STATUS_LABEL[panel.task.status]}`} />
              <DialogBody>
                <dl className="grid grid-cols-[9rem_1fr] gap-y-1.5 text-sm">
                  <dt className="text-slate">Planned</dt><dd>{formatDate(panel.task.plannedDate)}</dd>
                  <dt className="text-slate">Deadline</dt><dd>{formatDate(panel.task.dueDate)}</dd>
                  <dt className="text-slate">Estimate</dt><dd>{panel.task.estimatedHours ? `${panel.task.estimatedHours} hours` : "Not estimated"}</dd>
                  <dt className="text-slate">Priority</dt><dd className="capitalize">{panel.task.priority}</dd>
                  <dt className="text-slate">Assigned by</dt><dd>{panel.task.assignedBy ? name(panel.task.assignedBy) === "—" ? "Manager" : name(panel.task.assignedBy) : "Employee's own planning"}</dd>
                  {panel.task.description ? <><dt className="text-slate">Description</dt><dd>{panel.task.description}</dd></> : null}
                  {panel.task.blocker ? <><dt className="text-slate">Blocker</dt><dd>{panel.task.blocker}</dd></> : null}
                  <dt className="text-slate">Changes</dt><dd>{panel.task.revisions.length ? panel.task.revisions.map((r) => `${formatDateTime(r.at)}: ${r.summary}`).join(" · ") : "None"}</dd>
                </dl>
                <p className="mt-4 text-xs text-slate">This is the employee&apos;s record. You can request clarification but cannot edit it unless you assigned the commitment.</p>
              </DialogBody>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
      {panel?.kind === "clarify" ? <NoteActionDialog title="Request progress clarification" description={panel.task.title} label="Your question (sent to the employee)" confirm="Send request" onSubmit={(note) => clarify.mutateAsync({ id: panel.task.id, note })} onOpenChange={close} /> : null}
      {panel?.kind === "blocker" ? <NoteActionDialog title="Review blocker" description={panel.task.blocker ?? panel.task.title} label="Action you will take" confirm="Record review" onSubmit={(note) => blocker.mutateAsync({ id: panel.task.id, note })} onOpenChange={close} /> : null}
      {panel?.kind === "withdraw" ? <NoteActionDialog title="Withdraw commitment?" description={`${panel.task.title} will be cancelled and the employee notified.`} label="Reason" confirm="Withdraw" onSubmit={(note) => withdraw.mutateAsync({ id: panel.task.id, note })} onOpenChange={close} /> : null}
      {panel?.kind === "adjust" ? <AdjustAllocationDialog task={panel.task} onOpenChange={close} /> : null}
      {panel?.kind === "reassign" ? <ReassignDialog task={panel.task} members={members} onOpenChange={close} /> : null}
    </>
  );
}

export function EscalationList({ entries, members }: { entries: WorkEntry[]; members: User[] }) {
  if (!entries.length) return <p className="py-4 text-sm text-slate">No documented escalations.</p>;
  return (
    <ul className="divide-y divide-line">
      {entries.map((e) => {
        const u = members.find((m) => m.id === e.userId);
        return (
          <li key={e.id} className="py-2.5 text-sm">
            <p className="text-navy">{e.title}</p>
            <p className="text-xs text-slate">{u ? `${u.firstName} ${u.lastName} · ` : ""}{formatDate(e.date)}</p>
            <p className="mt-0.5 text-[13px] text-graphite">{e.description}</p>
          </li>
        );
      })}
    </ul>
  );
}
