"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { WorkItem } from "@/types/domain";
import { TASK_STATUS_LABEL } from "../services/work-logic";

export const taskSchema = z
  .object({
    title: z.string().trim().min(2, "Enter a task title").max(140),
    description: z.string().max(1000),
    priority: z.enum(["low", "medium", "high"]),
    status: z.enum(["not-started", "in-progress", "blocked", "completed", "cancelled"]),
    plannedDate: z.string().min(1, "Choose a date"),
    dueDate: z.string(),
    blocker: z.string(),
    personal: z.boolean(),
    estimatedHours: z.string().refine((v) => v === "" || (Number(v) > 0 && Number(v) <= 200), "Enter hours between 0.5 and 200"),
  })
  .refine((v) => v.status !== "blocked" || v.blocker.trim().length >= 5, { message: "Describe the blocker so it can be communicated", path: ["blocker"] })
  .refine((v) => !v.dueDate || v.dueDate >= v.plannedDate, { message: "Deadline cannot be before the planned date", path: ["dueDate"] });

type TaskForm = z.infer<typeof taskSchema>;

export function toTaskInput(v: TaskForm) {
  return {
    title: v.title,
    description: v.description,
    priority: v.priority,
    status: v.status,
    plannedDate: new Date(`${v.plannedDate}T09:00:00`).toISOString(),
    dueDate: v.dueDate ? new Date(`${v.dueDate}T17:00:00`).toISOString() : null,
    blocker: v.status === "blocked" ? v.blocker.trim() : v.blocker.trim() || null,
    personal: v.personal,
    estimatedHours: v.estimatedHours ? Number(v.estimatedHours) : null,
  };
}

/** Create or edit a task. Also used to reschedule and record blockers. */
export function TaskFormDialog({ open, onOpenChange, task, defaultDate, focus }: { open: boolean; onOpenChange: (o: boolean) => void; task?: WorkItem; defaultDate?: string; focus?: "reschedule" | "blocker" }) {
  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: task
      ? {
          title: task.title,
          description: task.description,
          priority: task.priority,
          status: focus === "blocker" ? "blocked" : task.status,
          plannedDate: formatDate(task.plannedDate, "yyyy-MM-dd"),
          dueDate: task.dueDate ? formatDate(task.dueDate, "yyyy-MM-dd") : "",
          blocker: task.blocker ?? "",
          personal: task.personal,
          estimatedHours: task.estimatedHours ? String(task.estimatedHours) : "",
        }
      : { title: "", description: "", priority: "medium", status: "not-started", plannedDate: defaultDate ?? formatDate(new Date(), "yyyy-MM-dd"), dueDate: "", blocker: "", personal: false, estimatedHours: "" },
  });
  const status = form.watch("status");
  const save = useAppMutation({
    mutationFn: (v: TaskForm) => (task ? repositories.work.updateItem(task.id, toTaskInput(v)) : repositories.work.createItem(toTaskInput(v))),
    invalidate: ["work"],
    success: task ? (focus === "reschedule" ? "Task rescheduled" : focus === "blocker" ? "Blocker recorded" : "Task updated") : "Task added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  const title = task ? (focus === "reschedule" ? "Reschedule task" : focus === "blocker" ? "Record blocker" : "Edit task") : "New task";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
          <DialogHeader title={title} />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-3" label="Task" htmlFor="tk-title" error={e.title?.message}><Input id="tk-title" autoFocus={!focus} {...form.register("title")} /></FormField>
            <FormField className="sm:col-span-3" label="Description" htmlFor="tk-desc"><Textarea id="tk-desc" rows={3} {...form.register("description")} /></FormField>
            <FormField label="Priority" htmlFor="tk-priority"><Select id="tk-priority" {...form.register("priority")}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></Select></FormField>
            <FormField label="Status" htmlFor="tk-status"><Select id="tk-status" {...form.register("status")}>{Object.entries(TASK_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></FormField>
            <div />
            <FormField label="Planned for" htmlFor="tk-planned" error={e.plannedDate?.message}><Input id="tk-planned" type="date" autoFocus={focus === "reschedule"} {...form.register("plannedDate")} /></FormField>
            <FormField label="Deadline (optional)" htmlFor="tk-due" error={e.dueDate?.message}><Input id="tk-due" type="date" {...form.register("dueDate")} /></FormField>
            <FormField label="Effort estimate (hours)" htmlFor="tk-hours" error={e.estimatedHours?.message} hint="Optional. Helps plan capacity; never used as a productivity score."><Input id="tk-hours" type="number" min={0.5} step={0.5} {...form.register("estimatedHours")} /></FormField>
            {status === "blocked" || form.getValues("blocker") ? (
              <FormField className="sm:col-span-3" label="Blocker" htmlFor="tk-blocker" error={e.blocker?.message} hint="What is stopping progress, and who can help? Communicating blockers early is part of good accountability.">
                <Textarea id="tk-blocker" rows={2} autoFocus={focus === "blocker"} {...form.register("blocker")} />
              </FormField>
            ) : null}
            <label className="flex items-start gap-2 text-sm sm:col-span-3">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-teal)]" {...form.register("personal")} />
              <span><span className="text-graphite">Personal note</span><span className="block text-xs text-slate">Only you can see personal notes. They are never shown to your manager or used as KPI evidence.</span></span>
            </label>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>{task ? "Save" : "Add task"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
