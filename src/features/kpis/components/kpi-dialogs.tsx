"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, ShieldAlert, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { Checkbox } from "@/components/ui/menus";
import { FOCUS_AREAS } from "@/features/performance/services/metrics";
import { useAppMutation, useCurrentUser, useKpiTemplates, useUsers } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { KpiAgreement, KpiObjective, KpiObjectiveRating } from "@/types/domain";
import { weightTotal } from "../services/kpi-logic";

/* Agreement create / edit ---------------------------------------------------- */

const objectiveSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "Objective title required"),
  description: z.string().trim().max(300),
  focusArea: z.enum(["Objectives", "Delivery & Execution", "Collaboration", "Capability Growth", "Value & Impact"]),
  weight: z.coerce.number<string | number>().min(1, "Min 1%").max(100, "Max 100%"),
  target: z.coerce.number<string | number>().positive("Target must be above 0"),
  unit: z.string().trim().min(1, "Unit required"),
  criteria: z.string().trim().min(5, "Describe how it is evaluated"),
  component: z.enum(["work-accountability"]).nullish(),
});

const agreementSchema = z
  .object({
    employeeId: z.string().min(1, "Choose an employee"),
    title: z.string().trim().min(5, "Enter a title"),
    cycle: z.string().regex(/^\d{4}$/, "Use a year, e.g. 2026"),
    periodStart: z.string().min(1, "Required"),
    periodEnd: z.string().min(1, "Required"),
    objectives: z.array(objectiveSchema).min(1, "Add at least one objective"),
  })
  .refine((v) => v.periodEnd > v.periodStart, { message: "The period must end after it starts", path: ["periodEnd"] });

type AgreementForm = z.input<typeof agreementSchema>;

const blankObjective = (): AgreementForm["objectives"][number] => ({ title: "", description: "", focusArea: "Objectives", weight: 20, target: 100, unit: "%", criteria: "" });

