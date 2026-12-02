"use client";

import { Briefcase, CalendarDays, Flag, FolderOpen, GraduationCap, Layers, Plus, Star, TrendingUp, Trophy, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { JourneyItem } from "@/types/domain";
import { journeyOverview, roleProgression, timeline, TIMELINE_LABEL, type JourneySources, type TimelineCategory } from "../services/journey-model";
import { ItemDialog } from "./journey-dialogs";
import { IconTile, IntroCard, JourneyCard, Muted, OriginBadge, StatTiles } from "./journey-ui";
import { ItemActions } from "./item-actions";

const ICON: Record<TimelineCategory, typeof Star> = { career: TrendingUp, qualification: GraduationCap, achievement: Trophy, recognition: Star, project: Layers, contribution: Users, milestone: Flag };

export function TimelineTab({ sources, employmentStart, orgName }: { sources: JourneySources; employmentStart?: string; orgName: string }) {
  const [editing, setEditing] = useState<JourneyItem | "new" | null>(null);
  const [filter, setFilter] = useState<TimelineCategory | "all">("all");
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.journey.deleteItem(id), invalidate: ["journey"], success: "Milestone removed" });
  const events = timeline(sources);
  const shown = filter === "all" ? events : events.filter((e) => e.category === filter);
  const overview = journeyOverview(sources, employmentStart);
  const roles = roleProgression(sources.employment, sources.userId).filter((r) => r.kind !== "previous");
  const categories = (Object.keys(TIMELINE_LABEL) as TimelineCategory[]).filter((c) => events.some((e) => e.category === c));
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
      <div className="space-y-5">
        <IntroCard icon={CalendarDays} title="My timeline" action={<Button variant="secondary" onClick={() => setEditing("new")}><Plus /> Add milestone</Button>}>
          <p>Your journey at {orgName}: roles, milestones, growth and contributions, gathered from across LOGIC ONE.</p>
        </IntroCard>
        <JourneyCard title="Journey overview" icon={Layers}>
          <StatTiles items={[{ icon: CalendarDays, value: overview.years, label: `Years at ${orgName}` }, { icon: Briefcase, value: overview.roles, label: overview.roles === 1 ? "Role" : "Roles" }, { icon: TrendingUp, value: overview.milestones, label: "Key milestones" }, { icon: Star, value: overview.contributions, label: "Contributions" }]} />
        </JourneyCard>
        <JourneyCard title="Role progression" icon={FolderOpen}>
          {roles.length ? (
            <ol>
              {roles.map((r, i) => (
                <li key={r.id} className="relative flex gap-3 pb-3 last:pb-0">
                  {i < roles.length - 1 ? <span aria-hidden className="absolute top-5 bottom-0 left-[9px] w-px bg-line" /> : null}
                  <span className={cn("relative mt-1 size-5 shrink-0 rounded-full", !r.endDate ? "bg-teal" : "border-2 border-line bg-white")} />
                  <div className={cn("min-w-0 flex-1 p-2", !r.endDate && "bg-mist-soft")}>
                    <p className="flex items-center gap-2 text-sm font-medium text-navy">{r.title}{!r.endDate ? <Badge tone="teal">Current</Badge> : null}</p>
                    <p className="text-xs text-slate">{r.department} · {formatDate(r.startDate, "MMM yyyy")} – {r.endDate ? formatDate(r.endDate, "MMM yyyy") : "Present"}{r.kind === "promotion" ? " · Promotion" : r.kind === "transfer" ? " · Transfer" : ""}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : <Muted>Your role history appears here once HR records it.</Muted>}
          <p className="mt-3 text-xs text-slate">Roles and promotions come from HR records.</p>
        </JourneyCard>
      </div>
      <JourneyCard
        title="My journey timeline"
        icon={CalendarDays}
        action={
          <Select aria-label="Filter the timeline" className="w-44" value={filter} onChange={(e) => setFilter(e.target.value as TimelineCategory | "all")}>
            <option value="all">All milestones</option>
            {categories.map((c) => <option key={c} value={c}>{TIMELINE_LABEL[c]}</option>)}
          </Select>
        }
      >
        {shown.length ? (
          <ol aria-label="Journey timeline">
            {shown.map((e, i) => (
              <li key={e.id} className="grid grid-cols-[3.5rem_1.25rem_minmax(0,1fr)] gap-3">
                <span className="pt-3 text-right text-xs leading-tight text-slate">{formatDate(e.date, "MMM")}<span className="block text-sm text-navy">{formatDate(e.date, "yyyy")}</span></span>
                <span className="relative flex justify-center">
                  {i < shown.length - 1 ? <span aria-hidden className="absolute top-5 bottom-0 w-px bg-line" /> : null}
                  <span className={cn("relative mt-4 size-3.5 rounded-full", i === 0 ? "bg-teal" : "border-2 border-steel bg-white")} />
                </span>
                <div className="mb-3 flex items-start gap-3 border border-line p-3">
                  <IconTile icon={ICON[e.category]} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-navy">{e.title}</p>
                    {e.description ? <p className="line-clamp-2 text-xs text-slate">{e.description}</p> : null}
                    <p className="mt-1 flex flex-wrap gap-1.5"><Badge tone="teal">{TIMELINE_LABEL[e.category]}</Badge><OriginBadge origin={e.origin} /></p>
                  </div>
                  {e.item?.type === "personal" ? <ItemActions label={e.title} deleteWhat="this milestone" onEdit={() => setEditing(e.item!)} onDelete={() => remove.mutateAsync(e.item!.id)} /> : null}
                </div>
              </li>
            ))}
          </ol>
        ) : <Muted>{filter === "all" ? "Your journey starts here. Add a milestone, or complete a course to see it appear." : "Nothing in this category yet."}</Muted>}
      </JourneyCard>
      {editing ? <ItemDialog type="personal" item={editing === "new" ? undefined : editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </div>
  );
}
