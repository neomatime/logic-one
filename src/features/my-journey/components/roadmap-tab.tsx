"use client";

import { BookOpen, Briefcase, Building2, CircleCheck, CircleDashed, CircleDot, Compass, Flag, GraduationCap, Layers, Pencil, PlayCircle, Plus, Route, Target, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { useAppMutation } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import { learnerStatus } from "@/features/learning/services/competence";
import type { Assessment, DevelopmentArea, JourneyItem, JourneyProfile, LearningAssignment, LearningProgress, User } from "@/types/domain";
import type { Vacancy } from "@/types/explore";
import { milestones, SKILL_BASIS_LABEL, SKILL_LEVELS, type JourneySources } from "../services/journey-model";
import { AreaDialog, ItemDialog, RoadmapDialog } from "./journey-dialogs";
import { IconTile, IntroCard, JourneyCard, Muted } from "./journey-ui";
import { ItemActions } from "./item-actions";
import { MilestoneDot, ProgressSummary, STATUS_LABEL } from "./vision-tab";

/** Current and target level on the five-step scale; the bar shows the gap, not a percentage score. */
export function LevelBar({ area }: { area: DevelopmentArea }) {
  return (
    <div className="flex gap-1" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn("h-2 flex-1", n <= area.currentLevel ? "bg-teal" : n <= area.targetLevel ? "bg-mist border border-dashed border-teal/50" : "bg-line")} />
      ))}
    </div>
  );
}

export function AreaRow({ area, onEdit, onDelete }: { area: DevelopmentArea; onEdit?: () => void; onDelete?: () => Promise<unknown> }) {
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <div className="mb-1.5 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-navy">{area.skill}</p>
          <p className="text-xs text-slate">
            {SKILL_LEVELS[area.currentLevel].label} → {SKILL_LEVELS[area.targetLevel].label} · {SKILL_BASIS_LABEL[area.basis]}
          </p>
        </div>
        <ItemActions label={area.skill} deleteWhat="this development area" onEdit={onEdit} onDelete={onDelete} />
      </div>
      <LevelBar area={area} />
      <span className="sr-only">Current level {area.currentLevel} of 5, target {area.targetLevel} of 5.</span>
    </li>
  );
}

