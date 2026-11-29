"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Select } from "@/components/ui/form-controls";
import { FOCUS_AREAS } from "@/features/performance/services/metrics";
import { SettingsPanel } from "@/features/settings/components/settings-shell";
import { useAppMutation, useKpiTemplates, useOrganisation, usePermissions } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { KpiTemplate, Organisation } from "@/types/domain";
import { weightTotal } from "../services/kpi-logic";

const schema = z
  .object({
    name: z.string().trim().min(3, "Enter a template name"),
    description: z.string().trim().min(3, "Describe when to use it"),
    objectives: z
      .array(
        z.object({
          title: z.string().trim().min(3, "Required"),
          description: z.string(),
          focusArea: z.enum(["Objectives", "Delivery & Execution", "Collaboration", "Capability Growth", "Value & Impact"]),
          weight: z.coerce.number<string | number>().min(1).max(100),
          target: z.coerce.number<string | number>().positive(),
          unit: z.string().trim().min(1),
          criteria: z.string().trim().min(3, "Required"),
          component: z.enum(["work-accountability"]).nullish(),
        }),
      )
      .min(1),
  })
  .refine((v) => Math.abs(weightTotal(v.objectives) - 100) < 0.001, { message: "Weightings must total 100%", path: ["objectives"] });

function TemplateDialog({ template, onOpenChange }: { template?: KpiTemplate; onOpenChange: (o: boolean) => void }) {
  const form = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: template ? { name: template.name, description: template.description, objectives: template.objectives } : { name: "", description: "", objectives: [{ title: "", description: "", focusArea: "Objectives", weight: 100, target: 100, unit: "%", criteria: "" }] },
  });
  const objectives = useFieldArray({ control: form.control, name: "objectives" });
  const watched = useWatch({ control: form.control, name: "objectives" });
  const total = weightTotal((watched ?? []).map((o) => ({ weight: Number(o?.weight) || 0 })));
  const save = useAppMutation({ mutationFn: (v: z.output<typeof schema>) => repositories.kpis.saveTemplate({ id: template?.id, ...v }), invalidate: ["kpis"], success: "Template saved", onSuccess: () => onOpenChange(false) });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader title={template ? "Edit KPI template" : "New KPI template"} />
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Name" htmlFor="kt-name" error={form.formState.errors.name?.message}><Input id="kt-name" {...form.register("name")} /></FormField>
              <FormField label="Description" htmlFor="kt-desc" error={form.formState.errors.description?.message}><Input id="kt-desc" {...form.register("description")} /></FormField>
            </div>
            <p className={cn("text-sm tabular", Math.abs(total - 100) < 0.001 ? "text-teal-strong" : "text-amber-fg")}>Total weighting: {total}%</p>
            {form.formState.errors.objectives?.root?.message || form.formState.errors.objectives?.message ? <p role="alert" className="text-sm text-danger-fg">{form.formState.errors.objectives?.root?.message ?? form.formState.errors.objectives?.message}</p> : null}
            {objectives.fields.map((f, i) => (
              <div key={f.id} className="grid gap-2 border border-line p-3 sm:grid-cols-[2fr_1.2fr_80px_90px_90px_2fr_auto]">
                <Input aria-label={`Objective ${i + 1} title`} placeholder="Objective" {...form.register(`objectives.${i}.title` as const)} />
                <Select aria-label={`Objective ${i + 1} focus area`} {...form.register(`objectives.${i}.focusArea` as const)}>{FOCUS_AREAS.map((a) => <option key={a}>{a}</option>)}</Select>
                <Input aria-label={`Objective ${i + 1} weight`} type="number" {...form.register(`objectives.${i}.weight` as const)} />
                <Input aria-label={`Objective ${i + 1} target`} type="number" step="any" {...form.register(`objectives.${i}.target` as const)} />
                <Input aria-label={`Objective ${i + 1} unit`} {...form.register(`objectives.${i}.unit` as const)} />
                <Input aria-label={`Objective ${i + 1} criteria`} placeholder="Evaluation criteria" {...form.register(`objectives.${i}.criteria` as const)} />
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove objective ${i + 1}`} disabled={objectives.fields.length === 1} onClick={() => objectives.remove(i)}><Trash2 /></Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="secondary" onClick={() => objectives.append({ title: "", description: "", focusArea: "Objectives", weight: 0, target: 100, unit: "%", criteria: "" })}><Plus /> Add objective</Button>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save template</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** KPI cycle, review cadence and template administration (Settings > Performance). */
export function KpiSettingsPanel() {
  const org = useOrganisation();
  const templates = useKpiTemplates();
  const { can } = usePermissions();
  const [editing, setEditing] = useState<{ template?: KpiTemplate } | null>(null);
  const [deleting, setDeleting] = useState<KpiTemplate | null>(null);
  const save = useAppMutation({ mutationFn: (patch: Partial<Organisation>) => repositories.organisation.updateOrganisation(patch), invalidate: ["organisation"], success: "KPI settings saved" });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.kpis.deleteTemplate(id), invalidate: ["kpis"], success: "Template deleted" });
  if (!can("kpi.configure")) return null;
  return (
    <SettingsPanel title="KPI Agreements" description="Cycle, review cadence and agreement templates." icon={Target} action={<Button size="sm" variant="secondary" onClick={() => setEditing({})}><Plus /> New template</Button>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Agreement cycle" htmlFor="kpi-cycle">
          <Select id="kpi-cycle" value={org.data?.kpiCycle ?? "annual"} onChange={(e) => save.mutate({ kpiCycle: e.target.value as Organisation["kpiCycle"] })}><option value="annual">Annual</option><option value="biannual">Biannual</option></Select>
        </FormField>
        <FormField label="Review frequency" htmlFor="kpi-reviews">
          <Select id="kpi-reviews" value={org.data?.kpiReviewFrequency ?? "quarterly"} onChange={(e) => save.mutate({ kpiReviewFrequency: e.target.value as Organisation["kpiReviewFrequency"] })}><option value="quarterly">Quarterly</option><option value="biannual">Biannual</option></Select>
        </FormField>
      </div>
      <ul className="mt-4 divide-y divide-line border border-line">
        {(templates.data ?? []).map((t) => (
          <li key={t.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
            <span className="flex-1"><span className="block text-navy">{t.name}</span><span className="block text-xs text-slate">{t.objectives.length} objectives · {t.description}</span></span>
            <Button size="icon-sm" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEditing({ template: t })}><Pencil /></Button>
            <Button size="icon-sm" variant="ghost" aria-label={`Delete ${t.name}`} onClick={() => setDeleting(t)}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate">KPI permissions are managed under People & Access &gt; Roles & Permissions.</p>
      {editing ? <TemplateDialog template={editing.template} onOpenChange={(o) => !o && setEditing(null)} /> : null}
      <ConfirmationDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} destructive title="Delete template?" description={`“${deleting?.name}” will no longer be offered for new agreements. Existing agreements are unaffected.`} confirmLabel="Delete" onConfirm={() => remove.mutateAsync(deleting!.id)} />
    </SettingsPanel>
  );
}