export function AgreementFormDialog({ open, onOpenChange, agreement }: { open: boolean; onOpenChange: (o: boolean) => void; agreement?: KpiAgreement }) {
  const router = useRouter();
  const { data: me } = useCurrentUser();
  const users = useUsers();
  const templates = useKpiTemplates();
  const year = new Date().getFullYear();
  const [sendAfterSave, setSendAfterSave] = useState(false);
  const [weightError, setWeightError] = useState<string>();
  const form = useForm<AgreementForm, unknown, z.output<typeof agreementSchema>>({
    resolver: zodResolver(agreementSchema),
    defaultValues: agreement
      ? {
          employeeId: agreement.employeeId,
          title: agreement.title,
          cycle: agreement.cycle,
          periodStart: formatDate(agreement.periodStart, "yyyy-MM-dd"),
          periodEnd: formatDate(agreement.periodEnd, "yyyy-MM-dd"),
          objectives: agreement.objectives.map(({ progressUpdates: _p, actual: _a, ...o }) => o),
        }
      : { employeeId: "", title: `${year} KPI Agreement`, cycle: String(year), periodStart: `${year}-01-01`, periodEnd: `${year}-12-31`, objectives: [blankObjective()] },
  });
  const objectives = useFieldArray({ control: form.control, name: "objectives" });
  const watched = useWatch({ control: form.control, name: "objectives" });
  const total = weightTotal((watched ?? []).map((o) => ({ weight: Number(o?.weight) || 0 })));
  const team = (users.data ?? []).filter((u) => u.managerId === me?.id && u.status === "active");

  const save = useAppMutation({
    mutationFn: async (v: z.output<typeof agreementSchema>) => {
      const payload = { title: v.title, periodStart: new Date(v.periodStart).toISOString(), periodEnd: new Date(`${v.periodEnd}T17:00:00`).toISOString(), objectives: v.objectives };
      const saved = agreement ? await repositories.kpis.updateDraft(agreement.id, payload) : await repositories.kpis.createAgreement({ ...payload, employeeId: v.employeeId, cycle: v.cycle });
      if (sendAfterSave) return repositories.kpis.submitToEmployee(saved.id, agreement?.status === "amendment-requested" ? "Amended in response to the employee's request." : undefined);
      return saved;
    },
    invalidate: ["kpis", "performance"],
    success: () => (sendAfterSave ? "Agreement sent to the employee for review" : agreement ? "Draft saved" : "Draft agreement created"),
    onSuccess: (a) => {
      onOpenChange(false);
      if (!agreement) router.push(`/kpis/${a.id}`);
    },
  });

  const applyTemplate = (id: string) => {
    const t = templates.data?.find((x) => x.id === id);
    if (t) objectives.replace(t.objectives.map((o) => ({ ...o })));
  };

  const submit = (send: boolean) => {
    setSendAfterSave(send);
    if (send && Math.abs(total - 100) > 0.001) {
      setWeightError(`Weightings must total 100% before sending (currently ${total}%).`);
      return;
    }
    setWeightError(undefined);
    void form.handleSubmit((v) => save.mutate(v))();
  };

  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl" className="h-[min(94dvh,900px)]">
        <DialogHeader title={agreement ? "Edit KPI agreement" : "New KPI agreement"} description={agreement?.status === "amendment-requested" ? "Sending will issue a new version of the agreement for the employee to review." : "Define objectives, measurable targets, weightings and evaluation criteria."} />
        <DialogBody className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-4">
            <FormField className="sm:col-span-2" label="Employee" htmlFor="ag-employee" error={e.employeeId?.message}>
              <Select id="ag-employee" disabled={!!agreement} {...form.register("employeeId")}>
                <option value="">Choose a direct report</option>
                {(agreement ? users.data ?? [] : team).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName} · {u.jobTitle}
                  </option>
                ))}
              </Select>
            </FormField>
            {!agreement ? (
              <FormField className="sm:col-span-2" label="Start from template" htmlFor="ag-template">
                <Select id="ag-template" defaultValue="" onChange={(ev) => applyTemplate(ev.target.value)}>
                  <option value="">No template</option>
                  {(templates.data ?? []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}
            <FormField className="sm:col-span-2" label="Title" htmlFor="ag-title" error={e.title?.message}>
              <Input id="ag-title" {...form.register("title")} />
            </FormField>
            <FormField label="Review period start" htmlFor="ag-start" error={e.periodStart?.message}>
              <Input id="ag-start" type="date" {...form.register("periodStart")} />
            </FormField>
            <FormField label="Review period end" htmlFor="ag-end" error={e.periodEnd?.message}>
              <Input id="ag-end" type="date" {...form.register("periodEnd")} />
            </FormField>
          </div>

          <fieldset className="space-y-3">
            <legend className="flex w-full items-center justify-between">
              <span className="text-sm font-medium text-navy">Objectives</span>
            </legend>
            <div className="flex items-center justify-between">
              <span className={cn("text-sm tabular", Math.abs(total - 100) < 0.001 ? "text-teal-strong" : "text-amber-fg")} aria-live="polite">
                Total weighting: {total}% {Math.abs(total - 100) < 0.001 ? "✓" : "(must equal 100%)"}
              </span>
              <Button type="button" size="sm" variant="secondary" onClick={() => objectives.append(blankObjective())}>
                <Plus /> Add objective
              </Button>
            </div>
            {objectives.fields.map((field, i) => {
              const oe = e.objectives?.[i];
              return (
                <div key={field.id} className="grid gap-3 border border-line p-4 sm:grid-cols-6">
                  <FormField className="sm:col-span-4" label={`Objective ${i + 1}`} htmlFor={`o-${i}-title`} error={oe?.title?.message}>
                    <Input id={`o-${i}-title`} {...form.register(`objectives.${i}.title` as const)} />
                  </FormField>
                  <FormField className="sm:col-span-2" label="Focus area" htmlFor={`o-${i}-focus`}>
                    <Select id={`o-${i}-focus`} {...form.register(`objectives.${i}.focusArea` as const)}>
                      {FOCUS_AREAS.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField label="Weight %" htmlFor={`o-${i}-weight`} error={oe?.weight?.message}>
                    <Input id={`o-${i}-weight`} type="number" min={1} max={100} {...form.register(`objectives.${i}.weight` as const)} />
                  </FormField>
                  <FormField label="Target" htmlFor={`o-${i}-target`} error={oe?.target?.message}>
                    <Input id={`o-${i}-target`} type="number" step="any" {...form.register(`objectives.${i}.target` as const)} />
                  </FormField>
                  <FormField label="Unit" htmlFor={`o-${i}-unit`} error={oe?.unit?.message}>
                    <Input id={`o-${i}-unit`} {...form.register(`objectives.${i}.unit` as const)} />
                  </FormField>
                  <FormField className="sm:col-span-3" label="Evaluation criteria" htmlFor={`o-${i}-criteria`} error={oe?.criteria?.message}>
                    <Input id={`o-${i}-criteria`} {...form.register(`objectives.${i}.criteria` as const)} />
                  </FormField>
                  <FormField className="sm:col-span-5" label="Description" htmlFor={`o-${i}-description`}>
                    <Input id={`o-${i}-description`} {...form.register(`objectives.${i}.description` as const)} />
                  </FormField>
                  <div className="flex items-end justify-end">
                    <Button type="button" variant="ghost" size="sm" disabled={objectives.fields.length === 1} onClick={() => objectives.remove(i)} aria-label={`Remove objective ${i + 1}`}>
                      <Trash2 /> Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </fieldset>
          {weightError ? (
            <p role="alert" className="text-sm text-danger-fg">
              {weightError}
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="secondary" pending={save.isPending && !sendAfterSave} onClick={() => submit(false)}>
            Save draft
          </Button>
          <Button pending={save.isPending && sendAfterSave} onClick={() => submit(true)}>
            Save & send to employee
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* Demo attestation ------------------------------------------------------------ */

export function AttestationDialog({
  open,
  onOpenChange,
  title,
  intent,
  agreement,
  signerName,
  confirmLabel,
  onConfirm,
  extra,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  intent: string;
  agreement: KpiAgreement;
  signerName: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  extra?: React.ReactNode;
}) {
  const [agree, setAgree] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader title={title} description={`${agreement.title} · version ${agreement.version}`} />
        <DialogBody className="space-y-4">
          <div className="flex gap-3 border-l-[3px] border-amber-fg bg-amber-bg px-4 py-3 text-sm text-amber-fg">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Demo attestation. LOGIC ONE records your identity, intent, timestamp and the agreement version, but this prototype does not create a legally verified electronic signature.</span>
          </div>
          <dl className="grid grid-cols-[9rem_1fr] gap-y-1.5 text-sm">
            <dt className="text-slate">Signing as</dt>
            <dd className="text-navy">{signerName}</dd>
            <dt className="text-slate">Agreement version</dt>
            <dd className="text-navy">v{agreement.version}</dd>
            <dt className="text-slate">Timestamp</dt>
            <dd className="text-navy">Recorded on confirmation</dd>
          </dl>
          {extra}
          <label className="flex items-start gap-3 text-sm text-graphite">
            <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} className="mt-0.5" />
            {intent}
          </label>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            disabled={!agree}
            pending={pending}
            onClick={async () => {
              setPending(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } catch {
                /* toast shown by the mutation */
              } finally {
                setPending(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* Progress update --------------------------------------------------------------- */

export function ProgressDialog({ agreement, objective, onOpenChange }: { agreement: KpiAgreement; objective: KpiObjective | null; onOpenChange: (o: boolean) => void }) {
  const [value, setValue] = useState(String(objective?.actual ?? ""));
  const [comment, setComment] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  const mutation = useAppMutation({
    mutationFn: () => repositories.kpis.recordProgress(agreement.id, objective!.id, { value: Number(value), comment: comment.trim(), evidence: file }),
    invalidate: ["kpis", "performance"],
    success: "Progress updated",
    onSuccess: () => onOpenChange(false),
  });
  if (!objective) return null;
  return (
    <Dialog open={!!objective} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            if (value === "" || Number.isNaN(Number(value)) || Number(value) < 0) return setError("Enter the current value (0 or more).");
            if (comment.trim().length < 3) return setError("Add a short comment explaining the update.");
            setError(undefined);
            mutation.mutate(undefined);
          }}
        >
          <DialogHeader title="Update progress" description={`${objective.title} · Target ${objective.target} ${objective.unit}`} />
          <DialogBody className="space-y-4">
            <FormField label={`Current value (${objective.unit})`} htmlFor="pg-value">
              <Input id="pg-value" type="number" step="any" min={0} value={value} onChange={(ev) => setValue(ev.target.value)} />
            </FormField>
            <FormField label="Comment" htmlFor="pg-comment">
              <Textarea id="pg-comment" rows={3} value={comment} onChange={(ev) => setComment(ev.target.value)} />
            </FormField>
            <FormField label="Evidence (optional)" htmlFor="pg-evidence" hint="Stored in this browser for the demo.">
              <Input id="pg-evidence" type="file" className="pt-2" onChange={(ev) => setFile(ev.target.files?.[0] ?? null)} />
            </FormField>
            {error ? (
              <p role="alert" className="text-sm text-danger-fg">
                {error}
              </p>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={mutation.isPending}>
              Save progress
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* Ratings (quarterly review, self-assessment, final ratings) ------------------------- */

export function RatingsDialog({
  open,
  onOpenChange,
  agreement,
  title,
  description,
  mode,
  usedQuarters = [],
  onSubmit,
  pending,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  agreement: KpiAgreement;
  title: string;
  description: string;
  mode: "quarterly" | "self" | "final";
  usedQuarters?: string[];
  pending: boolean;
  onSubmit: (v: { ratings: KpiObjectiveRating[]; comment: string; quarter: "Q1" | "Q2" | "Q3" | "Q4"; overall: number }) => void;
}) {
  const quarters = (["Q1", "Q2", "Q3", "Q4"] as const).filter((q) => !usedQuarters.includes(q));
  const [quarter, setQuarter] = useState<"Q1" | "Q2" | "Q3" | "Q4">(quarters[0] ?? "Q4");
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const [overall, setOverall] = useState("");
  const [error, setError] = useState<string>();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title={title} description={description} />
        <DialogBody className="space-y-4">
          {mode === "quarterly" ? (
            <FormField label="Quarter" htmlFor="rt-quarter">
              <Select id="rt-quarter" value={quarter} onChange={(ev) => setQuarter(ev.target.value as typeof quarter)}>
                {quarters.map((q) => (
                  <option key={q}>{q}</option>
                ))}
              </Select>
            </FormField>
          ) : null}
          <ol className="space-y-3">
            {agreement.objectives.map((o, i) => (
              <li key={o.id} className="border border-line p-4">
                <p className="text-sm text-navy">
                  {i + 1}. {o.title} <span className="text-xs text-slate">({o.weight}% · {o.actual}/{o.target} {o.unit})</span>
                </p>
                {mode !== "self" && agreement.finalAssessment?.selfRatings.length ? (
                  <p className="mt-1 text-xs text-slate">Self-rating: {agreement.finalAssessment.selfRatings.find((r) => r.objectiveId === o.id)?.rating ?? "—"}/5</p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={`Rating for ${o.title}`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={ratings[o.id] === n}
                      aria-label={`${n} out of 5`}
                      onClick={() => setRatings((r) => ({ ...r, [o.id]: n }))}
                      className={cn("size-9 border text-sm transition-colors", ratings[o.id] === n ? "border-teal bg-teal text-white" : "border-line text-graphite hover:border-steel")}
                    >
                      {n}
                    </button>
                  ))}
                  <Input aria-label={`Comment for ${o.title}`} placeholder="Comment (optional)" className="ml-2 h-9 flex-1" value={notes[o.id] ?? ""} onChange={(ev) => setNotes((x) => ({ ...x, [o.id]: ev.target.value }))} />
                </div>
              </li>
            ))}
          </ol>
          {mode === "final" ? (
            <FormField label="Overall rating (1–5)" htmlFor="rt-overall">
              <Select id="rt-overall" value={overall} onChange={(ev) => setOverall(ev.target.value)}>
                <option value="">Choose</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </FormField>
          ) : null}
          <FormField label={mode === "quarterly" ? "Feedback" : mode === "self" ? "Self-assessment summary" : "Manager comment"} htmlFor="rt-comment">
            <Textarea id="rt-comment" rows={3} value={comment} onChange={(ev) => setComment(ev.target.value)} />
          </FormField>
          {error ? (
            <p role="alert" className="text-sm text-danger-fg">
              {error}
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            pending={pending}
            onClick={() => {
              if (agreement.objectives.some((o) => !ratings[o.id])) return setError("Rate every objective.");
              if (comment.trim().length < 5) return setError("Add a short written summary.");
              if (mode === "final" && !overall) return setError("Choose an overall rating.");
              setError(undefined);
              onSubmit({ ratings: agreement.objectives.map((o) => ({ objectiveId: o.id, rating: ratings[o.id]!, comment: notes[o.id] ?? "" })), comment: comment.trim(), quarter, overall: Number(overall) });
            }}
          >
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
