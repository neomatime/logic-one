"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { History, MessageSquarePlus, MoreHorizontal, Paperclip, Pencil, Plus, Target, Trash2, Trophy } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { CardSkeleton, EmptyState, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { FormField, Input, Textarea } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useWorkAchievements } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { WorkAchievement } from "@/types/domain";
import { useLockedIds } from "../hooks/use-work";
import { CorrectionDialog, EvidenceDialog, KpiLinkDialog, RecordMeta, RevisionsDialog } from "./kpi-link-dialog";

const schema = z.object({
  date: z.string().min(1, "Choose the date"),
  title: z.string().trim().min(5, "Name the achievement").max(160),
  description: z.string().trim().min(10, "Describe what you did"),
  impact: z.string().trim().min(10, "Describe the impact or outcome"),
});
type Form = z.infer<typeof schema>;

function AchievementDialog({ open, onOpenChange, achievement }: { open: boolean; onOpenChange: (o: boolean) => void; achievement?: WorkAchievement }) {
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: achievement ? { date: formatDate(achievement.date, "yyyy-MM-dd"), title: achievement.title, description: achievement.description, impact: achievement.impact } : { date: formatDate(new Date(), "yyyy-MM-dd"), title: "", description: "", impact: "" },
  });
  const save = useAppMutation({
    mutationFn: (v: Form) => {
      const input = { ...v, date: new Date(`${v.date}T12:00:00`).toISOString() };
      return achievement ? repositories.work.updateAchievement(achievement.id, input) : repositories.work.createAchievement(input);
    },
    invalidate: ["work"],
    success: achievement ? "Achievement updated" : "Achievement recorded",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
          <DialogHeader title={achievement ? "Edit achievement" : "Record an achievement"} description="For significant contributions — delivering a project, improving a process, resolving a major challenge. Routine tasks belong in the planner." />
          <DialogBody className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <FormField label="Achievement" htmlFor="ac-title" error={e.title?.message}><Input id="ac-title" {...form.register("title")} /></FormField>
            <FormField label="Date" htmlFor="ac-date" error={e.date?.message}><Input id="ac-date" type="date" {...form.register("date")} /></FormField>
            <FormField className="sm:col-span-2" label="What you did" htmlFor="ac-desc" error={e.description?.message}><Textarea id="ac-desc" rows={3} {...form.register("description")} /></FormField>
            <FormField className="sm:col-span-2" label="Impact / outcome" htmlFor="ac-impact" error={e.impact?.message}><Textarea id="ac-impact" rows={2} {...form.register("impact")} /></FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Panel = { kind: "edit" | "link" | "evidence" | "correction" | "history" | "delete"; a: WorkAchievement } | null;

export function Achievements() {
  const achievements = useWorkAchievements();
  const locked = useLockedIds();
  const [creating, setCreating] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const close = (o: boolean) => !o && setPanel(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.work.deleteAchievement(id), invalidate: ["work", "kpis"], success: "Achievement deleted" });
  const target = panel ? { recordType: "achievement" as const, recordId: panel.a.id, title: panel.a.title } : null;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate">Significant contributions you choose to record. Completed tasks are not added automatically.</p>
        <Button onClick={() => setCreating(true)}><Plus /> Record achievement</Button>
      </div>
      <QueryBoundary queries={[achievements]} skeleton={<div className="grid gap-4 md:grid-cols-2"><CardSkeleton /><CardSkeleton /></div>}>
        {() => {
          const list = [...achievements.data!].sort((a, b) => b.date.localeCompare(a.date));
          if (!list.length) return <div className="border border-line bg-white"><EmptyState icon={Trophy} title="No achievements recorded yet" description="Capture significant contributions while the details are fresh." action={<Button size="sm" onClick={() => setCreating(true)}>Record achievement</Button>} /></div>;
          return (
            <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {list.map((a) => {
                const isLocked = locked.has(a.id);
                return (
                  <li key={a.id} className="flex flex-col border border-line bg-white p-5 transition-colors hover:border-[#d5dbe0]">
                    <div className="flex items-start gap-3">
                      <Trophy className="mt-0.5 size-6 shrink-0 text-teal" strokeWidth={1.4} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="text-[16px] text-navy">{a.title}</p>
                        <p className="text-xs text-slate">{formatDate(a.date)}</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger className="p-1.5 hover:bg-line-soft" aria-label={`Actions for ${a.title}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {!isLocked ? <DropdownMenuItem onSelect={() => setPanel({ kind: "edit", a })}><Pencil /> Edit</DropdownMenuItem> : null}
                          <DropdownMenuItem onSelect={() => setPanel({ kind: "link", a })}><Target /> Link to KPI</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setPanel({ kind: "evidence", a })}><Paperclip /> Evidence</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setPanel({ kind: "history", a })}><History /> History</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setPanel({ kind: "correction", a })}><MessageSquarePlus /> Add correction</DropdownMenuItem>
                          {!isLocked ? <><DropdownMenuSeparator /><DropdownMenuItem destructive onSelect={() => setPanel({ kind: "delete", a })}><Trash2 /> Delete</DropdownMenuItem></> : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <p className="mt-3 text-sm text-graphite">{a.description}</p>
                    <p className="mt-2 border-l-[3px] border-teal pl-3 text-sm text-graphite"><span className="text-slate">Impact: </span>{a.impact}</p>
                    {a.corrections.map((c) => <p key={c.id} className="mt-2 text-xs text-graphite">Correction ({formatDateTime(c.at)}): {c.text}</p>)}
                    <div className="mt-auto pt-3"><RecordMeta recordId={a.id} locked={isLocked} /></div>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </QueryBoundary>
      {creating ? <AchievementDialog open onOpenChange={setCreating} /> : null}
      {panel?.kind === "edit" ? <AchievementDialog key={panel.a.id} open onOpenChange={close} achievement={panel.a} /> : null}
      {panel?.kind === "link" ? <KpiLinkDialog key={panel.a.id} target={target} onOpenChange={close} /> : null}
      <EvidenceDialog target={panel?.kind === "evidence" ? target : null} onOpenChange={close} />
      <CorrectionDialog target={panel?.kind === "correction" ? target : null} onOpenChange={close} />
      <RevisionsDialog record={panel?.kind === "history" ? panel.a : null} onOpenChange={close} />
      <ConfirmationDialog open={panel?.kind === "delete"} onOpenChange={close} destructive title="Delete achievement?" description={`“${panel?.a.title}” will be permanently removed with its links and evidence.`} confirmLabel="Delete" onConfirm={() => remove.mutateAsync(panel!.a.id)} />
    </div>
  );
}
