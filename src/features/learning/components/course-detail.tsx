"use client";

import { Archive, ArrowDown, ArrowUp, BookOpen, CheckCircle2, ChevronRight, CircleDot, Circle, ClipboardCheck, Clock, FileText, ListChecks, Lock, MoreHorizontal, Pencil, Plus, Send, ShieldCheck, Trash2, UserPlus, Video, ArchiveRestore } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ConfirmationDialog } from "@/components/common/confirmation-dialog";
import { StatusBadge } from "@/components/common/section";
import { EmptyState, QueryBoundary } from "@/components/common/states";
import { PageHero } from "@/components/layout/page-hero";
import { Button } from "@/components/ui/button";
import { Badge, ProgressBar, Skeleton } from "@/components/ui/display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { useAppMutation, useAssessments, useCompetence, useCourses, useCurrentUser, usePermissions, useProgress } from "@/hooks/use-data";
import { formatDate } from "@/lib/dates";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { Assessment, CompetenceRecord, Course, LearningProgress, Lesson } from "@/types/domain";
import { effectiveStatus, finalTestUnlocked, isTestUsable, learnerStatus, moduleStates, STATUS_LABEL } from "../services/competence";
import { formatDuration, summariseCourse } from "../services/selectors";
import { competenceTone, CompetenceStatusBadge } from "./competence-badge";
import { CompetenceSettingsDialog } from "./competence-settings";
import { CompetenceRoster } from "./competence-roster";
import { AssessmentEditor, AssignDialog, COLLECTION_LABELS, CourseDialog, LessonDialog, ModuleDialog } from "./course-dialogs";
import { AssessmentRunner, LessonContent } from "./lesson-player";

const TYPE_ICON = { video: Video, reading: FileText, assessment: ClipboardCheck };

export function CompetenceBanner({
  course,
  record,
  progress,
  assessments,
}: {
  course: Course;
  record: CompetenceRecord | undefined;
  progress: LearningProgress | undefined;
  assessments: Assessment[];
}) {
  const status = learnerStatus(course, progress, record, assessments, new Date());
  const tone = competenceTone(status);
  const attemptsLeft = record ? Math.max(0, record.attemptsAllowed - record.attemptsUsed) : course.competence.maxAttempts;

  return (
    <section aria-label="Competence status" className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-white px-4 py-3">
      <span className="flex items-center gap-2 text-sm font-medium text-navy"><ShieldCheck className="size-4 text-teal" aria-hidden /> Competence</span>
      <Badge tone={tone}>{STATUS_LABEL[status]}</Badge>
      {status === "competent" && record?.expiresAt ? <span className="text-sm text-slate">Valid until {formatDate(record.expiresAt)}</span> : null}
      {status === "competent" && !record?.expiresAt ? <span className="text-sm text-slate">Does not expire</span> : null}
      {course.competence.required && (status === "in-progress" || status === "not-yet-competent" || status === "expired") ? (
        <span className="text-sm text-slate">{attemptsLeft} attempt{attemptsLeft === 1 ? "" : "s"} left</span>
      ) : null}
    </section>
  );
}

