"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { History, MessageSquarePlus, MoreHorizontal, NotebookPen, Paperclip, Pencil, Plus, Target, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { SearchField } from "@/components/common/search-field";
import { EmptyState, ListSkeleton, NoResults, QueryBoundary } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { FormField, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useWorkEntries, useWorkItems, useWorkLinks } from "@/hooks/use-data";
import { formatDate, formatDateTime } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { WorkEntry, WorkEntryCategory } from "@/types/domain";
import { useLockedIds } from "../hooks/use-work";
import { ENTRY_CATEGORY_LABEL } from "../services/work-logic";
import { CorrectionDialog, EvidenceDialog, KpiLinkDialog, objectiveTitle, RecordMeta, RevisionsDialog, useLinkableObjectives } from "./kpi-link-dialog";

const entrySchema = z.object({
  date: z.string().min(1, "Choose the date"),
  category: z.enum(["completed-work", "progress", "contribution", "deliverable", "meeting", "challenge", "escalation", "improvement", "context"]),
  title: z.string().trim().min(3, "Summarise the entry").max(160),
  description: z.string().trim().min(5, "Describe what happened").max(2000),
  taskId: z.string(),
});
type EntryForm = z.infer<typeof entrySchema>;

export function EntryDialog({ open, onOpenChange, entry, preset }: { open: boolean; onOpenChange: (o: boolean) => void; entry?: WorkEntry; preset?: Partial<EntryForm> }) {
  const items = useWorkItems();
  const form = useForm<EntryForm>({
    resolver: zodResolver(entrySchema),
    defaultValues: entry
      ? { date: formatDate(entry.date, "yyyy-MM-dd"), category: entry.category, title: entry.title, description: entry.description, taskId: entry.taskId ?? "" }
      : { date: formatDate(new Date(), "yyyy-MM-dd"), category: "completed-work", title: "", description: "", taskId: "", ...preset },
  });
  const save = useAppMutation({
    mutationFn: (v: EntryForm) => {
      const input = { ...v, date: new Date(`${v.date}T12:00:00`).toISOString(), taskId: v.taskId || null };
      return entry ? repositories.work.updateEntry(entry.id, input) : repositories.work.createEntry(input);
    },
    invalidate: ["work"],
    success: entry ? "Entry updated" : "Entry logged",
    onSuccess: () => onOpenChange(false),
  });
  const e = form.formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <form onSubmit={form.handleSubmit((v) => save.mutate(v))} noValidate>
          <DialogHeader title={entry ? "Edit work log entry" : "Log work"} description="Record what you did, decided or ran into. Edits are kept in the record's history." />
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="Date" htmlFor="we-date" error={e.date?.message}><Input id="we-date" type="date" {...form.register("date")} /></FormField>
            <FormField label="Category" htmlFor="we-category"><Select id="we-category" {...form.register("category")}>{Object.entries(ENTRY_CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></FormField>
            <FormField className="sm:col-span-2" label="Title" htmlFor="we-title" error={e.title?.message}><Input id="we-title" {...form.register("title")} /></FormField>
            <FormField className="sm:col-span-2" label="Description" htmlFor="we-description" error={e.description?.message}><Textarea id="we-description" rows={4} {...form.register("description")} /></FormField>
            <FormField className="sm:col-span-2" label="Related task (optional)" htmlFor="we-task">
              <Select id="we-task" {...form.register("taskId")}>
                <option value="">None</option>
                {(items.data ?? []).filter((t) => !t.personal).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </Select>
            </FormField>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" pending={save.isPending}>{entry ? "Save" : "Log entry"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Panel = { kind: "edit" | "link" | "evidence" | "correction" | "history" | "delete"; entry: WorkEntry } | null;

export function WorkLog() {
  const entries = useWorkEntries();
  const items = useWorkItems();
  const links = useWorkLinks();
  const locked = useLockedIds();
  const { all } = useLinkableObjectives();
  const [creating, setCreating] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"" | WorkEntryCategory>("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [taskId, setTaskId] = useState("");
  const [objectiveId, setObjectiveId] = useState("");
  const close = (o: boolean) => !o && setPanel(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.work.deleteEntry(id), invalidate: ["work", "kpis"], success: "Entry deleted" });
  const reset = () => { setQuery(""); setCategory(""); setFrom(""); setTo(""); setTaskId(""); setObjectiveId(""); };
  const target = panel ? { recordType: "entry" as const, recordId: panel.entry.id, title: panel.entry.title } : null;
  const objectiveOptions = Array.from(new Map((links.data ?? []).filter((l) => l.recordType === "entry").map((l) => [l.objectiveId, objectiveTitle(all, l.objectiveId)])).entries());

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
        <SearchField className="xl:w-72" value={query} onChange={setQuery} label="Search work log" placeholder="Search the work log..." />
        <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-5">
          <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value as WorkEntryCategory | "")}><option value="">All categories</option>{Object.entries(ENTRY_CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select aria-label="Filter by task" value={taskId} onChange={(e) => setTaskId(e.target.value)}><option value="">All tasks</option>{(items.data ?? []).filter((t) => (entries.data ?? []).some((x) => x.taskId === t.id)).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select>
          <Select aria-label="Filter by KPI objective" value={objectiveId} onChange={(e) => setObjectiveId(e.target.value)}><option value="">All KPIs</option>{objectiveOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}</Select>
          <Input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button onClick={() => setCreating(true)}><Plus /> Log work</Button>
      </div>
      <section aria-label="Work log" className="border border-line bg-white">
        <QueryBoundary queries={[entries, items, links]} skeleton={<ListSkeleton rows={5} className="p-5" />}>
          {() => {
            const linked = (id: string) => (links.data ?? []).filter((l) => l.recordId === id).map((l) => l.objectiveId);
            const rows = entries.data!
              .filter(
                (e) =>
                  (!query || `${e.title} ${e.description}`.toLowerCase().includes(query.toLowerCase())) &&
                  (!category || e.category === category) &&
                  (!taskId || e.taskId === taskId) &&
                  (!objectiveId || linked(e.id).includes(objectiveId)) &&
                  (!from || e.date.slice(0, 10) >= from) &&
                  (!to || e.date.slice(0, 10) <= to),
              )
              .sort((a, b) => b.date.localeCompare(a.date));
            const filtered = query || category || taskId || objectiveId || from || to;
            if (rows.length === 0) return filtered ? <NoResults onReset={reset} /> : <EmptyState icon={NotebookPen} title="Your work log is empty" description="Log completed work, decisions, blockers and improvements as they happen." action={<Button size="sm" onClick={() => setCreating(true)}>Log work</Button>} />;
            return (
              <ol className="divide-y divide-line">
                <AnimatePresence initial={false}>
                  {rows.map((e) => {
                    const isLocked = locked.has(e.id);
                    const task = items.data?.find((t) => t.id === e.taskId);
                    return (
                      <motion.li key={e.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex gap-4 px-4 py-3.5">
                        <time dateTime={e.date} className="w-16 shrink-0 text-center"><span className="block text-xl leading-none text-navy tabular">{formatDate(e.date, "dd")}</span><span className="text-xs text-slate">{formatDate(e.date, "MMM yy")}</span></time>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-[15px] text-navy">{e.title} <Badge tone={e.category === "escalation" || e.category === "challenge" ? "amber" : e.category === "context" ? "info" : "neutral"}>{ENTRY_CATEGORY_LABEL[e.category]}</Badge></p>
                          <p className="mt-0.5 text-[13px] text-graphite">{e.description}</p>
                          {task ? <p className="mt-0.5 text-xs text-slate">Task: {task.title}</p> : null}
                          {e.corrections.map((c) => <p key={c.id} className="mt-1 border-l-[3px] border-teal pl-2 text-xs text-graphite">Correction ({formatDateTime(c.at)}): {c.text}</p>)}
                          <RecordMeta recordId={e.id} locked={isLocked} />
                          <p className="mt-1 text-[11px] text-slate">Created {formatDateTime(e.createdAt)}{e.revisions.length ? ` · edited ${e.revisions.length}×` : ""}</p>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger className="h-fit p-1.5 hover:bg-line-soft" aria-label={`Actions for ${e.title}`}><MoreHorizontal className="size-5" /></DropdownMenuTrigger>
                          <DropdownMenuContent>
                            {!isLocked ? <DropdownMenuItem onSelect={() => setPanel({ kind: "edit", entry: e })}><Pencil /> Edit</DropdownMenuItem> : null}
                            <DropdownMenuItem onSelect={() => setPanel({ kind: "link", entry: e })}><Target /> Link to KPI</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setPanel({ kind: "evidence", entry: e })}><Paperclip /> Evidence</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setPanel({ kind: "history", entry: e })}><History /> History</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setPanel({ kind: "correction", entry: e })}><MessageSquarePlus /> Add correction</DropdownMenuItem>
                            {!isLocked ? <><DropdownMenuSeparator /><DropdownMenuItem destructive onSelect={() => setPanel({ kind: "delete", entry: e })}><Trash2 /> Delete</DropdownMenuItem></> : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ol>
            );
          }}
        </QueryBoundary>
      </section>
      {creating ? <EntryDialog open onOpenChange={setCreating} /> : null}
      {panel?.kind === "edit" ? <EntryDialog key={panel.entry.id} open onOpenChange={close} entry={panel.entry} /> : null}
      {panel?.kind === "link" ? <KpiLinkDialog key={panel.entry.id} target={target} onOpenChange={close} /> : null}
      <EvidenceDialog target={panel?.kind === "evidence" ? target : null} onOpenChange={close} />
      <CorrectionDialog target={panel?.kind === "correction" ? target : null} onOpenChange={close} />
      <RevisionsDialog record={panel?.kind === "history" ? panel.entry : null} onOpenChange={close} />
      <ConfirmationDialog open={panel?.kind === "delete"} onOpenChange={close} destructive title="Delete entry?" description={`“${panel?.entry.title}” will be permanently removed with its links and evidence.`} confirmLabel="Delete" onConfirm={() => remove.mutateAsync(panel!.entry.id)} />
    </div>
  );
}
