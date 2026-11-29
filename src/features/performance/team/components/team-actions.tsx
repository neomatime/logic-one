"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { CapacityProfile, SupportAction, User, WorkItem } from "@/types/domain";

const invalidate = ["work", "performance", "system"] as const;

/* Assign a new commitment ------------------------------------------------------ */

const assignSchema = z
  .object({
    employeeId: z.string().min(1, "Choose a team member"),
    title: z.string().trim().min(3, "Enter the commitment"),
    description: z.string().max(500),
    priority: z.enum(["low", "medium", "high"]),
    plannedDate: z.string().min(1, "Choose a start date"),
    dueDate: z.string().min(1, "Choose a deadline"),
    estimatedHours: z.coerce.number<string | number>().positive("Estimate the effort in hours").max(200),
  })
  .refine((v) => v.dueDate >= v.plannedDate, { message: "Deadline must be on or after the start date", path: ["dueDate"] });

export function AssignTaskDialog({ members, defaultEmployee, onOpenChange }: { members: User[]; defaultEmployee?: string; onOpenChange: (o: boolean) => void }) {
  const today = formatDate(new Date(), "yyyy-MM-dd");
  const form = useForm<z.input<typeof assignSchema>, unknown, z.output<typeof assignSchema>>({
    resolver: zodResolver(assignSchema),
    defaultValues: { employeeId: defaultEmployee ?? "", title: "", description: "", priority: "medium", plannedDate: today, dueDate: today, estimatedHours: "" },
  });
  const save = useAppMutation({
    mutationFn: (v: z.output<typeof assignSchema>) =>
      repositories.team.assignTask(v.employeeId, { title: v.title, description: v.description, priority: v.priority, plannedDate: new Date(`${v.plannedDate}T09:00:00`).toISOString(), dueDate: new Date(`${v.dueDate}T17:00:00`).toISOString(), estimatedHours: v.estimatedHours }),
    invalidate: [...invalidate],
    success: "Commitment assigned and the employee notified",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
          <DialogHeader title="Assign a commitment" description="Appears in the employee's planner, marked as manager-assigned. Check capacity before assigning." />
          <DialogBody className="grid gap-4 sm:grid-cols-3">
            <FormField className="sm:col-span-2" label="Team member" htmlFor="as-emp" error={e.employeeId?.message}>
              <Select id="as-emp" {...form.register("employeeId")}><option value="">Choose a team member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}</Select>
            </FormField>
            <FormField label="Priority" htmlFor="as-priority"><Select id="as-priority" {...form.register("priority")}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></FormField>
            <FormField className="sm:col-span-3" label="Commitment" htmlFor="as-title" error={e.title?.message}><Input id="as-title" {...form.register("title")} /></FormField>
            <FormField className="sm:col-span-3" label="Description" htmlFor="as-desc"><Textarea id="as-desc" rows={2} {...form.register("description")} /></FormField>
            <FormField label="Start" htmlFor="as-start" error={e.plannedDate?.message}><Input id="as-start" type="date" {...form.register("plannedDate")} /></FormField>
            <FormField label="Deadline" htmlFor="as-due" error={e.dueDate?.message}><Input id="as-due" type="date" {...form.register("dueDate")} /></FormField>
            <FormField label="Effort estimate (hours)" htmlFor="as-hours" error={e.estimatedHours?.message}><Input id="as-hours" type="number" min={0.5} step={0.5} {...form.register("estimatedHours")} /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Assign</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Reprioritise / adjust a manager-assigned commitment ------------------------------- */

export function AdjustAllocationDialog({ task, onOpenChange }: { task: WorkItem; onOpenChange: (o: boolean) => void }) {
  const [priority, setPriority] = useState(task.priority);
  const [due, setDue] = useState(task.dueDate ? formatDate(task.dueDate, "yyyy-MM-dd") : "");
  const [hours, setHours] = useState(task.estimatedHours?.toString() ?? "");
  const [note, setNote] = useState("");
  const save = useAppMutation({
    mutationFn: () =>
      repositories.team.updateAllocation(
        task.id,
        { priority, dueDate: due ? new Date(`${due}T17:00:00`).toISOString() : null, estimatedHours: hours ? Number(hours) : null },
        note.trim(),
      ),
    invalidate: [...invalidate],
    success: "Commitment updated; the employee was notified",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Reprioritise commitment" description={task.title} />
        <DialogBody className="grid gap-4 sm:grid-cols-3">
          <FormField label="Priority" htmlFor="adj-priority"><Select id="adj-priority" value={priority} onChange={(e) => setPriority(e.target.value as WorkItem["priority"])}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></FormField>
          <FormField label="Deadline" htmlFor="adj-due"><Input id="adj-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></FormField>
          <FormField label="Estimate (h)" htmlFor="adj-hours"><Input id="adj-hours" type="number" min={0.5} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} /></FormField>
          <FormField className="sm:col-span-3" label="Reason (shared with the employee)" htmlFor="adj-note"><Textarea id="adj-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={note.trim().length < 5 || (hours !== "" && Number(hours) <= 0)} pending={save.isPending} onClick={() => save.mutate(undefined)}>Save change</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReassignDialog({ task, members, onOpenChange }: { task: WorkItem; members: User[]; onOpenChange: (o: boolean) => void }) {
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const save = useAppMutation({ mutationFn: () => repositories.team.reassignTask(task.id, to, note.trim()), invalidate: [...invalidate], success: "Commitment reassigned; both people were notified", onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Reassign commitment" description={`${task.title}. Reassignment is visible to both people and recorded in the audit history.`} />
        <DialogBody className="space-y-4">
          <FormField label="Reassign to" htmlFor="ra-to"><Select id="ra-to" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose a team member</option>{members.filter((m) => m.id !== task.userId).map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}</Select></FormField>
          <FormField label="Reason" htmlFor="ra-note"><Textarea id="ra-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!to || note.trim().length < 5} pending={save.isPending} onClick={() => save.mutate(undefined)}>Reassign</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shared note dialog for clarification requests, blocker reviews and withdrawals. */
export function NoteActionDialog({ title, description, label, confirm, onSubmit, onOpenChange }: { title: string; description: string; label: string; confirm: string; onSubmit: (note: string) => Promise<unknown>; onOpenChange: (o: boolean) => void }) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader title={title} description={description} />
        <DialogBody><FormField label={label} htmlFor="note-action"><Textarea id="note-action" rows={4} value={note} onChange={(e) => setNote(e.target.value)} /></FormField></DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={note.trim().length < 5}
            pending={pending}
            onClick={async () => {
              setPending(true);
              try {
                await onSubmit(note.trim());
                onOpenChange(false);
              } catch {
                /* toast shown by mutation */
              } finally {
                setPending(false);
              }
            }}
          >
            {confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* Support actions ------------------------------------------------------------------ */

const SUPPORT_TYPES: { value: SupportAction["type"]; label: string }[] = [
  { value: "support", label: "Support provided" },
  { value: "workload-adjusted", label: "Workload adjusted" },
  { value: "blocker-reviewed", label: "Blocker reviewed" },
  { value: "clarification-request", label: "Clarification requested" },
];

export const SUPPORT_LABEL: Record<SupportAction["type"], string> = {
  support: "Support provided",
  "workload-adjusted": "Workload adjusted",
  "blocker-reviewed": "Blocker reviewed",
  "clarification-request": "Clarification requested",
  reprioritised: "Reprioritised",
  reassigned: "Reassigned",
};

export function SupportActionDialog({ members, defaultEmployee, onOpenChange }: { members: User[]; defaultEmployee?: string; onOpenChange: (o: boolean) => void }) {
  const [employeeId, setEmployeeId] = useState(defaultEmployee ?? "");
  const [type, setType] = useState<SupportAction["type"]>("support");
  const [note, setNote] = useState("");
  const save = useAppMutation({ mutationFn: () => repositories.team.createSupportAction({ employeeId, type, note: note.trim(), taskId: null }), invalidate: [...invalidate], success: "Support action recorded", onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader title="Record a support action" description="Document what you did to address workload, blockers or delivery risk." />
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <FormField label="Team member" htmlFor="sa-emp"><Select id="sa-emp" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}><option value="">Choose a team member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}</Select></FormField>
          <FormField label="Type" htmlFor="sa-type"><Select id="sa-type" value={type} onChange={(e) => setType(e.target.value as SupportAction["type"])}>{SUPPORT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select></FormField>
          <FormField className="sm:col-span-2" label="What was done" htmlFor="sa-note"><Textarea id="sa-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></FormField>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!employeeId || note.trim().length < 5} pending={save.isPending} onClick={() => save.mutate(undefined)}>Record</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* Capacity & availability ---------------------------------------------------------- */

export function CapacityDialog({ user, profile, onOpenChange }: { user: User; profile?: CapacityProfile; onOpenChange: (o: boolean) => void }) {
  const [weekly, setWeekly] = useState(String(profile?.weeklyHours ?? 40));
  const [reserved, setReserved] = useState(String(profile?.reservedWeeklyHours ?? 0));
  const [note, setNote] = useState(profile?.note ?? "");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveType, setLeaveType] = useState<"leave" | "training" | "public-holiday" | "other">("leave");
  const save = useAppMutation({ mutationFn: () => repositories.team.saveCapacityProfile(user.id, { weeklyHours: Number(weekly), reservedWeeklyHours: Number(reserved), note: note || null }), invalidate: [...invalidate], success: "Capacity updated" });
  const addLeave = useAppMutation({
    mutationFn: () => repositories.team.createAvailability({ userId: user.id, type: leaveType, start: new Date(`${leaveStart}T00:00:00`).toISOString(), end: new Date(`${leaveEnd}T23:59:00`).toISOString(), hoursPerDay: 8, approved: true, note: null }),
    invalidate: [...invalidate],
    success: "Unavailable period recorded",
    onSuccess: () => { setLeaveStart(""); setLeaveEnd(""); },
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={`Capacity · ${user.firstName} ${user.lastName}`} description="Scheduled hours, known commitments and approved leave. Used only for workload planning." />
        <DialogBody className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Scheduled hours / week" htmlFor="cp-weekly"><Input id="cp-weekly" type="number" min={1} max={60} value={weekly} onChange={(e) => setWeekly(e.target.value)} /></FormField>
            <FormField label="Other commitments / week" htmlFor="cp-reserved" hint="e.g. study time, internal duties"><Input id="cp-reserved" type="number" min={0} value={reserved} onChange={(e) => setReserved(e.target.value)} /></FormField>
            <FormField label="Note" htmlFor="cp-note"><Input id="cp-note" value={note} onChange={(e) => setNote(e.target.value)} /></FormField>
          </div>
          <div className="flex justify-end"><Button variant="secondary" pending={save.isPending} onClick={() => save.mutate(undefined)}>Save capacity</Button></div>
          <fieldset className="grid gap-3 border-t border-line pt-4 sm:grid-cols-4 sm:items-end">
            <legend className="mb-2 text-sm font-medium text-navy">Add approved leave or unavailable period</legend>
            <FormField label="Type" htmlFor="lv-type"><Select id="lv-type" value={leaveType} onChange={(e) => setLeaveType(e.target.value as typeof leaveType)}><option value="leave">Leave</option><option value="training">Training</option><option value="public-holiday">Public holiday</option><option value="other">Other</option></Select></FormField>
            <FormField label="From" htmlFor="lv-start"><Input id="lv-start" type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} /></FormField>
            <FormField label="To" htmlFor="lv-end"><Input id="lv-end" type="date" min={leaveStart || undefined} value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} /></FormField>
            <Button variant="secondary" disabled={!leaveStart || !leaveEnd || leaveEnd < leaveStart} pending={addLeave.isPending} onClick={() => addLeave.mutate(undefined)}>Add period</Button>
          </fieldset>
        </DialogBody>
        <DialogFooter><Button onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