export function CourseDetail({ courseId }: { courseId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const courses = useCourses();
  const progress = useProgress();
  const assessments = useAssessments();
  const competence = useCompetence();
  const { data: user } = useCurrentUser();
  const { can } = usePermissions();
  const author = can("learning.author");
  const assigner = can("learning.assign");

  const [editCourse, setEditCourse] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [competenceOpen, setCompetenceOpen] = useState(false);
  /** The final test or module quiz open in the editor. */
  const [editing, setEditing] = useState<{ id: string; kind: Assessment["kind"] } | null>(null);
  const [lessonTarget, setLessonTarget] = useState<{ courseId: string; moduleId: string; lesson?: Lesson } | null>(null);
  const [moduleTarget, setModuleTarget] = useState<{ courseId: string; moduleId?: string; title?: string } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; description: string; label: string; run: () => Promise<unknown> } | null>(null);

  const complete = useAppMutation({ mutationFn: (lessonId: string) => repositories.learning.completeLesson(courseId, lessonId), invalidate: ["learning", "compliance", "system"], success: (p) => (p.completedAt ? "Course completed. Certificate issued." : "Lesson completed") });
  const updateCourse = useAppMutation({ mutationFn: (patch: Partial<Pick<Course, "status">>) => repositories.learning.updateCourse(courseId, patch), invalidate: ["learning"], success: (c) => `Course ${c.status === "archived" ? "archived" : c.status === "published" ? "published" : "updated"}` });
  const runAction = useAppMutation({ mutationFn: (fn: () => Promise<unknown>) => fn(), invalidate: ["learning"], success: "Saved" });
  const moveLesson = useAppMutation({ mutationFn: (v: { id: string; dir: -1 | 1 }) => repositories.learning.moveLesson(courseId, v.id, v.dir), invalidate: ["learning"] });
  const addQuiz = useAppMutation({
    mutationFn: (moduleId: string) => repositories.learning.createModuleQuiz(courseId, moduleId),
    invalidate: ["learning"],
    success: "Quiz added. Add its questions.",
    onSuccess: (quiz) => setEditing({ id: quiz.id, kind: "module" }),
  });

  const selectLesson = (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("lesson", id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  return (
    <QueryBoundary
      queries={[courses, progress, assessments, competence]}
      skeleton={
        <div className="space-y-5">
          <Skeleton className="h-[200px]" />
          <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
            <Skeleton className="h-[480px]" />
            <Skeleton className="h-[480px]" />
          </div>
        </div>
      }
    >
      {() => {
        const course = courses.data!.find((c) => c.id === courseId);
        if (!course || (course.status !== "published" && !author)) {
          return (
            <div className="border border-line bg-white">
              <EmptyState title="Course not found" description="This course does not exist or is not published yet." action={<Button onClick={() => router.push("/learning/library")}>Back to Learning Library</Button>} />
            </div>
          );
        }
        const record = progress.data!.find((p) => p.courseId === course.id && p.userId === user?.id);
        const competenceRecord = competence.data!.find((item) => item.courseId === course.id && item.userId === user?.id);
        const courseAssessments = assessments.data!.filter((assessment) => assessment.courseId === course.id);
        const now = new Date();
        const summary = summariseCourse(course, record, { assessments: courseAssessments, record: competenceRecord, now });
        const done = new Set(record?.completedLessonIds ?? []);
        const states = moduleStates(course, record, courseAssessments);
        const visibleLessons = course.modules.flatMap((m) => m.lessons.filter((l) => author || l.status === "published"));
        const quizFor = (moduleId: string) => courseAssessments.find((a) => a.kind === "module" && a.moduleId === moduleId);
        const firstAvailableId = (() => {
          for (const [moduleIndex, module] of course.modules.entries()) {
            const state = states[moduleIndex];
            if (!state?.unlocked) break;
            const nextLesson = module.lessons.find((item) => item.status === "published" && !done.has(item.id));
            if (nextLesson) return nextLesson.id;
            if (state.quiz && isTestUsable(state.quiz) && !state.quizPassed) return state.quiz.id;
          }
          return course.competence.required && course.finalTestId ? course.finalTestId : visibleLessons[0]?.id;
        })();
        const selectedId = params.get("lesson") ?? firstAvailableId;
        const lesson = visibleLessons.find((l) => l.id === selectedId);
        const finalTest = course.finalTestId ? assessments.data!.find((a) => a.id === course.finalTestId) : undefined;
        const selectedAssessment = courseAssessments.find((assessment) => assessment.id === selectedId);
        const editingAssessment = editing ? assessments.data!.find((a) => a.id === editing.id) : undefined;
        const selectedModuleIndex = lesson
          ? course.modules.findIndex((module) => module.lessons.some((item) => item.id === lesson.id))
          : selectedAssessment?.kind === "module"
            ? course.modules.findIndex((module) => module.id === selectedAssessment.moduleId)
            : -1;
        const selectedState = selectedModuleIndex >= 0 ? states[selectedModuleIndex] : undefined;
        // Completed lessons stay open for a refresher even if their module is locked again.
        const lessonLocked = !!lesson && !selectedState?.unlocked && !done.has(lesson.id);
        const assessmentLocked = !!selectedAssessment && (selectedAssessment.kind === "final" ? !finalTestUnlocked(states) : !selectedState?.unlocked || !selectedState.lessonsDone);
        const index = lesson ? visibleLessons.findIndex((l) => l.id === lesson.id) : -1;
        const nextLesson = index >= 0
          ? visibleLessons.slice(index + 1).find((candidate) => {
              const moduleIndex = course.modules.findIndex((module) => module.lessons.some((item) => item.id === candidate.id));
              return !!states[moduleIndex]?.unlocked || done.has(candidate.id);
            })
          : undefined;

        return (
          <div className="space-y-5">
            <PageHero
              eyebrow={
                <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-navy">
                  <Link href="/learning/library" className="hover:text-teal-strong">
                    Learning Library
                  </Link>
                  <ChevronRight className="size-4 text-slate" aria-hidden />
                  <span>{COLLECTION_LABELS[course.collection]}</span>
                </nav>
              }
              title={course.title}
              description={course.summary}
            >
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate">
                <span className="flex items-center gap-1.5"><BookOpen className="size-4" aria-hidden /> {course.modules.length} modules</span>
                <span className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden /> {formatDuration(summary.durationMinutes)}</span>
                <Badge tone="info">{course.level}</Badge>
                {course.status !== "published" ? <StatusBadge status={course.status} /> : null}
                <span className="flex min-w-[220px] items-center gap-3">
                  <ProgressBar value={summary.percent} label="Course progress" className="w-40" />
                  <span className="text-navy tabular">{summary.percent}%</span>
                  <CompetenceStatusBadge status={summary.competenceStatus} />
                </span>
              </div>
            </PageHero>

            <CompetenceBanner course={course} record={competenceRecord} progress={record} assessments={courseAssessments} />

            {course.status === "archived" ? (
              <p className="border border-line bg-offwhite px-4 py-3 text-sm text-slate" role="status">This course is archived. Learners can no longer start it; existing progress is kept.</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              {firstAvailableId && course.status === "published" ? (
                <Button onClick={() => selectLesson(firstAvailableId)}>{summary.status === "not-started" ? "Start course" : summary.status === "completed" ? "Review course" : "Continue course"}</Button>
              ) : null}
              {assigner && course.status === "published" ? (
                <Button variant="secondary" onClick={() => setAssigning(true)}>
                  <UserPlus /> Assign
                </Button>
              ) : null}
              {author ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary">
                      <MoreHorizontal /> Manage course
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => setEditCourse(true)}><Pencil /> Edit details</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setModuleTarget({ courseId: course.id })}><Plus /> Add module</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setCompetenceOpen(true)}><ShieldCheck /> Competence settings</DropdownMenuItem>
                    {course.competence.required && finalTest ? (
                      <DropdownMenuItem onSelect={() => setEditing({ id: finalTest.id, kind: "final" })}><ClipboardCheck /> Edit final test</DropdownMenuItem>
                    ) : null}
                    <DropdownMenuSeparator />
                    {course.status === "draft" ? (
                      <DropdownMenuItem disabled={!course.modules.some((m) => m.lessons.some((l) => l.status === "published"))} onSelect={() => updateCourse.mutate({ status: "published" })}><Send /> Publish course</DropdownMenuItem>
                    ) : course.status === "archived" ? (
                      <DropdownMenuItem onSelect={() => updateCourse.mutate({ status: "published" })}><ArchiveRestore /> Restore course</DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        destructive
                        onSelect={() => setConfirm({ title: "Archive course?", description: `“${course.title}” will be removed from the library. Learner progress and certificates are kept and the course can be restored.`, label: "Archive", run: () => updateCourse.mutateAsync({ status: "archived" }) })}
                      >
                        <Archive /> Archive course
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
              <nav aria-label="Course contents" className="border border-line bg-white lg:sticky lg:top-[100px]">
                {course.modules.length === 0 ? (
                  <EmptyState title="No modules yet" description={author ? "Add a module to start building this course." : "Content is being prepared."} action={author ? <Button size="sm" onClick={() => setModuleTarget({ courseId: course.id })}><Plus /> Add module</Button> : undefined} />
                ) : (
                  <>
                    {course.modules.map((m, moduleIndex) => {
                      const lessons = m.lessons.filter((l) => author || l.status === "published");
                      const state = states[moduleIndex]!;
                      const unlocked = state.unlocked;
                      const quiz = quizFor(m.id);
                      const visibleQuiz = author || isTestUsable(quiz) ? quiz : undefined;
                      const quizAvailable = unlocked && state.lessonsDone;
                      return (
                        <section key={m.id} className="border-b border-line last:border-b-0">
                          <header className="flex items-center gap-2 bg-offwhite px-4 py-3">
                            <div className="min-w-0 flex-1">
                              <h2 className="truncate text-sm font-medium text-navy">{m.title}</h2>
                              {!unlocked ? <p className="mt-0.5 flex items-center gap-1 text-xs text-slate"><Lock className="size-3" aria-hidden /> Finish module {moduleIndex} first</p> : null}
                            </div>
                            {author ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger className="p-1 text-slate hover:text-navy" aria-label={`Actions for ${m.title}`}>
                                  <MoreHorizontal className="size-4" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem onSelect={() => setLessonTarget({ courseId: course.id, moduleId: m.id })}><Plus /> Add lesson</DropdownMenuItem>
                                  <DropdownMenuItem onSelect={() => setModuleTarget({ courseId: course.id, moduleId: m.id, title: m.title })}><Pencil /> Rename module</DropdownMenuItem>
                                  {quiz ? (
                                    <>
                                      <DropdownMenuItem onSelect={() => setEditing({ id: quiz.id, kind: "module" })}><ListChecks /> Edit quiz</DropdownMenuItem>
                                      <DropdownMenuItem
                                        destructive
                                        onSelect={() => setConfirm({ title: "Remove quiz?", description: `The quiz for “${m.title}” and its questions will be removed.`, label: "Remove", run: () => runAction.mutateAsync(() => repositories.learning.deleteAssessment(quiz.id)) })}
                                      >
                                        <Trash2 /> Remove quiz
                                      </DropdownMenuItem>
                                    </>
                                  ) : (
                                    <DropdownMenuItem onSelect={() => addQuiz.mutate(m.id)}><ListChecks /> Add quiz</DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem
                                    destructive
                                    onSelect={() => setConfirm({ title: "Remove module?", description: `“${m.title}” will be removed. Modules containing published lessons cannot be removed.`, label: "Remove", run: () => runAction.mutateAsync(() => repositories.learning.removeModule(course.id, m.id)) })}
                                  >
                                    <Trash2 /> Remove module
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </header>
                          <ul>
                            {lessons.map((l, li) => {
                              const Icon = TYPE_ICON[l.type];
                              const isDone = done.has(l.id);
                              const active = l.id === selectedId;
                              const lessonOpen = unlocked || isDone;
                              return (
                                <li key={l.id} className={cn("group flex items-center", active && "bg-mist-soft", !lessonOpen && "opacity-60")}>
                                  <button type="button" disabled={!lessonOpen} onClick={() => selectLesson(l.id)} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left text-sm disabled:cursor-not-allowed">
                                    {isDone ? <CheckCircle2 className="size-4 shrink-0 text-teal" aria-label="Completed" /> : !unlocked ? <Lock className="size-4 shrink-0 text-steel" aria-label="Locked" /> : active ? <CircleDot className="size-4 shrink-0 text-teal" aria-label="Current" /> : <Circle className="size-4 shrink-0 text-steel" aria-label="Not started" />}
                                    <span className={cn("min-w-0 flex-1 truncate", active ? "text-navy" : "text-graphite")}>{l.title}</span>
                                    {l.status === "draft" ? <Badge className="h-5 text-[11px]">Draft</Badge> : null}
                                    <Icon className="size-4 shrink-0 text-slate" aria-hidden />
                                    <span className="w-9 text-right text-xs text-slate tabular">{l.durationMinutes}m</span>
                                  </button>
                                  {author ? (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger className="mr-2 p-1 text-slate opacity-60 group-hover:opacity-100 hover:text-navy" aria-label={`Actions for ${l.title}`}>
                                        <MoreHorizontal className="size-4" />
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent>
                                        {l.type !== "assessment" ? <DropdownMenuItem onSelect={() => setLessonTarget({ courseId: course.id, moduleId: m.id, lesson: l })}><Pencil /> Edit lesson</DropdownMenuItem> : null}
                                        {l.type === "assessment" && l.status === "draft" ? <DropdownMenuItem onSelect={() => runAction.mutate(() => repositories.learning.updateLesson(course.id, l.id, { status: "published" }))}><Send /> Publish lesson</DropdownMenuItem> : null}
                                        <DropdownMenuItem disabled={li === 0} onSelect={() => moveLesson.mutate({ id: l.id, dir: -1 })}><ArrowUp /> Move up</DropdownMenuItem>
                                        <DropdownMenuItem disabled={li === lessons.length - 1} onSelect={() => moveLesson.mutate({ id: l.id, dir: 1 })}><ArrowDown /> Move down</DropdownMenuItem>
                                        {l.status === "draft" ? (
                                          <DropdownMenuItem destructive onSelect={() => setConfirm({ title: "Remove draft lesson?", description: `“${l.title}” will be removed from this course.`, label: "Remove", run: () => runAction.mutateAsync(() => repositories.learning.removeLesson(course.id, l.id)) })}>
                                            <Trash2 /> Remove draft
                                          </DropdownMenuItem>
                                        ) : null}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  ) : null}
                                </li>
                              );
                            })}
                            {lessons.length === 0 ? <li className="px-4 py-3 text-xs text-slate">No lessons yet.</li> : null}
                            {visibleQuiz ? (
                              <li className={cn("border-t border-line", selectedId === visibleQuiz.id && "bg-mist-soft", !quizAvailable && "opacity-60")}>
                                <button type="button" disabled={!quizAvailable} onClick={() => selectLesson(visibleQuiz.id)} aria-current={selectedId === visibleQuiz.id ? "step" : undefined} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm disabled:cursor-not-allowed">
                                  {state.quizPassed ? <CheckCircle2 className="size-4 shrink-0 text-teal" aria-label="Passed" /> : !quizAvailable ? <Lock className="size-4 shrink-0 text-steel" aria-label="Locked" /> : <ListChecks className="size-4 shrink-0 text-teal" aria-hidden />}
                                  <span className="min-w-0 flex-1 text-navy">Module quiz</span>
                                  {visibleQuiz.status === "draft" ? <Badge>Draft</Badge> : null}
                                </button>
                              </li>
                            ) : null}
                          </ul>
                        </section>
                      );
                    })}
                    {course.competence.required && finalTest ? (
                      <section className="border-t border-line">
                        <button
                          type="button"
                          disabled={!finalTestUnlocked(states)}
                          onClick={() => selectLesson(finalTest.id)}
                          aria-current={selectedId === finalTest.id ? "step" : undefined}
                          className={cn("flex w-full items-center gap-3 px-4 py-4 text-left disabled:cursor-not-allowed", selectedId === finalTest.id && "bg-mist-soft", !finalTestUnlocked(states) && "opacity-60")}
                        >
                          {finalTestUnlocked(states) ? <ClipboardCheck className="size-5 shrink-0 text-teal" aria-hidden /> : <Lock className="size-5 shrink-0 text-steel" aria-label="Locked" />}
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-navy">Final test</span>
                            {!finalTestUnlocked(states) ? <span className="block text-xs text-slate">Complete every module first</span> : null}
                          </span>
                        </button>
                      </section>
                    ) : null}
                  </>
                )}
              </nav>

              <article className="border border-line bg-white p-5 md:p-7" aria-label="Lesson">
                {lesson && !lessonLocked ? (
                  <>
                    <header className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                      <div>
                        <p className="text-xs tracking-wider text-slate uppercase">{course.modules.find((m) => m.lessons.some((l) => l.id === lesson.id))?.title}</p>
                        <h2 className="mt-1 text-2xl font-light text-navy">{lesson.title}</h2>
                      </div>
                      {nextLesson ? (
                        <Button variant="secondary" size="sm" onClick={() => selectLesson(nextLesson.id)}>
                          Next lesson <ChevronRight />
                        </Button>
                      ) : null}
                    </header>
                    <LessonContent lesson={lesson} course={course} completed={done.has(lesson.id)} pending={complete.isPending} onComplete={() => {
                      selectLesson(lesson.id);
                      complete.mutate(lesson.id);
                    }} />
                  </>
                ) : selectedAssessment && !assessmentLocked ? (
                  <>
                    <header className="mb-5 border-b border-line pb-4">
                      <p className="text-xs tracking-wider text-slate uppercase">{selectedAssessment.kind === "module" ? course.modules[selectedModuleIndex]?.title : course.title}</p>
                      <h2 className="mt-1 text-2xl font-light text-navy">{selectedAssessment.kind === "module" ? "Module quiz" : "Final test"}</h2>
                    </header>
                    <AssessmentRunner
                      key={selectedAssessment.id}
                      assessment={selectedAssessment}
                      mode={selectedAssessment.kind}
                      attempts={record?.attempts ?? []}
                      attemptsAllowed={selectedAssessment.kind === "module" ? 0 : course.competence.maxAttempts}
                      competence={
                        selectedAssessment.kind === "final" && competenceRecord
                          ? { status: effectiveStatus(competenceRecord, now), attemptsUsed: competenceRecord.attemptsUsed, attemptsAllowed: competenceRecord.attemptsAllowed }
                          : undefined
                      }
                    />
                  </>
                ) : lessonLocked || assessmentLocked ? (
                  <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
                    <Lock className="size-8 text-steel" aria-hidden />
                    <h2 className="text-xl font-light text-navy">Content locked</h2>
                    <p className="max-w-md text-sm text-slate">{selectedAssessment?.kind === "final" ? "Complete every module first." : selectedAssessment ? "Finish this module's lessons first." : `Finish module ${selectedModuleIndex} first.`}</p>
                  </div>
                ) : (
                  <EmptyState title="Select a lesson" description="Choose a lesson from the course contents." />
                )}
              </article>
            </div>

            {author || assigner ? <CompetenceRoster course={course} /> : null}

            <CourseDialog open={editCourse} onOpenChange={setEditCourse} course={course} />
            <AssignDialog key={assigning ? "assign-open" : "assign-closed"} course={course} open={assigning} onOpenChange={setAssigning} />
            <CompetenceSettingsDialog key={competenceOpen ? "competence-open" : "competence-closed"} course={course} open={competenceOpen} onOpenChange={setCompetenceOpen} />
            <AssessmentEditor key={`${editing?.id ?? "none"}-${editingAssessment ? "ready" : "pending"}`} kind={editing?.kind ?? "final"} assessment={editingAssessment} open={!!editingAssessment} onOpenChange={(o) => !o && setEditing(null)} />
            <LessonDialog target={lessonTarget} onOpenChange={(o) => !o && setLessonTarget(null)} />
            <ModuleDialog key={moduleTarget ? `${moduleTarget.moduleId ?? "new"}` : "none"} target={moduleTarget} onOpenChange={(o) => !o && setModuleTarget(null)} />
            <ConfirmationDialog
              open={!!confirm}
              onOpenChange={(o) => !o && setConfirm(null)}
              destructive
              title={confirm?.title ?? ""}
              description={confirm?.description}
              confirmLabel={confirm?.label}
              onConfirm={async () => confirm?.run()}
            />
          </div>
        );
      }}
    </QueryBoundary>
  );
}
