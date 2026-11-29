"use client";

import { Archive, ArrowDown, ArrowUp, BookOpen, CheckCircle2, ChevronRight, CircleDot, Circle, ClipboardCheck, Clock, FileText, ListChecks, MoreHorizontal, Pencil, Plus, Send, ShieldCheck, Trash2, UserPlus, Video, ArchiveRestore } from "lucide-react";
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
import { useAppMutation, useAssessments, useCourses, useCurrentUser, usePermissions, useProgress } from "@/hooks/use-data";
import { repositories } from "@/lib/repositories";
import { cn } from "@/lib/utils";
import type { Assessment, Course, Lesson } from "@/types/domain";
import { formatDuration, summariseCourse } from "../services/selectors";
import { CompetenceSettingsDialog } from "./competence-settings";
import { AssessmentEditor, AssignDialog, COLLECTION_LABELS, CourseDialog, LessonDialog, ModuleDialog } from "./course-dialogs";
import { AssessmentRunner, LessonContent } from "./lesson-player";

const TYPE_ICON = { video: Video, reading: FileText, assessment: ClipboardCheck };

export function CourseDetail({ courseId }: { courseId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const courses = useCourses();
  const progress = useProgress();
  const assessments = useAssessments();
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

  const complete = useAppMutation({ mutationFn: (lessonId: string) => repositories.learning.completeLesson(courseId, lessonId), invalidate: ["learning", "compliance"], success: (p) => (p.completedAt ? "Course completed. Certificate issued." : "Lesson completed") });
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
      queries={[courses, progress, assessments]}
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
        const summary = summariseCourse(course, record);
        const done = new Set(record?.completedLessonIds ?? []);
        const visibleLessons = course.modules.flatMap((m) => m.lessons.filter((l) => author || l.status === "published"));
        const selectedId = params.get("lesson") ?? summary.nextLesson?.id ?? visibleLessons[0]?.id;
        const lesson = visibleLessons.find((l) => l.id === selectedId);
        const finalTest = course.finalTestId ? assessments.data!.find((a) => a.id === course.finalTestId) : undefined;
        const quizFor = (moduleId: string) => assessments.data!.find((a) => a.kind === "module" && a.courseId === course.id && a.moduleId === moduleId);
        const editingAssessment = editing ? assessments.data!.find((a) => a.id === editing.id) : undefined;
        const index = lesson ? visibleLessons.findIndex((l) => l.id === lesson.id) : -1;
        const nextLesson = index >= 0 ? visibleLessons[index + 1] : undefined;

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
                  <StatusBadge status={summary.status} />
                </span>
              </div>
            </PageHero>

            {course.status === "archived" ? (
              <p className="border border-line bg-offwhite px-4 py-3 text-sm text-slate" role="status">This course is archived. Learners can no longer start it; existing progress is kept.</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              {summary.nextLesson && course.status === "published" ? (
                <Button onClick={() => selectLesson(summary.nextLesson!.id)}>{summary.status === "not-started" ? "Start course" : "Continue course"}</Button>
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
                  course.modules.map((m) => {
                    const lessons = m.lessons.filter((l) => author || l.status === "published");
                    const quiz = author ? quizFor(m.id) : undefined;
                    return (
                      <section key={m.id} className="border-b border-line last:border-b-0">
                        <header className="flex items-center gap-2 bg-offwhite px-4 py-3">
                          <h2 className="flex-1 text-sm font-medium text-navy">{m.title}</h2>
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
                            const active = l.id === lesson?.id;
                            return (
                              <li key={l.id} className={cn("group flex items-center", active && "bg-mist-soft")}>
                                <button type="button" onClick={() => selectLesson(l.id)} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left text-sm">
                                  {isDone ? <CheckCircle2 className="size-4 shrink-0 text-teal" aria-label="Completed" /> : active ? <CircleDot className="size-4 shrink-0 text-teal" aria-label="Current" /> : <Circle className="size-4 shrink-0 text-steel" aria-label="Not started" />}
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
                        </ul>
                      </section>
                    );
                  })
                )}
              </nav>

              <article className="border border-line bg-white p-5 md:p-7" aria-label="Lesson">
                {lesson ? (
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
                    {lesson.type === "assessment" ? (
                      <AssessmentRunner key={lesson.id} assessment={assessments.data!.find((a) => a.id === lesson.assessmentId)} attempts={record?.attempts ?? []} />
                    ) : (
                      <LessonContent lesson={lesson} course={course} completed={done.has(lesson.id)} pending={complete.isPending} onComplete={() => {
                        selectLesson(lesson.id);
                        complete.mutate(lesson.id);
                      }} />
                    )}
                  </>
                ) : (
                  <EmptyState title="Select a lesson" description="Choose a lesson from the course contents." />
                )}
              </article>
            </div>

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
