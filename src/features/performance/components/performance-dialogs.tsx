"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { StatusBadge } from "@/components/common/section";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { createId, formatCurrency } from "@/lib/utils";
import type { DevelopmentPlan, ExternalTraining, FundingRequest } from "@/types/domain";

/* Development plan ------------------------------------------------------- */

const planSchema = z.object({
  title: z.string().trim().min(4, "Enter a plan title"),
  period: z.string().trim().min(4, "Enter the plan period"),
  goals: z.array(z.object({ id: z.string(), title: z.string().trim().min(3, "Goal text is required"), done: z.boolean() })).min(1, "Add at least one goal"),
  managerComment: z.string().optional(),
});

export function DevelopmentPlanDialog({ open, onOpenChange, plan }: { open: boolean; onOpenChange: (o: boolean) => void; plan?: DevelopmentPlan }) {
  // Memoised: a fresh goal id on every render would reset the form in a loop.
  const values = useMemo(
    () => (plan ? { title: plan.title, period: plan.period, goals: plan.goals, managerComment: plan.managerComment ?? "" } : { title: "", period: String(new Date().getFullYear()), goals: [{ id: createId("g"), title: "", done: false }], managerComment: "" }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, open],
  );
  const form = useForm<z.infer<typeof planSchema>>({ resolver: zodResolver(planSchema), values });
  const goals = useFieldArray({ control: form.control, name: "goals" });
  const mutation = useAppMutation({
    mutationFn: (v: z.infer<typeof planSchema>) => (plan ? repositories.performance.updateDevelopmentPlan(plan.id, v) : repositories.performance.createDevelopmentPlan(v)),
    invalidate: ["performance"],
    success: plan ? "Development plan saved" : "Draft development plan created",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={plan ? "Edit development plan" : "New development plan"} />
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
              <FormField label="Title" htmlFor="dp-title" error={e.title?.message}><Input id="dp-title" {...form.register("title")} /></FormField>
              <FormField label="Period" htmlFor="dp-period" error={e.period?.message}><Input id="dp-period" {...form.register("period")} /></FormField>
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-[13px] font-medium text-graphite">Goals</legend>
              {goals.fields.map((g, i) => (
                <div key={g.id} className="flex items-center gap-2">
                  <input type="checkbox" aria-label={`Goal ${i + 1} done`} className="size-4 accent-[var(--color-teal)]" {...form.register(`goals.${i}.done` as const)} />
                  <Input aria-label={`Goal ${i + 1}`} {...form.register(`goals.${i}.title` as const)} />
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove goal ${i + 1}`} disabled={goals.fields.length === 1} onClick={() => goals.remove(i)}><Trash2 /></Button>
                </div>
              ))}
              {e.goals ? <p className="text-xs text-danger-fg">Every goal needs text.</p> : null}
              <Button type="button" size="sm" variant="link" onClick={() => goals.append({ id: createId("g"), title: "", done: false })}><Plus /> Add goal</Button>
            </fieldset>
            {plan ? <FormField label="Manager comment" htmlFor="dp-comment"><Textarea id="dp-comment" rows={2} {...form.register("managerComment")} /></FormField> : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={mutation.isPending}>Save plan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* External training ------------------------------------------------------- */

const trainingSchema = z
  .object({
    programme: z.string().trim().min(3, "Enter the programme"),
    provider: z.string().trim().min(2, "Enter the provider"),
    type: z.enum(["Academic", "Certification", "Short Course"]),
    qualificationLevel: z.enum(["Certificate", "Diploma", "Honours", "Master's", "MBA", "Professional"]),
    focusArea: z.enum(["Business & Leadership", "Technology & Digital", "Operations & Industry", "Professional Certifications"]),
    startDate: z.string().min(1, "Choose a start date"),
    targetCompletion: z.string().min(1, "Choose a target date"),
    progress: z.coerce.number<string | number>().min(0).max(100, "Progress is a percentage"),
    status: z.enum(["planned", "in-progress", "completed", "withdrawn"]),
    cost: z.coerce.number<string | number>().min(0, "Cost cannot be negative"),
    milestones: z.array(z.object({ id: z.string(), title: z.string().trim().min(2, "Milestone title required"), dueDate: z.string().min(1, "Date required"), done: z.boolean() })),
  })
  .refine((v) => v.targetCompletion > v.startDate, { message: "Target completion must be after the start date", path: ["targetCompletion"] });

export function ExternalTrainingDialog({ open, onOpenChange, record }: { open: boolean; onOpenChange: (o: boolean) => void; record?: ExternalTraining }) {
  const form = useForm<z.input<typeof trainingSchema>, unknown, z.output<typeof trainingSchema>>({
    resolver: zodResolver(trainingSchema),
    values: record
      ? {
          programme: record.programme, provider: record.provider, type: record.type, qualificationLevel: record.qualificationLevel ?? "Professional", focusArea: record.focusArea,
          startDate: formatDate(record.startDate, "yyyy-MM-dd"), targetCompletion: formatDate(record.targetCompletion, "yyyy-MM-dd"), progress: record.progress, status: record.status, cost: record.cost,
          milestones: record.milestones.map((m) => ({ ...m, dueDate: formatDate(m.dueDate, "yyyy-MM-dd") })),
        }
      : { programme: "", provider: "", type: "Certification", qualificationLevel: "Professional", focusArea: "Professional Certifications", startDate: "", targetCompletion: "", progress: 0, status: "planned", cost: 0, milestones: [] },
  });
  const milestones = useFieldArray({ control: form.control, name: "milestones" });
  const mutation = useAppMutation({
    mutationFn: (v: z.output<typeof trainingSchema>) => {
      const input = { ...v, startDate: new Date(v.startDate).toISOString(), targetCompletion: new Date(v.targetCompletion).toISOString(), milestones: v.milestones.map((m) => ({ ...m, dueDate: new Date(`${m.dueDate}T17:00:00`).toISOString() })) };
      return record ? repositories.performance.updateExternalTraining(record.id, input) : repositories.performance.createExternalTraining(input);
    },
    invalidate: ["performance"],
    success: record ? "Training record updated" : "External training added",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={record ? "Edit external training" : "Add external training"} description="Academic qualifications, professional certifications and approved external courses." />
          <DialogBody className="grid gap-4 sm:grid-cols-4">
            <FormField className="sm:col-span-2" label="Programme / certification" htmlFor="et-programme" error={e.programme?.message}><Input id="et-programme" {...form.register("programme")} /></FormField>
            <FormField className="sm:col-span-2" label="Provider" htmlFor="et-provider" error={e.provider?.message}><Input id="et-provider" {...form.register("provider")} /></FormField>
            <FormField label="Type" htmlFor="et-type"><Select id="et-type" {...form.register("type")}><option>Academic</option><option>Certification</option><option>Short Course</option></Select></FormField>
            <FormField label="Level" htmlFor="et-level"><Select id="et-level" {...form.register("qualificationLevel")}>{["Certificate", "Diploma", "Honours", "Master's", "MBA", "Professional"].map((l) => <option key={l}>{l}</option>)}</Select></FormField>
            <FormField className="sm:col-span-2" label="Focus area" htmlFor="et-focus"><Select id="et-focus" {...form.register("focusArea")}>{["Business & Leadership", "Technology & Digital", "Operations & Industry", "Professional Certifications"].map((l) => <option key={l}>{l}</option>)}</Select></FormField>
            <FormField label="Start" htmlFor="et-start" error={e.startDate?.message}><Input id="et-start" type="date" {...form.register("startDate")} /></FormField>
            <FormField label="Target completion" htmlFor="et-target" error={e.targetCompletion?.message}><Input id="et-target" type="date" {...form.register("targetCompletion")} /></FormField>
            <FormField label="Progress (%)" htmlFor="et-progress" error={e.progress?.message}><Input id="et-progress" type="number" min={0} max={100} {...form.register("progress")} /></FormField>
            <FormField label="Status" htmlFor="et-status"><Select id="et-status" {...form.register("status")}><option value="planned">Planned</option><option value="in-progress">In progress</option><option value="completed">Completed</option><option value="withdrawn">Withdrawn</option></Select></FormField>
            <FormField label="Cost (ZAR)" htmlFor="et-cost" error={e.cost?.message}><Input id="et-cost" type="number" min={0} {...form.register("cost")} /></FormField>
            <fieldset className="space-y-2 sm:col-span-4">
              <legend className="mb-1 text-[13px] font-medium text-graphite">Milestones</legend>
              {milestones.fields.map((m, i) => (
                <div key={m.id} className="grid grid-cols-[auto_1fr_160px_auto] items-center gap-2">
                  <input type="checkbox" aria-label={`Milestone ${i + 1} done`} className="size-4 accent-[var(--color-teal)]" {...form.register(`milestones.${i}.done` as const)} />
                  <Input aria-label={`Milestone ${i + 1} title`} {...form.register(`milestones.${i}.title` as const)} />
                  <Input aria-label={`Milestone ${i + 1} date`} type="date" {...form.register(`milestones.${i}.dueDate` as const)} />
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove milestone ${i + 1}`} onClick={() => milestones.remove(i)}><Trash2 /></Button>
                </div>
              ))}
              {e.milestones ? <p className="text-xs text-danger-fg">Each milestone needs a title and date.</p> : null}
              <Button type="button" size="sm" variant="link" onClick={() => milestones.append({ id: createId("m"), title: "", dueDate: "", done: false })}><Plus /> Add milestone</Button>
            </fieldset>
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

/* Funding requests ------------------------------------------------------------ */

const fundingSchema = z.object({
  programme: z.string().trim().min(3, "Enter the programme"),
  provider: z.string().trim().min(2, "Enter the provider"),
  amount: z.coerce.number<string | number>().positive("Enter the amount requested").max(250000, "Requests above R250,000 need an executive business case"),
  justification: z.string().trim().min(20, "Explain how this supports your role (at least 20 characters)"),
});

export function FundingRequestDialog({ open, onOpenChange, request }: { open: boolean; onOpenChange: (o: boolean) => void; request?: FundingRequest }) {
  const form = useForm<z.input<typeof fundingSchema>, unknown, z.output<typeof fundingSchema>>({
    resolver: zodResolver(fundingSchema),
    values: request ? { programme: request.programme, provider: request.provider, amount: request.amount, justification: request.justification } : { programme: "", provider: "", amount: "", justification: "" },
  });
  const [submit, setSubmit] = useState(true);
  const mutation = useAppMutation({
    mutationFn: (v: z.output<typeof fundingSchema>) =>
      request ? repositories.performance.updateFundingRequest(request.id, { ...v, status: submit ? "submitted" : request.status }) : repositories.performance.createFundingRequest({ ...v, submit }),
    invalidate: ["performance"],
    success: submit ? "Request submitted for approval (demo — no approver is notified)" : "Draft saved",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} noValidate>
          <DialogHeader title={request ? "Edit funding request" : "Request external training"} description="Funding requests are reviewed by your manager and HR." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField className="sm:col-span-2" label="Programme" htmlFor="fr-programme" error={e.programme?.message}><Input id="fr-programme" {...form.register("programme")} /></FormField>
            <FormField label="Provider" htmlFor="fr-provider" error={e.provider?.message}><Input id="fr-provider" {...form.register("provider")} /></FormField>
            <FormField label="Amount (ZAR)" htmlFor="fr-amount" error={e.amount?.message}><Input id="fr-amount" type="number" min={0} {...form.register("amount")} /></FormField>
            <FormField className="sm:col-span-2" label="Business justification" htmlFor="fr-justification" error={e.justification?.message}><Textarea id="fr-justification" rows={4} {...form.register("justification")} /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="secondary" pending={mutation.isPending && !submit} onClick={() => setSubmit(false)}>Save draft</Button>
            <Button type="submit" pending={mutation.isPending && submit} onClick={() => setSubmit(true)}>Submit request</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MyRequestsDialog({ open, onOpenChange, requests, onEdit }: { open: boolean; onOpenChange: (o: boolean) => void; requests: FundingRequest[]; onEdit: (r: FundingRequest) => void }) {
  const withdraw = useAppMutation({ mutationFn: (id: string) => repositories.performance.updateFundingRequest(id, { status: "withdrawn" }), invalidate: ["performance"], success: "Request withdrawn" });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.performance.deleteFundingRequest(id), invalidate: ["performance"], success: "Draft removed" });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="My requests" description="Training funding requests and their approval status." />
        <DialogBody>
          {requests.length === 0 ? <p className="py-6 text-center text-sm text-slate">You have not made any requests yet.</p> : null}
          <ul className="divide-y divide-line border border-line">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block text-navy">{r.programme}</span>
                  <span className="block text-xs text-slate">{r.provider} · {formatCurrency(r.amount)} · {r.submittedAt ? `Submitted ${formatDate(r.submittedAt)}` : "Not submitted"}</span>
                </span>
                <StatusBadge status={r.status} />
                {r.status === "draft" ? (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => onEdit(r)}>Edit</Button>
                    <Button size="sm" variant="ghost" className="text-danger-fg" pending={remove.isPending && remove.variables === r.id} onClick={() => remove.mutate(r.id)}>Delete</Button>
                  </>
                ) : r.status === "submitted" ? (
                  <Button size="sm" variant="ghost" className="text-danger-fg" pending={withdraw.isPending && withdraw.variables === r.id} onClick={() => withdraw.mutate(r.id)}>Withdraw</Button>
                ) : null}
              </li>
            ))}
          </ul>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

