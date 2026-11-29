"use client";

import { CalendarDays, CheckCircle2, Circle, Layers, MoreHorizontal, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressRing } from "@/components/charts/charts";
import { SectionCard, StatusBadge } from "@/components/common/section";
import { EmptyState, ListSkeleton, NoResults, QueryBoundary } from "@/components/common/states";
import { Badge, ProgressBar } from "@/components/ui/display";
import { Select } from "@/components/ui/form-controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useAssignments, useCompetence, useCourses, useCurrentUser, useProgress, useTrainingSessions } from "@/hooks/use-data";
import { dueStatus, formatDate, formatTimeRange } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { effectiveStatus, STATUS_LABEL } from "../services/competence";
import { myLearning, sortForContinue, type LearningStatus } from "../services/selectors";
import { CourseCover } from "./course-cover";
import { LearningShell } from "./learning-shell";

export function MyLearningPage() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const courses = useCourses();
  const assignments = useAssignments();
  const progress = useProgress();
  const competence = useCompetence();
  const sessions = useTrainingSessions();
  const [status, setStatus] = useState<"" | LearningStatus>("");
  const unassign = useAppMutation({ mutationFn: (id: string) => repositories.learning.removeAssignment(id), invalidate: ["learning"], success: "Removed from My Learning" });

  return (
    <LearningShell title="Learning" description="Build knowledge, develop skills and stay compliant with role-based learning." showShortcuts>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section aria-label="My Learning" className="border border-line bg-white">
          <QueryBoundary queries={[courses, assignments, progress, competence]} skeleton={<ListSkeleton rows={4} className="p-5" />}>
            {() => {
              const all = sortForContinue(myLearning(user!.id, courses.data!, assignments.data!, progress.data!));
              const items = status ? all.filter((i) => i.summary.status === status) : all;
              return (
                <>
                  <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
                    <h2 className="flex items-baseline gap-3 text-[22px] font-normal text-navy">
                      My Learning <span className="text-sm text-slate">{all.length} courses</span>
                    </h2>
                    <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as LearningStatus | "")} className="w-40">
                      <option value="">All Status</option>
                      <option value="in-progress">In Progress</option>
                      <option value="not-started">Not Started</option>
                      <option value="completed">Completed</option>
                    </Select>
                  </header>
                  {all.length === 0 ? (
                    <EmptyState icon={Layers} title="No learning assigned yet" description="Browse the Learning Library to start a course." action={<Link className="text-sm font-medium text-teal-strong" href="/learning/library">Open Learning Library</Link>} />
                  ) : items.length === 0 ? (
                    <NoResults onReset={() => setStatus("")} />
                  ) : (
                    <ul className="divide-y divide-line">
                      {items.map(({ course, summary, assignment }) => {
                        const due = assignment?.dueDate && summary.status !== "completed" ? dueStatus(assignment.dueDate) : null;
                        const competenceRecord = competence.data!.find((record) => record.courseId === course.id && record.userId === user!.id);
                        const competenceStatus = effectiveStatus(competenceRecord, new Date());
                        const competenceLabel = competenceStatus === "competent" && competenceRecord?.expiresAt
                          ? `Competent until ${formatDate(competenceRecord.expiresAt)}`
                          : STATUS_LABEL[competenceStatus];
                        const competenceTone = competenceStatus === "competent" || competenceStatus === "completed" ? "success" : competenceStatus === "expired" || competenceStatus === "not-yet-competent" ? "danger" : competenceStatus === "in-progress" ? "info" : "neutral";
                        return (
                          <li key={course.id} className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center">
                            <Link href={`/learning/library/${course.id}`} className="group flex min-w-0 flex-1 items-center gap-4">
                              <CourseCover seed={course.coverSeed} className="h-[62px] w-[108px] shrink-0" />
                              <span className="min-w-0">
                                <span className="block truncate text-[16px] text-navy group-hover:text-teal-strong">{course.title}</span>
                                <span className="block truncate text-[13px] text-slate">{course.summary}</span>
                                {due ? <span className={due.tone === "overdue" ? "text-xs text-danger-fg" : "text-xs text-amber-fg"}>{assignment?.required ? "Required · " : ""}{due.label}</span> : null}
                                {course.competence.required ? <Badge tone={competenceTone} className="mt-1">{competenceLabel}</Badge> : null}
                              </span>
                            </Link>
                            <div className="flex items-center gap-4 md:w-[340px]">
                              <ProgressBar value={summary.percent} label={`${course.title} progress`} className="flex-1" />
                              <span className="w-10 text-right text-sm text-navy tabular">{summary.percent}%</span>
                              <StatusBadge status={summary.status} className="w-[92px] justify-center" />
                              <DropdownMenu>
                                <DropdownMenuTrigger className="p-1.5 text-navy hover:bg-line-soft" aria-label={`Actions for ${course.title}`}>
                                  <MoreHorizontal className="size-5" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem onSelect={() => router.push(`/learning/library/${course.id}`)}>
                                    <PlayCircle /> {summary.status === "not-started" ? "Start course" : summary.status === "completed" ? "Review course" : "Continue"}
                                  </DropdownMenuItem>
                                  {assignment && !assignment.required && summary.status === "not-started" ? (
                                    <DropdownMenuItem onSelect={() => unassign.mutate(assignment.id)}>Remove from My Learning</DropdownMenuItem>
                                  ) : null}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              );
            }}
          </QueryBoundary>
        </section>

        <div className="flex flex-col gap-5">
          <SectionCard title="My Progress" description="Overall learning completion">
            <QueryBoundary queries={[courses, assignments, progress]}>
              {() => {
                const items = myLearning(user!.id, courses.data!, assignments.data!, progress.data!);
                const count = (s: LearningStatus) => items.filter((i) => i.summary.status === s).length;
                const overall = items.length ? items.reduce((s, i) => s + i.summary.percent, 0) / items.length : 0;
                return (
                  <div className="flex items-center gap-5">
                    <ul className="flex-1 divide-y divide-line text-sm">
                      <li className="flex items-center gap-3 py-2.5"><Layers className="size-4 text-teal" aria-hidden /><span className="w-6 font-medium text-navy tabular">{items.length}</span>Assigned Courses</li>
                      <li className="flex items-center gap-3 py-2.5"><CheckCircle2 className="size-4 text-teal" aria-hidden /><span className="w-6 font-medium text-navy tabular">{count("completed")}</span>Completed</li>
                      <li className="flex items-center gap-3 py-2.5"><PlayCircle className="size-4 text-teal" aria-hidden /><span className="w-6 font-medium text-navy tabular">{count("in-progress")}</span>In Progress</li>
                      <li className="flex items-center gap-3 py-2.5"><Circle className="size-4 text-slate" aria-hidden /><span className="w-6 font-medium text-navy tabular">{count("not-started")}</span>Not Started</li>
                    </ul>
                    <ProgressRing value={overall} size={132} sublabel="Complete" />
                  </div>
                );
              }}
            </QueryBoundary>
          </SectionCard>

          <SectionCard title="Upcoming Training" href="/learning/calendar" linkLabel="View Calendar">
            <QueryBoundary queries={[sessions]}>
              {() => {
                const mine = sessions.data!
                  .filter((s) => s.registeredUserIds.includes(user!.id) && new Date(s.startsAt) > new Date())
                  .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                  .slice(0, 3);
                return mine.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate">You are not registered for upcoming sessions.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {mine.map((s) => (
                      <li key={s.id} className="flex gap-4 py-3">
                        <span className="flex size-11 shrink-0 items-center justify-center bg-mist">
                          <CalendarDays className="size-5 text-teal-strong" strokeWidth={1.5} aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] text-navy">{s.title}</span>
                          <span className="block text-[13px] text-slate">
                            {formatDate(s.startsAt, "EEE, dd MMM yyyy")} | {formatTimeRange(s.startsAt, s.endsAt)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                );
              }}
            </QueryBoundary>
          </SectionCard>
        </div>
      </div>
    </LearningShell>
  );
}
