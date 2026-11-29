"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertOctagon, CalendarClock, History, MessageSquarePlus, MoreHorizontal, Paperclip, Pencil, Target, Trash2, UserLock } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { Badge } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { keys, useAppMutation } from "@/hooks/use-data";
import { dueStatus } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { TaskStatus, WorkItem } from "@/types/domain";
import { useLockedIds } from "../hooks/use-work";
import { TASK_STATUS_LABEL } from "../services/work-logic";
import { CorrectionDialog, EvidenceDialog, KpiLinkDialog, RecordMeta, RevisionsDialog } from "./kpi-link-dialog";
import { TaskFormDialog } from "./task-form";

const PRIORITY_TONE = { high: "danger", medium: "amber", low: "neutral" } as const;

type Panel =
  | { kind: "edit" | "reschedule" | "blocker"; task: WorkItem }
  | { kind: "link" | "evidence" | "correction"; task: WorkItem }
  | { kind: "history"; task: WorkItem }
  | { kind: "delete"; task: WorkItem }
  | null;

/** Optimistically updates a task's status, rolling back if the repository refuses. */
function useStatusUpdate() {
  const client = useQueryClient();
  return async (task: WorkItem, status: TaskStatus) => {
    if (status === "blocked" && !task.blocker) return false;
    const previous = client.getQueryData<WorkItem[]>(keys.workItems);
    client.setQueryData<WorkItem[]>(keys.workItems, (old) => old?.map((t) => (t.id === task.id ? { ...t, status } : t)));
    try {
      await repositories.work.updateItem(task.id, { status });
      if (status === "completed") toast.success("Task completed");
    } catch (e) {
      client.setQueryData(keys.workItems, previous);
      toast.error(e instanceof Error ? e.message : "Could not update the task");
    } finally {
      await client.invalidateQueries({ queryKey: ["work"] });
    }
    return true;
  };
}

export function TaskRow({ task, onAction }: { task: WorkItem; onAction: (p: NonNullable<Panel>) => void }) {
  const locked = useLockedIds().has(task.id);
  const setStatus = useStatusUpdate();
  const done = task.status === "completed";
  const due = task.dueDate && !done && task.status !== "cancelled" ? dueStatus(task.dueDate) : null;
  return (
    <motion.li layout initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} className="flex items-start gap-3 px-4 py-3">
      <Checkbox
        className="mt-0.5"
        checked={done}
        disabled={locked || task.status === "cancelled"}
        onCheckedChange={(v) => void setStatus(task, v ? "completed" : "in-progress")}
        aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("text-[15px] transition-colors duration-200", done || task.status === "cancelled" ? "text-slate line-through decoration-steel" : "text-navy")}>
          {task.title}
          {task.personal ? <UserLock className="ml-2 inline size-3.5 text-slate" aria-label="Personal note" /> : null}
        </p>
        {task.description ? <p className="truncate text-[13px] text-slate">{task.description}</p> : null}
        {task.status === "blocked" && task.blocker ? <p className="mt-1 flex items-start gap-1.5 text-[13px] text-danger-fg"><AlertOctagon className="mt-0.5 size-3.5 shrink-0" /> {task.blocker}</p> : null}
        {task.carriedFrom ? <p className="text-xs text-slate">Carried forward</p> : null}
        {task.assignedBy && task.assignedBy !== task.userId ? <p className="text-xs text-info-fg">Assigned by your manager{task.estimatedHours ? ` · ${task.estimatedHours} h estimate` : ""}</p> : null}
        <RecordMeta recordId={task.id} locked={locked} />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {due ? <Badge tone={due.tone === "overdue" ? "danger" : due.tone === "today" ? "amber" : "neutral"}>{due.label}</Badge> : null}
        <Badge tone={PRIORITY_TONE[task.priority]} className="hidden capitalize sm:inline-flex">{task.priority}</Badge>
        <Select
          aria-label={`Status of ${task.title}`}
          value={task.status}
          disabled={locked}
          onChange={async (e) => {
            const s = e.target.value as TaskStatus;
            if (s === "blocked" && !task.blocker) onAction({ kind: "blocker", task });
            else await setStatus(task, s);
          }}
          className="hidden w-36 md:block [&_button]:h-8 [&_button]:text-[13px]"
        >
          {Object.entries(TASK_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <DropdownMenu>
          <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${task.title}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
          <DropdownMenuContent>
            {!locked ? (
              <>
                <DropdownMenuItem onSelect={() => onAction({ kind: "edit", task })}><Pencil /> Edit</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onAction({ kind: "reschedule", task })}><CalendarClock /> Reschedule</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onAction({ kind: "blocker", task })}><AlertOctagon /> Record blocker</DropdownMenuItem>
              </>
            ) : null}
            <DropdownMenuItem disabled={task.personal} onSelect={() => onAction({ kind: "link", task })}><Target /> Link to KPI</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction({ kind: "evidence", task })}><Paperclip /> Evidence</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction({ kind: "history", task })}><History /> History</DropdownMenuItem>
            {locked ? <DropdownMenuItem onSelect={() => onAction({ kind: "correction", task })}><MessageSquarePlus /> Add correction</DropdownMenuItem> : null}
            {!locked ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => onAction({ kind: "delete", task })}><Trash2 /> Delete</DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.li>
  );
}

/** A list of tasks plus every task dialog. */
export function TaskList({ tasks, empty }: { tasks: WorkItem[]; empty?: React.ReactNode }) {
  const [panel, setPanel] = useState<Panel>(null);
  const close = (o: boolean) => !o && setPanel(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.work.deleteItem(id), invalidate: ["work", "kpis"], success: "Task deleted" });
  const target = panel && ["link", "evidence", "correction"].includes(panel.kind) ? { recordType: "task" as const, recordId: panel.task.id, title: panel.task.title } : null;
  return (
    <>
      {tasks.length === 0 ? empty : (
        <ul className="divide-y divide-line">
          <AnimatePresence initial={false}>
            {tasks.map((t) => <TaskRow key={t.id} task={t} onAction={setPanel} />)}
          </AnimatePresence>
        </ul>
      )}
      {panel && (panel.kind === "edit" || panel.kind === "reschedule" || panel.kind === "blocker") ? (
        <TaskFormDialog key={`${panel.kind}-${panel.task.id}`} open onOpenChange={close} task={panel.task} focus={panel.kind === "edit" ? undefined : panel.kind} />
      ) : null}
      {panel?.kind === "link" ? <KpiLinkDialog key={panel.task.id} target={target} onOpenChange={close} /> : null}
      <EvidenceDialog target={panel?.kind === "evidence" ? target : null} onOpenChange={close} />
      <CorrectionDialog target={panel?.kind === "correction" ? target : null} onOpenChange={close} />
      <RevisionsDialog record={panel?.kind === "history" ? panel.task : null} onOpenChange={close} />
      <ConfirmationDialog
        open={panel?.kind === "delete"}
        onOpenChange={close}
        destructive
        title="Delete task?"
        description={`“${panel?.task.title}” and its KPI links and evidence will be removed. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={() => remove.mutateAsync(panel!.task.id)}
      />
    </>
  );
}

