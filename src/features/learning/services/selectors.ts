import type { Assessment, CompetenceRecord, CompetenceStatus, Course, LearningAssignment, LearningProgress, Lesson, Module } from "@/types/domain";
import { average } from "@/lib/utils";
import { hasLearningActivity, isTestUsable, learnerStatus, moduleStates } from "./competence";

export type LearningStatus = "not-started" | "in-progress" | "completed";

export interface CourseProgressSummary {
  /** Completed steps: lessons, plus passed module quizzes and the final test when competence data is given. */
  completed: number;
  total: number;
  percent: number;
  /** Coarse status for filters and sorting: Competent and Completed are "completed"; Expired and Not yet competent need action, so they are "in-progress". */
  status: LearningStatus;
  /** The precise learner status (see learnerStatus). */
  competenceStatus: CompetenceStatus;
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

/** Competence data that makes a summary follow the course's modules, quizzes and final test. */
export interface CompetenceContext {
  assessments: Assessment[];
  record?: CompetenceRecord;
  now?: Date;
  /**
   * The learner's competence record is outside what the viewer may load. Their status is
   * then read from progress: completed once progress has completedAt (set when the course
   * completes or the final test is passed), otherwise in progress or not started.
   */
  recordHidden?: boolean;
}

export function toLearningStatus(status: CompetenceStatus): LearningStatus {
  if (status === "competent" || status === "completed") return "completed";
  return status === "not-started" ? "not-started" : "in-progress";
}

/**
 * Summarises a learner's progress on a course. With a competence context, the status comes
 * from learnerStatus (a course with a test is complete only when the learner is competent)
 * and the percentage counts lessons, usable module quizzes and, for a course that needs a
 * test, the final test (done once competent or completed). Without one
 * (reports that don't load competence data) it falls back to lessons alone.
 */
export function summariseCourse(course: Course, progress?: LearningProgress, context?: CompetenceContext): CourseProgressSummary {
  const lessons = publishedLessons(course);
  const done = new Set(progress?.completedLessonIds ?? []);
  const lessonsDone = lessons.filter((l) => done.has(l.id)).length;
  const nextLesson = lessons.find((l) => !done.has(l.id));
  const currentModule = nextLesson ? course.modules.find((m) => m.lessons.some((l) => l.id === nextLesson.id)) : undefined;
  const durationMinutes = courseDuration(course);

  if (!context) {
    const total = lessons.length;
    const percent = total === 0 ? 0 : Math.round((lessonsDone / total) * 100);
    const status: LearningStatus = progress?.completedAt || (total > 0 && lessonsDone === total) ? "completed" : lessonsDone > 0 ? "in-progress" : "not-started";
    return { completed: lessonsDone, total, percent: status === "completed" ? 100 : percent, status, competenceStatus: status, nextLesson, currentModule, durationMinutes };
  }

  const competenceStatus = context.recordHidden
    ? progress?.completedAt
      ? "completed"
      : hasLearningActivity(progress)
        ? "in-progress"
        : "not-started"
    : learnerStatus(course, progress, context.record, context.assessments, context.now ?? new Date());
  const status = toLearningStatus(competenceStatus);
  const quizzes = moduleStates(course, progress, context.assessments).filter((state) => isTestUsable(state.quiz));
  // A course that needs a test always has a final step, even while its test isn't usable,
  // so nobody reads 100% before they are competent.
  const hasFinal = course.competence.required;
  const total = lessons.length + quizzes.length + (hasFinal ? 1 : 0);
  const completed =
    lessonsDone +
    quizzes.filter((state) => state.quizPassed).length +
    (hasFinal && (competenceStatus === "competent" || competenceStatus === "completed") ? 1 : 0);
  const percent = total === 0 ? (status === "completed" ? 100 : 0) : Math.round((completed / total) * 100);
  return { completed, total, percent, status, competenceStatus, nextLesson, currentModule, durationMinutes };
}

export interface MyLearningItem {
  course: Course;
  assignment?: LearningAssignment;
  progress?: LearningProgress;
  summary: CourseProgressSummary;
}

/** Assessments and competence records that make myLearning follow competence (see summariseCourse). */
export interface LearningCompetenceData {
  assessments: Assessment[];
  competence: CompetenceRecord[];
  now?: Date;
  /**
   * The learners whose records `competence` covers (the viewer's competence scope, see
   * competenceLearnerIds); undefined means everyone. Anyone else is read from progress
   * (see CompetenceContext.recordHidden), so numbers match across viewers.
   */
  learnerIds?: ReadonlySet<string>;
}

/** The competence context for one learner on one course, or undefined when no competence data is loaded. */
export function competenceContext(userId: string, course: Course, competence?: LearningCompetenceData): CompetenceContext | undefined {
  if (!competence) return undefined;
  const recordHidden = !!competence.learnerIds && !competence.learnerIds.has(userId);
  return {
    assessments: competence.assessments.filter((a) => a.courseId === course.id),
    record: recordHidden ? undefined : competence.competence.find((r) => r.userId === userId && r.courseId === course.id),
    now: competence.now,
    recordHidden,
  };
}

/** The courses a learner is working on: assigned courses plus anything they started. */
export function myLearning(userId: string, courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[], competence?: LearningCompetenceData): MyLearningItem[] {
  const ids = new Set<string>([
    ...assignments.filter((a) => a.userId === userId).map((a) => a.courseId),
    ...progress.filter((p) => p.userId === userId).map((p) => p.courseId),
  ]);
  return courses
    .filter((c) => ids.has(c.id) && c.status !== "archived")
    .map((course) => {
      const p = progress.find((x) => x.userId === userId && x.courseId === course.id);
      return { course, assignment: assignments.find((a) => a.userId === userId && a.courseId === course.id), progress: p, summary: summariseCourse(course, p, competenceContext(userId, course, competence)) };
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

/**
 * Completion across every assignment in the organisation. With competence data, a course
 * with a final test counts as completed only once the learner is competent (see summariseCourse).
 */
export function teamLearningStats(courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[], competence?: LearningCompetenceData): TeamLearningStats {
  const byId = new Map(courses.map((c) => [c.id, c]));
  let completed = 0;
  let inProgress = 0;
  let notStarted = 0;
  for (const a of assignments) {
    const course = byId.get(a.courseId);
    if (!course || course.status === "archived") continue;
    const s = summariseCourse(course, progress.find((p) => p.userId === a.userId && p.courseId === a.courseId), competenceContext(a.userId, course, competence)).status;
    if (s === "completed") completed += 1;
    else if (s === "in-progress") inProgress += 1;
    else notStarted += 1;
  }
  const total = completed + inProgress + notStarted;
  return { completed, inProgress, notStarted, total, completionRate: total === 0 ? 0 : (completed / total) * 100 };
}

/** Average course progress per learner, used as each person's learning score. */
export function userLearningScore(userId: string, courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[], competence?: LearningCompetenceData): number {
  const items = myLearning(userId, courses, assignments, progress, competence);
  return items.length === 0 ? 100 : average(items.map((i) => i.summary.percent));
}

export function topLearningAreas(courses: Course[], assignments: LearningAssignment[], progress: LearningProgress[], limit = 5, competence?: LearningCompetenceData) {
  const rows = courses
    .filter((c) => c.status === "published")
    .map((course) => {
      const assigned = assignments.filter((a) => a.courseId === course.id);
      const values = assigned.map((a) => summariseCourse(course, progress.find((p) => p.userId === a.userId && p.courseId === course.id), competenceContext(a.userId, course, competence)).percent);
      return { label: course.title, value: average(values), learners: assigned.length };
    })
    .filter((r) => r.learners >= 2);
  return rows.sort((a, b) => b.value - a.value).slice(0, limit);
}
