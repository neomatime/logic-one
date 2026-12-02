"use client";

import { Award, Flag, GraduationCap, Lock, Plus, Search, Shapes, Star, Target, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { NoResults } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Input, Select } from "@/components/ui/form-controls";
import { useLockedIds } from "@/features/my-work/hooks/use-work";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import type { AchievementCategory, JourneyItem, WorkAchievement } from "@/types/domain";
import { achievementGlance, achievementViews, CATEGORY_LABEL, CATEGORY_ORDER, categoryBreakdown, qualifications, type AchievementView, type JourneySources } from "../services/journey-model";
import { AchievementDialog } from "./journey-dialogs";
import { Donut, IconTile, IntroCard, JourneyCard, Muted, OriginBadge, StatTiles, ViewAll } from "./journey-ui";
import { ItemActions } from "./item-actions";
import { QualificationCard } from "./portfolio-tab";

const KIND_ICON = { achievement: Star, award: Trophy, kpi: Target, qualification: GraduationCap } as const;

function AchievementRow({ a, locked, onEdit, onDelete }: { a: AchievementView; locked: boolean; onEdit: (r: WorkAchievement) => void; onDelete: (id: string) => Promise<unknown> }) {
  const Icon = KIND_ICON[a.kind];
  const editable = a.origin === "self" && a.record && !locked;
  const title = a.href ? <Link href={a.href} className="hover:text-teal-strong hover:underline">{a.title}</Link> : a.title;
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <IconTile icon={Icon} className="size-9" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-navy">{title}</p>
        <p className="line-clamp-2 text-xs text-slate">{a.description}</p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5">
          <Badge>{CATEGORY_LABEL[a.category]}</Badge>
          <OriginBadge origin={a.origin} source={a.source} />
          {locked ? <Badge title="Supports a completed review, so it can no longer be changed"><Lock className="size-3" aria-hidden /> Locked</Badge> : null}
        </p>
      </div>
      <span className="shrink-0 text-xs text-slate">{formatDate(a.date, "dd MMM yyyy")}</span>
      {editable ? <ItemActions label={a.title} deleteWhat="this achievement" onEdit={() => onEdit(a.record!)} onDelete={() => onDelete(a.record!.id)} /> : <span className="w-8 shrink-0" />}
    </li>
  );
}

function RecentAchievements({ list, onAdd }: { list: AchievementView[]; onAdd: () => void }) {
  const locked = useLockedIds();
  const [editing, setEditing] = useState<WorkAchievement | null>(null);
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<AchievementCategory | "all">("all");
  const [origin, setOrigin] = useState<"all" | "self" | "verified">("all");
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.work.deleteAchievement(id), invalidate: ["work"], success: "Achievement deleted" });
  const q = query.trim().toLowerCase();
  const filtered = list.filter((a) => (category === "all" || a.category === category) && (origin === "all" || a.origin === origin) && (!q || `${a.title} ${a.description}`.toLowerCase().includes(q)));
  const shown = all ? filtered : filtered.slice(0, 4);
  const filtering = q || category !== "all" || origin !== "all";
  return (
    <JourneyCard title="Recent achievements" icon={Star} action={filtered.length > 4 ? <ViewAll onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `View all (${filtered.length})`}</ViewAll> : <Button size="sm" variant="ghost" onClick={onAdd}><Plus /> Add</Button>}>
      <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="relative">
          <span className="sr-only">Search achievements</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" aria-hidden />
          <Input className="pl-9" placeholder="Search achievements" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value as AchievementCategory | "all")}>
          <option value="all">All categories</option>
          {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
        </Select>
        <Select aria-label="Filter by source" value={origin} onChange={(e) => setOrigin(e.target.value as "all" | "self" | "verified")}>
          <option value="all">All sources</option>
          <option value="verified">Verified</option>
          <option value="self">Self-recorded</option>
        </Select>
      </div>
      {shown.length ? (
        <ul className="divide-y divide-line">{shown.map((a) => <AchievementRow key={a.id} a={a} locked={!!a.record && locked.has(a.record.id)} onEdit={setEditing} onDelete={(id) => remove.mutateAsync(id)} />)}</ul>
      ) : filtering ? <NoResults onReset={() => { setQuery(""); setCategory("all"); setOrigin("all"); }} /> : <Muted>Record your first achievement. Verified awards, KPI results and qualifications appear here automatically.</Muted>}
      {editing ? <AchievementDialog achievement={editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </JourneyCard>
  );
}

export function AchievementsTab({ sources }: { sources: JourneySources & { items: JourneyItem[] } }) {
  const [adding, setAdding] = useState(false);
  const list = achievementViews(sources);
  const glance = achievementGlance(list, sources.items);
  const breakdown = categoryBreakdown(list);
  const recognition = list.filter((a) => a.kind === "award" || a.kind === "kpi");
  const quals = qualifications(sources);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <IntroCard icon={Trophy} title="My achievements" action={<Button variant="secondary" onClick={() => setAdding(true)}><Plus /> Add achievement</Button>}>
          <p>A record of your accomplishments, recognition, awards and milestones. <span className="text-slate">Verified items come from KPIs, Awards and Learning; the rest you record yourself.</span></p>
        </IntroCard>
        <JourneyCard title="Achievements at a glance">
          <StatTiles items={[{ icon: Star, value: glance.recognitions, label: "Recognitions" }, { icon: Award, value: glance.awards, label: "Awards" }, { icon: GraduationCap, value: glance.qualifications, label: "Qualifications" }, { icon: Flag, value: glance.milestones, label: "Milestones" }]} />
        </JourneyCard>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <RecentAchievements list={list} onAdd={() => setAdding(true)} />
        <JourneyCard title="Achievement categories" icon={Shapes}>
          <Donut segments={breakdown} total={list.length} />
          <p className="mt-4 text-xs text-slate">Calculated from every achievement, award, KPI result and qualification above.</p>
        </JourneyCard>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <JourneyCard title="Awards & recognition" icon={Users} action={<ViewAll href="/explore/awards" />}>
          {recognition.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {recognition.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <Link href={r.href ?? "#"} className="flex h-full flex-col gap-2 border border-line p-3 transition-colors hover:border-teal hover:bg-mist-soft">
                    <span className="flex items-center gap-2"><IconTile icon={KIND_ICON[r.kind]} className="size-8 [&>svg]:size-4" /><span className="text-xs text-slate">{r.source}</span></span>
                    <span className="text-sm font-medium text-navy">{r.title}</span>
                    <span className="mt-auto text-xs text-slate">{formatDate(r.date, "MMM yyyy")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Muted>Awards you win and KPI objectives rated above target appear here.</Muted>}
        </JourneyCard>
        <JourneyCard title="Qualifications & certifications" icon={GraduationCap} action={<ViewAll href="/learning/certifications" />}>
          {quals.length ? <ul className="space-y-2">{quals.slice(0, 4).map((q) => <li key={q.id}><QualificationCard q={q} /></li>)}</ul> : <Muted>Completed courses and certificates from Learning appear here.</Muted>}
        </JourneyCard>
      </div>
      {adding ? <AchievementDialog onOpenChange={setAdding} /> : null}
    </div>
  );
}
