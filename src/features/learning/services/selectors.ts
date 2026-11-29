import type { Course, LearningAssignment, LearningProgress, Lesson, Module } from "@/types/domain";
import { average } from "@/lib/utils";

export type LearningStatus = "not-started" | "in-progress" | "completed";

export interface CourseProgressSummary {
  completed: number;
  total: number;
  percent: number;
  status: LearningStatus;
  nextLesson?: Lesson;
  currentModule?: Module;
  durationMinutes: number;
}

export function publishedLessons(course: Course): Lesson[] {
  return course.modules.flatMap((m) => m.lessons.filter((l) => l.status === "published"));
}

export function courseDuration(course: Course): number {
  return publishedLessons(course).reduce((sum, l) => sum + l.durationMinutes, 0);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `~${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round((minutes % 60) / 15) * 15;
  return m === 0 || m === 60 ? `~${m === 60 ? h + 1 : h}h` : `~${h}h ${m}m`;
}

export function summariseCourse(course: Course, progress?: LearningProgress): CourseProgressSummary {
  const lessons = publishedLessons(course);
  const done = new Set(progress?.completedLessonIds ?? []);
  const completed = lessons.filter((l) => done.has(l.id)).length;
  const total = lessons.length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const status: LearningStatus = progress?.completedAt || (total > 0 && completed === total) ? "completed" : completed > 0 ? "in-progress" : "not-started";
  const nextLesson = lessons.find((l) => !done.has(l.id));
  const currentModule = nextLesson ? course.modules.find((m) => m.lessons.some((l) => l.id === nextLesson.id)) : undefined;
  return { completed, total, percent: status === "completed" ? 100 : percent, status, nextLesson, currentModule, durationMinutes: courseDuration(course) };
}

export interface MyLearningItem {
  course: Course;
  assignment?: LearningAssignment;
  progress?: LearningProgress;
  summary: CourseProgressSummary;
}

/** The courses a learner is working on: assigned courses plus anything they started. */
export function myLearning(userId: string, courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[]): MyLearningItem[] {
  const ids = new Set<string>([
    ...assignments.filter((a) => a.userId === userId).map((a) => a.courseId),
    ...progress.filter((p) => p.userId === userId).map((p) => p.courseId),
  ]);
  return courses
    .filter((c) => ids.has(c.id) && c.status !== "archived")
    .map((course) => {
      const p = progress.find((x) => x.userId === userId && x.courseId === course.id);
      return { course, assignment: assignments.find((a) => a.userId === userId && a.courseId === course.id), progress: p, summary: summariseCourse(course, p) };
    });
}

/** In-progress first (most recent activity), then not started (earliest due), then completed. */
export function sortForContinue(items: MyLearningItem[]): MyLearningItem[] {
  const rank: Record<LearningStatus, number> = { "in-progress": 0, "not-started": 1, completed: 2 };
  return [...items].sort((a, b) => {
    const r = rank[a.summary.status] - rank[b.summary.status];
    if (r !== 0) return r;
    if (a.summary.status === "in-progress") return (b.progress?.lastActivityAt ?? "").localeCompare(a.progress?.lastActivityAt ?? "");
    return (a.assignment?.dueDate ?? "9999").localeCompare(b.assignment?.dueDate ?? "9999");
  });
}

export interface TeamLearningStats {
  completed: number;
  inProgress: number;
  notStarted: number;
  total: number;
  completionRate: number;
}

/** Completion across every assignment in the organisation. */
export function teamLearningStats(courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[]): TeamLearningStats {
  const byId = new Map(courses.map((c) => [c.id, c]));
  let completed = 0;
  let inProgress = 0;
  let notStarted = 0;
  for (const a of assignments) {
    const course = byId.get(a.courseId);
    if (!course || course.status === "archived") continue;
    const s = summariseCourse(course, progress.find((p) => p.userId === a.userId && p.courseId === a.courseId)).status;
    if (s === "completed") completed += 1;
    else if (s === "in-progress") inProgress += 1;
    else notStarted += 1;
  }
  const total = completed + inProgress + notStarted;
  return { completed, inProgress, notStarted, total, completionRate: total === 0 ? 0 : (completed / total) * 100 };
}

/** Average course progress per learner, used as each person's learning score. */
export function userLearningScore(userId: string, courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[]): number {
  const items = myLearning(userId, courses, assignments, progress);
  return items.length === 0 ? 100 : average(items.map((i) => i.summary.percent));
}

export function topLearningAreas(courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[], limit = 5) {
  const rows = courses
    .filter((c) => c.status === "published")
    .map((course) => {
      const assigned = assignments.filter((a) => a.courseId === course.id);
      const values = assigned.map((a) => summariseCourse(course, progress.find((p) => p.userId === a.userId && p.courseId === course.id)).percent);
      return { label: course.title, value: average(values), learners: assigned.length };
    })
    .filter((r) => r.learners >= 2);
  return rows.sort((a, b) => b.value - a.value).slice(0, limit);
}