function DevelopmentAreas({ areas }: { areas: DevelopmentArea[] }) {
  const [editing, setEditing] = useState<DevelopmentArea | "new" | null>(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.journey.deleteArea(id), invalidate: ["journey"], success: "Development area removed" });
  return (
    <JourneyCard title="Key development areas" icon={Layers} action={<Button size="sm" variant="ghost" onClick={() => setEditing("new")}><Plus /> Add</Button>}>
      {areas.length ? (
        <ul className="divide-y divide-line">{areas.map((a) => <AreaRow key={a.id} area={a} onEdit={() => setEditing(a)} onDelete={() => remove.mutateAsync(a.id)} />)}</ul>
      ) : <Muted>Add the skills you want to grow, with your current and target level.</Muted>}
      <p className="mt-3 flex items-center gap-3 text-[11px] text-slate"><span className="flex items-center gap-1"><span className="h-2 w-4 bg-teal" />Current</span><span className="flex items-center gap-1"><span className="h-2 w-4 border border-dashed border-teal/50 bg-mist" />Target</span></p>
      {editing ? <AreaDialog area={editing === "new" ? undefined : editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </JourneyCard>
  );
}

function Milestones({ items }: { items: JourneyItem[] }) {
  const [editing, setEditing] = useState<JourneyItem | "new" | null>(null);
  const remove = useAppMutation({ mutationFn: (id: string) => repositories.journey.deleteItem(id), invalidate: ["journey"], success: "Milestone removed" });
  const list = milestones(items);
  return (
    <JourneyCard title="Roadmap milestones" icon={Flag} action={<Button size="sm" variant="ghost" onClick={() => setEditing("new")}><Plus /> Add</Button>}>
      {list.length ? (
        <ol className="relative">
          {list.map((m, i) => (
            <li key={m.id} className={cn("relative flex gap-3 pb-4 last:pb-0", m.status === "in-progress" && "-mx-2 bg-mist-soft px-2 pt-2")}>
              {i < list.length - 1 ? <span aria-hidden className="absolute top-6 bottom-0 left-[9px] w-px bg-line" /> : null}
              <span className="relative pt-0.5"><MilestoneDot status={m.status} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-navy">{m.title}</p>
                <p className={cn("text-xs", m.status === "in-progress" ? "text-teal-strong" : "text-slate")}>{STATUS_LABEL[m.status]} · {formatDate(m.completedAt ?? m.targetDate, "MMM yyyy")}</p>
              </div>
              <ItemActions label={m.title} deleteWhat="this milestone" onEdit={() => setEditing(m)} onDelete={() => remove.mutateAsync(m.id)} />
            </li>
          ))}
        </ol>
      ) : <Muted>Break your goal into milestones with target dates.</Muted>}
      {editing ? <ItemDialog type="milestone" item={editing === "new" ? undefined : editing} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </JourneyCard>
  );
}

const LEARNING_BADGE = {
  completed: { tone: "teal", icon: CircleCheck, label: "Completed" },
  "in-progress": { tone: "info", icon: CircleDot, label: "In progress" },
  "not-started": { tone: "neutral", icon: CircleDashed, label: "Not started" },
} as const;

function RequiredLearning({ sources, assignments, progress, assessments }: { sources: JourneySources; assignments: LearningAssignment[]; progress: LearningProgress[]; assessments: Assessment[] }) {
  const rows = assignments
    .map((a) => {
      const course = sources.courses.find((c) => c.id === a.courseId);
      if (!course) return null;
      const record = sources.competence.find((r) => r.userId === sources.userId && r.courseId === course.id);
      const status = learnerStatus(course, progress.find((p) => p.courseId === course.id), record, assessments, sources.now);
      const simple = status === "competent" || status === "completed" ? "completed" : status === "not-started" ? "not-started" : "in-progress";
      return { id: a.id, title: course.title, kind: a.required ? "Required course" : "Recommended course", href: `/learning/library/${course.id}`, status: simple as keyof typeof LEARNING_BADGE };
    })
    .filter((r): r is NonNullable<typeof r> => !!r);
  const programmes = sources.externalTraining
    .filter((t) => t.userId === sources.userId && (t.status === "in-progress" || t.status === "planned"))
    .map((t) => ({ id: t.id, title: t.programme, kind: `${t.type} · ${t.provider}`, href: "/performance/individual-development", status: (t.status === "planned" ? "not-started" : "in-progress") as keyof typeof LEARNING_BADGE }));
  const list = [...programmes, ...rows.sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"))].slice(0, 5);
  return (
    <JourneyCard title="Required skills & learning" icon={GraduationCap} action={<Link href="/learning" className="text-sm font-medium text-teal-strong hover:text-navy">Open Learning</Link>}>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((r) => {
            const b = LEARNING_BADGE[r.status];
            return (
              <li key={r.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <IconTile icon={r.kind.includes("course") ? PlayCircle : BookOpen} className="size-8 [&>svg]:size-4" />
                <Link href={r.href} className="min-w-0 flex-1 text-sm text-navy hover:text-teal-strong">{r.title}<span className="block text-xs text-slate">{r.kind}</span></Link>
                <Badge tone={b.tone}><b.icon className="size-3" aria-hidden />{b.label}</Badge>
              </li>
            );
          })}
        </ul>
      ) : <Muted>No courses assigned yet. Browse the Learning library for courses that match your roadmap.</Muted>}
    </JourneyCard>
  );
}

function SupportResources({ profile, user, users, vacancies }: { profile: JourneyProfile; user: User; users: User[]; vacancies: Vacancy[] }) {
  const name = (id?: string | null) => {
    const u = users.find((x) => x.id === id);
    return u ? { name: `${u.firstName} ${u.lastName}`, title: u.jobTitle } : null;
  };
  const mentor = name(profile.mentorUserId);
  const manager = name(user.managerId);
  return (
    <JourneyCard title="Support & resources" icon={Users}>
      <ul className="space-y-3 text-sm">
        <li className="flex items-start gap-3"><UserRound className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /><span><span className="block text-xs text-slate">Mentor</span><span className="text-navy">{mentor ? `${mentor.name} · ${mentor.title}` : "None chosen yet"}</span></span></li>
        <li className="flex items-start gap-3"><Briefcase className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /><span><span className="block text-xs text-slate">Manager</span><span className="text-navy">{manager ? `${manager.name} · ${manager.title}` : "No manager on record"}</span></span></li>
        <li className="flex items-start gap-3"><Compass className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /><span><span className="block text-xs text-slate">Development plan &amp; study support</span><Link href="/performance/individual-development" className="text-navy hover:text-teal-strong hover:underline">Individual development</Link></span></li>
        <li className="flex items-start gap-3"><Building2 className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden /><span><span className="block text-xs text-slate">Internal opportunities</span><Link href="/explore/careers" className="text-navy hover:text-teal-strong hover:underline">{vacancies.length ? `${vacancies.length} open ${vacancies.length === 1 ? "role" : "roles"} in Careers` : "Careers"}</Link></span></li>
      </ul>
    </JourneyCard>
  );
}

export function RoadmapTab({ sources, profile, user, users, assignments, progress, assessments, vacancies }: { sources: JourneySources; profile: JourneyProfile; user: User; users: User[]; assignments: LearningAssignment[]; progress: LearningProgress[]; assessments: Assessment[]; vacancies: Vacancy[] }) {
  const [editing, setEditing] = useState<"roadmap" | "role" | null>(null);
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <IntroCard icon={Route} title="My career roadmap" action={<Button variant="secondary" onClick={() => setEditing("roadmap")}>Update roadmap</Button>}>
          {profile.roadmapSummary ? <p>{profile.roadmapSummary}</p> : <p className="text-slate">A clear plan for your professional growth: the skills you need and the milestones on the way to your next role.</p>}
        </IntroCard>
        <JourneyCard title="Roadmap progress"><ProgressSummary items={sources.items} now={sources.now} /></JourneyCard>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <JourneyCard title="My next role" icon={Target} action={<Button size="sm" variant="ghost" onClick={() => setEditing("role")}><Pencil /> Edit</Button>}>
            {profile.nextRole ? (
              <dl className="space-y-1.5 text-sm">
                <div className="flex items-center gap-2"><dt className="sr-only">Role</dt><Briefcase className="size-4 text-teal-strong" aria-hidden /><dd className="text-navy">{profile.nextRole.title}</dd></div>
                {profile.nextRole.department ? <div className="flex items-center gap-2"><dt className="sr-only">Department</dt><Building2 className="size-4 text-teal-strong" aria-hidden /><dd className="text-graphite">{profile.nextRole.department}</dd></div> : null}
                {profile.nextRole.targetDate ? <div className="flex items-center gap-2"><dt className="sr-only">Target date</dt><Flag className="size-4 text-teal-strong" aria-hidden /><dd className="text-graphite">Target: {formatDate(profile.nextRole.targetDate, "MMM yyyy")}</dd></div> : null}
              </dl>
            ) : <Muted>Name the role you&apos;re working towards.</Muted>}
            {profile.nextRole ? <p className="pt-2 text-xs text-slate">An aspiration, not a promise of promotion.</p> : null}
          </JourneyCard>
          <DevelopmentAreas areas={sources.areas} />
        </div>
        <Milestones items={sources.items} />
        <div className="space-y-5">
          <RequiredLearning sources={sources} assignments={assignments} progress={progress} assessments={assessments} />
          <SupportResources profile={profile} user={user} users={users} vacancies={vacancies} />
        </div>
      </div>
      {editing ? <RoadmapDialog profile={profile} users={users} focus={editing === "role" ? "role" : undefined} onOpenChange={(o) => !o && setEditing(null)} /> : null}
    </div>
  );
}
