"use client";

import { Check, Flag, GraduationCap, ListChecks, Plus, Sparkles, Star, Target, Trophy, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { JourneyItem, JourneyProfile } from "@/types/domain";
import { milestones, PROGRESS_LABEL, recentHighlights, roadmapProgress, type JourneySources, type TimelineCategory } from "../services/journey-model";
import { ItemDialog, VisionDialog } from "./journey-dialogs";
import { IconTile, IntroCard, JourneyCard, Muted, RingProgress, ViewAll } from "./journey-ui";
import { ItemActions } from "./item-actions";

const HIGHLIGHT_ICON: Partial<Record<TimelineCategory, typeof Star>> = { achievement: Trophy, recognition: Star, qualification: GraduationCap, project: Flag, contribution: Users };

export function ProgressSummary({ items, now, onView }: { items: JourneyItem[]; now: Date; onView?: () => void }) {
  const p = roadmapProgress(items, now);
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <RingProgress percent={p.percent} label="Roadmap progress" />
      <div className="space-y-2">
        <Badge tone={p.status === "behind" ? "amber" : p.status === "empty" || p.status === "not-started" ? "neutral" : "teal"}>{p.status === "on-track" || p.status === "complete" ? <Check className="size-3" aria-hidden /> : null}{PROGRESS_LABEL[p.status]}</Badge>
        <p className="text-[15px] text-graphite">
          {p.total ? <>You&apos;ve completed <strong className="font-medium text-navy">{p.completed} of {p.total}</strong> milestones towards your next career goal.</> : "Add milestones to your roadmap to track progress."}
          {p.overdue ? <span className="block text-sm text-slate">{p.overdue} {p.overdue === 1 ? "milestone is" : "milestones are"} past the target date.</span> : null}
        </p>
        {onView ? <ViewAll onClick={onView}>View roadmap</ViewAll> : null}
      </div>
    </div>
  );
}

function FocusList({ items }: { items: JourneyItem[] }) {
  const [editing, setEditing] = useState<JourneyItem | "new" | null>(null);
  const toggle = useAppMutation({ mutationFn: (i: JourneyItem) => repositories.journey.saveItem({ ...i, status: i.status === "completed" ? "in-progress" : "completed", completedAt: null }), invalidate: ["journey"] });
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.journey.deleteItem(id), invalidate: ["journey"], success: "Removed" });
  const focus = items.filter((i) => i.type === "focus").sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed") || a.targetDate.localeCompare(b.targetDate));
  return (
    <JourneyCard title="Current focus" icon={ListChecks} action={<Button size="sm" variant="ghost" onClick={() => setEditing("new")}><Plus /> Add</Button>}>
      {focus.length ? (
        <ul className="divide-y divide-line">
          {focus.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <button type="button" role="checkbox" aria-checked={i.status === "completed"} aria-label={`Mark “${i.title}” ${i.status === "completed" ? "not done" : "done"}`} onClick={() => toggle.mutate(i)} className={cn("flex size-5 shrink-0 items-center justify-center border transition-colors", i.status === "completed" ? "border-teal bg-teal text-white" : "border-steel hover:border-teal")}>
                {i.status === "completed" ? <Check className="size-3.5" aria-hidden /> : null}
              </button>
              <span className={cn("min-w-0 flex-1 text-sm", i.status === "completed" ? "text-slate line-through" : "text-navy")}>{i.title}</span>
              <span className="shrink-0 text-xs text-slate">Due {formatDate(i.targetDate, "dd MMM")}</span>
              <ItemActions label={i.title} deleteWhat="this priority" onEdit={() => setEditing(i)} onDelete={() => remove.mutateAsync(i.id)} />
            </li>
          ))}
        </ul>
      ) : <Muted>Add the development priorities you&apos;re focusing on now, such as a course or a skill.</Muted>}
      {editing ? <ItemDialog type="focus" item={editing === "new" ? undefined : editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </JourneyCard>
  );
}

export function MilestoneDot({ status }: { status: JourneyItem["status"] }) {
  return status === "completed" ? (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-teal text-white"><Check className="size-3" aria-hidden /></span>
  ) : status === "in-progress" ? (
    <span className="size-5 shrink-0 rounded-full border-2 border-teal bg-white" />
  ) : (
    <span className="size-5 shrink-0 rounded-full border-2 border-line bg-white" />
  );
}

export const STATUS_LABEL: Record<JourneyItem["status"], string> = { planned: "Planned", "in-progress": "In progress", completed: "Completed" };

export function VisionTab({ sources, profile, goTab }: { sources: JourneySources; profile: JourneyProfile; goTab: (t: string) => void }) {
  const [editingVision, setEditingVision] = useState(false);
  const upcoming = milestones(sources.items).filter((m) => m.status !== "completed").slice(0, 3);
  const highlights = recentHighlights(sources, 3);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <IntroCard icon={Target} title="My career vision" action={<Button onClick={() => setEditingVision(true)}>{profile.vision ? "Update vision" : "Write my vision"}</Button>}>
          {profile.vision ? <p>{profile.vision}</p> : <p className="text-slate">Describe where you want your career to go. Only you can see it unless you choose to share it.</p>}
          {profile.visionUpdatedAt ? <p className="mt-2 text-xs text-slate">Updated {formatDate(profile.visionUpdatedAt)}</p> : null}
        </IntroCard>
        <JourneyCard title="Career roadmap progress" action={<ViewAll onClick={() => goTab("roadmap")}>View roadmap</ViewAll>}>
          <ProgressSummary items={sources.items} now={sources.now} />
        </JourneyCard>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <FocusList items={sources.items} />
        <JourneyCard title="Upcoming milestones" icon={Flag} action={<ViewAll onClick={() => goTab("roadmap")}>Roadmap</ViewAll>}>
          {upcoming.length ? (
            <ul className="space-y-3">
              {upcoming.map((m) => (
                <li key={m.id} className="flex items-center gap-3">
                  <MilestoneDot status={m.status} />
                  <span className="min-w-0 flex-1 text-sm text-navy">{m.title}<span className="block text-xs text-slate">{STATUS_LABEL[m.status]}</span></span>
                  <span className="shrink-0 text-xs text-slate">{formatDate(m.targetDate, "MMM yyyy")}</span>
                </li>
              ))}
            </ul>
          ) : <Muted>No upcoming milestones. Plan your next steps in Career Roadmap.</Muted>}
        </JourneyCard>
        <JourneyCard title="Recent highlights" icon={Star} action={<ViewAll onClick={() => goTab("achievements")} />}>
          {highlights.length ? (
            <ul className="space-y-3">
              {highlights.map((h) => (
                <li key={h.id} className="flex items-center gap-3">
                  <IconTile icon={HIGHLIGHT_ICON[h.category] ?? Sparkles} className="size-8 [&>svg]:size-4" />
                  <span className="min-w-0 flex-1 truncate text-sm text-navy">{h.title}</span>
                  <span className="shrink-0 text-xs text-slate">{formatDate(h.date, "dd MMM yyyy")}</span>
                </li>
              ))}
            </ul>
          ) : <Muted>Your achievements, qualifications and contributions will appear here.</Muted>}
        </JourneyCard>
      </div>
      {editingVision ? <VisionDialog profile={profile} onOpenChange={setEditingVision} /> : null}
    </div>
  );
}
