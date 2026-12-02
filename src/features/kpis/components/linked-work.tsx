"use client";

import { CheckCircle2, Link2, NotebookPen, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/display";
import { Checkbox } from "@/components/ui/menus";
import { AttachmentChip } from "@/features/my-work/components/kpi-link-dialog";
import { ENTRY_CATEGORY_LABEL, TASK_STATUS_LABEL, type WorkData } from "@/features/my-work/services/work-logic";
import { useAppMutation, useWorkAchievements, useWorkEntries, useWorkItems, useWorkLinks } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { KpiAgreement, KpiObjective, WorkRecordType } from "@/types/domain";

const ICONS = { task: CheckCircle2, entry: NotebookPen, achievement: Trophy };
const TAB = { task: "planner", entry: "log", achievement: "achievements" };

/** Records linked to one objective. Each row references (not copies) the original record. */
export function LinkedWorkList({ agreement, objective, data, isEmployee }: { agreement: KpiAgreement; objective: KpiObjective; data: WorkData | undefined; isEmployee: boolean }) {
  if (!data) return null;
  const links = data.links.filter((l) => l.agreementId === agreement.id && l.objectiveId === objective.id);
  const rows = links
    .map((l) => {
      if (l.recordType === "task") {
        const t = data.items.find((x) => x.id === l.recordId);
        return t ? { type: "task" as const, id: t.id, title: t.title, date: t.completedAt ?? t.plannedDate, label: TASK_STATUS_LABEL[t.status] } : null;
      }
      if (l.recordType === "entry") {
        const e = data.entries.find((x) => x.id === l.recordId);
        return e ? { type: "entry" as const, id: e.id, title: e.title, date: e.date, label: ENTRY_CATEGORY_LABEL[e.category] } : null;
      }
      const a = data.achievements.find((x) => x.id === l.recordId);
      return a ? { type: "achievement" as const, id: a.id, title: a.title, date: a.date, label: "Achievement" } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (rows.length === 0) return <p className="mt-2 text-xs text-slate">No linked work yet.</p>;
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-xs text-teal-strong">Linked work ({rows.length})</summary>
      <ul className="mt-2 space-y-1.5 border-l-[3px] border-mist pl-3">
        {rows.map((r) => {
          const Icon = ICONS[r.type];
          const atts = data.attachments.filter((x) => x.recordId === r.id);
          return (
            <li key={`${r.type}-${r.id}`} className="flex flex-wrap items-center gap-2">
              <Icon className="size-3.5 text-teal" aria-hidden />
              {isEmployee ? (
                <Link href={TAB[r.type] === "achievements" ? "/my-journey?tab=achievements" : `/kpis/work?tab=${TAB[r.type]}`} className="text-graphite hover:text-teal-strong">{r.title}</Link>
              ) : (
                <span className="text-graphite">{r.title}</span>
              )}
              <Badge className="h-5 text-[11px]">{r.label}</Badge>
              <span className="text-xs text-slate">{formatDate(r.date)}</span>
              {atts.map((x) => <AttachmentChip key={x.id} attachment={x} />)}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** Employee picks existing work records to reference from an objective. */
export function LinkWorkDialog({ agreement, objective, onOpenChange }: { agreement: KpiAgreement; objective: KpiObjective; onOpenChange: (o: boolean) => void }) {
  const items = useWorkItems();
  const entries = useWorkEntries();
  const achievements = useWorkAchievements();
  const links = useWorkLinks();
  const isLinked = (id: string) => (links.data ?? []).some((l) => l.recordId === id && l.objectiveId === objective.id);
  const records: { type: WorkRecordType; id: string; title: string; date: string; label: string }[] = [
    ...(items.data ?? []).filter((t) => !t.personal).map((t) => ({ type: "task" as const, id: t.id, title: t.title, date: t.plannedDate, label: TASK_STATUS_LABEL[t.status] })),
    ...(entries.data ?? []).map((e) => ({ type: "entry" as const, id: e.id, title: e.title, date: e.date, label: ENTRY_CATEGORY_LABEL[e.category] })),
    ...(achievements.data ?? []).map((a) => ({ type: "achievement" as const, id: a.id, title: a.title, date: a.date, label: "Achievement" })),
  ]
    .filter((r) => r.date >= agreement.periodStart.slice(0, 10) || isLinked(r.id))
    .sort((a, b) => b.date.localeCompare(a.date));
  const [selected, setSelected] = useState<Set<string>>(() => new Set(records.filter((r) => isLinked(r.id)).map((r) => r.id)));
  const save = useAppMutation({
    mutationFn: async () => {
      for (const r of records) {
        const was = isLinked(r.id);
        const now = selected.has(r.id);
        if (was === now) continue;
        const current = (links.data ?? []).filter((l) => l.recordId === r.id).map((l) => ({ agreementId: l.agreementId, objectiveId: l.objectiveId }));
        const next = now ? [...current, { agreementId: agreement.id, objectiveId: objective.id }] : current.filter((c) => c.objectiveId !== objective.id);
        await repositories.work.setLinks(r.type, r.id, next);
      }
    },
    invalidate: ["work", "kpis"],
    success: "Linked work updated",
    onSuccess: () => onOpenChange(false),
  });
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Link work to objective" description={objective.title} />
        <DialogBody>
          {records.length === 0 ? <p className="text-sm text-slate">No work records in this review period yet. Add tasks, log entries or achievements in My Work.</p> : (
            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto border border-line">
              {records.map((r) => {
                const Icon = ICONS[r.type];
                return (
                  <li key={`${r.type}-${r.id}`}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm">
                      <Checkbox checked={selected.has(r.id)} onCheckedChange={(v) => setSelected((s) => { const n = new Set(s); if (v) n.add(r.id); else n.delete(r.id); return n; })} aria-label={r.title} />
                      <Icon className="size-4 text-teal" aria-hidden />
                      <span className="flex-1 text-graphite">{r.title}</span>
                      <Badge className="h-5 text-[11px]">{r.label}</Badge>
                      <span className="w-20 text-right text-xs text-slate">{formatDate(r.date)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button pending={save.isPending} onClick={() => save.mutate(undefined)}><Link2 /> Save links</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
