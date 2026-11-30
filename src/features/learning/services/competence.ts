/**
 * Course competence rules: validity windows and competence status.
 * Pure functions only, so the mock adapters, seeds and UI share one source of truth.
 */

import type { Assessment, CompetenceRecord, CompetenceStatus, Course, ID, LearningProgress, Permission } from "@/types/domain";

/**
 * Adds calendar months to an ISO timestamp (UTC), keeping the time of day.
 * The day is clamped to the end of the target month, so 31 Jan + 1 month is 28/29 Feb.
 */
export function addMonths(iso: string, months: number): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.toISOString();
}

/** Labels shown to people for each competence status. */
export const STATUS_LABEL: Record<CompetenceStatus, string> = {
  "not-started": "Not started",
  "in-progress": "In progress",
  competent: "Competent",
  "not-yet-competent": "Not yet competent",
  expired: "Expired",
  completed: "Completed",
};

/** Where a learner stands on one module of a course. */
export interface ModuleState {
  moduleId: ID;
  /** Every published lesson in the module is complete. */
  lessonsDone: boolean;
  /** The module's quiz, whatever its status, or null when there is none. */
  quiz: Assessment | null;
  /** There is a passed attempt for the module's quiz. */
  quizPassed: boolean;
  unlocked: boolean;
  /** Lessons done and quiz passed (if a usable quiz exists), independent of whether the module is currently unlocked. */
  complete: boolean;
}

/** A test can be taken (and so can gate progress) only when it is published with at least one question. */
export function isTestUsable(a: Assessment | undefined | null): boolean {
  return !!a && a.status === "published" && a.questions.length > 0;
}

/**
 * Works out each module's state from the course's current lessons, so reordered,
 * added or removed lessons are always reflected. Modules unlock in order: the first
 * is always open and each later one opens when the previous module is complete.
 * A module quiz gates completion only when it is usable (see isTestUsable).
 */
export function moduleStates(
  course: Course,
  progress: LearningProgress | undefined,
  quizzes: Assessment[],
): ModuleState[] {
  const completed = new Set(progress?.completedLessonIds ?? []);
  const passedIds = new Set((progress?.attempts ?? []).filter((a) => a.passed).map((a) => a.assessmentId));
  const states: ModuleState[] = [];

  for (const mod of course.modules) {
    const candidates = quizzes.filter(
      (q) => q.kind === "module" && q.moduleId === mod.id && q.courseId === course.id,
    );
    const quiz = candidates.find((q) => isTestUsable(q)) ?? candidates[0] ?? null;
    const lessonsDone = mod.lessons
      .filter((lesson) => lesson.status === "published")
      .every((lesson) => completed.has(lesson.id));
    const quizPassed = !!quiz && passedIds.has(quiz.id);
    const quizSatisfied = !isTestUsable(quiz) || quizPassed;
    const previous = states.at(-1);
    const unlocked = !previous || previous.complete;
    states.push({
      moduleId: mod.id,
      lessonsDone,
      quiz,
      quizPassed,
      unlocked,
      complete: lessonsDone && quizSatisfied,
    });
  }

  return states;
}

/** The final test opens only when every module is complete. */
export function finalTestUnlocked(states: ModuleState[]): boolean {
  return states.every((state) => state.complete);
}

/**
 * The status to show right now. A competent record whose expiry has passed reads as
 * expired even before the stored record is refreshed; no record means not started.
 */
export function effectiveStatus(record: CompetenceRecord | undefined, now: Date): CompetenceStatus {
  if (!record) return "not-started";
  if (record.status === "competent" && record.expiresAt && new Date(record.expiresAt).getTime() < now.getTime()) {
    return "expired";
  }
  return record.status;
}

/** Any completed lesson or any quiz/test attempt counts as having started the course. */
export function hasLearningActivity(progress: LearningProgress | undefined): boolean {
  return (progress?.completedLessonIds.length ?? 0) > 0 || (progress?.attempts.length ?? 0) > 0;
}

/**
 * The learner's status on a course, combining the stored competence record with progress.
 * Decided outcomes on the record (Competent, Expired, Not yet competent, Completed) win,
 * so a test turned on or off later leaves earlier outcomes as they were. Otherwise a course
 * without a test is Completed once every module (quizzes included) is complete, and anything
 * else is In progress or Not started depending on whether there is any activity. Records
 * are only created on a learner's first activity, so a missing record is read from progress.
 */
export function learnerStatus(
  course: Course,
  progress: LearningProgress | undefined,
  record: CompetenceRecord | undefined,
  assessments: Assessment[],
  now: Date,
): CompetenceStatus {
  const stored = record ? effectiveStatus(record, now) : undefined;
  if (stored && stored !== "not-started" && stored !== "in-progress") return stored;
  if (!course.competence.required && course.modules.length > 0 && hasLearningActivity(progress)) {
    if (finalTestUnlocked(moduleStates(course, progress, assessments))) return "completed";
  }
  return hasLearningActivity(progress) ? "in-progress" : "not-started";
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days until the record expires (negative once past; part days round up), or null when it never expires. */
export function daysUntilExpiry(record: CompetenceRecord, now: Date): number | null {
  if (!record.expiresAt) return null;
  return Math.ceil((new Date(record.expiresAt).getTime() - now.getTime()) / DAY_MS);
}

/**
 * Whose competence a viewer may see and grant extra attempts for. Learning authors, HR
 * (people.manage) and system admins (settings.manage) cover everyone; holders of only
 * learning.assign (managers) cover their reporting line (users whose managerId is them).
 */
export function competenceScope(can: (permission: Permission) => boolean): "all" | "team" | "none" {
  if (can("learning.author") || can("people.manage") || can("settings.manage")) return "all";
  return can("learning.assign") ? "team" : "none";
}

/**
 * The learners whose competence records a viewer can load (mirrors listCompetence):
 * undefined for everyone, the viewer plus their direct reports for a team scope, and
 * only the viewer otherwise.
 */
export function competenceLearnerIds(
  scope: "all" | "team" | "none",
  viewerId: ID | null | undefined,
  users: { id: ID; managerId?: ID | null }[],
): Set<ID> | undefined {
  if (scope === "all") return undefined;
  const ids = new Set<ID>(viewerId ? [viewerId] : []);
  if (scope === "team" && viewerId) for (const u of users) if (u.managerId === viewerId) ids.add(u.id);
  return ids;
}
