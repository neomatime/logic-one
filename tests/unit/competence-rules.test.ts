import { describe, expect, it } from "vitest";
import {
  addMonths,
  daysUntilExpiry,
  effectiveStatus,
  finalTestUnlocked,
  isTestUsable,
  moduleStates,
  STATUS_LABEL,
} from "@/features/learning/services/competence";
import type { Assessment, CompetenceRecord, Course, LearningProgress, Lesson, Module } from "@/types/domain";

const at = "2026-11-01T10:00:00.000Z";

function lesson(id: string, status: Lesson["status"] = "published"): Lesson {
  return { id, title: id, type: "reading", durationMinutes: 5, content: "", status };
}

function module(id: string, lessonIds: string[]): Module {
  return { id, title: id, lessons: lessonIds.map((l) => lesson(l)) };
}

function course(modules: Module[]): Course {
  return {
    id: "c-1",
    createdAt: at,
    updatedAt: at,
    title: "Course",
    summary: "",
    collection: "products",
    level: "Foundation",
    status: "published",
    coverSeed: 1,
    modules,
    ownerId: "u-1",
    tags: [],
    competence: { required: true, passMark: 80, maxAttempts: 3, validityMonths: 12 },
    finalTestId: "a-final",
  };
}

function quiz(id: string, moduleId: string, questionCount = 1, status: Assessment["status"] = "published"): Assessment {
  return {
    id,
    createdAt: at,
    updatedAt: at,
    courseId: "c-1",
    kind: "module",
    moduleId,
    title: id,
    passMark: 70,
    maxAttempts: 0,
    status,
    questions: Array.from({ length: questionCount }, (_, i) => ({
      id: `${id}-q${i}`,
      prompt: "Q",
      options: ["a", "b"],
      correctIndex: 0,
    })),
  };
}

function progress(completedLessonIds: string[], passedQuizIds: string[] = [], failedQuizIds: string[] = []): LearningProgress {
  const attempt = (assessmentId: string, passed: boolean, i: number) => ({
    id: `att-${assessmentId}-${i}`,
    assessmentId,
    submittedAt: at,
    score: passed ? 100 : 0,
    passed,
    answers: [0],
  });
  return {
    id: "p-1",
    createdAt: at,
    updatedAt: at,
    courseId: "c-1",
    userId: "u-1",
    completedLessonIds,
    attempts: [
      ...failedQuizIds.map((q, i) => attempt(q, false, i)),
      ...passedQuizIds.map((q, i) => attempt(q, true, i)),
    ],
  };
}

function record(partial: Partial<CompetenceRecord>): CompetenceRecord {
  return {
    id: "cr-1",
    createdAt: at,
    updatedAt: at,
    userId: "u-1",
    courseId: "c-1",
    status: "competent",
    awardedAt: at,
    expiresAt: null,
    score: 90,
    attemptsAllowed: 3,
    attemptsUsed: 1,
    history: [],
    ...partial,
  };
}

const threeModules = course([module("m1", ["l1", "l2"]), module("m2", ["l3"]), module("m3", ["l4"])]);

describe("module unlock rules", () => {
  it("unlocks modules in order", () => {
    const states = moduleStates(threeModules, undefined, []);
    expect(states.map((s) => s.unlocked)).toEqual([true, false, false]);
    expect(states.map((s) => s.moduleId)).toEqual(["m1", "m2", "m3"]);
  });

  it("module with an unpassed quiz blocks the next", () => {
    const quizzes = [quiz("q1", "m1")];
    const states = moduleStates(threeModules, progress(["l1", "l2"], [], ["q1"]), quizzes);
    expect(states[0]?.lessonsDone).toBe(true);
    expect(states[0]?.quiz?.id).toBe("q1");
    expect(states[0]?.quizPassed).toBe(false);
    expect(states[0]?.complete).toBe(false);
    expect(states[1]?.unlocked).toBe(false);

    const passed = moduleStates(threeModules, progress(["l1", "l2"], ["q1"], ["q1"]), quizzes);
    expect(passed[0]?.quizPassed).toBe(true);
    expect(passed[0]?.complete).toBe(true);
    expect(passed[1]?.unlocked).toBe(true);
  });

  it("deleted or empty quiz does not gate", () => {
    const noQuiz = moduleStates(threeModules, progress(["l1", "l2"]), []);
    expect(noQuiz[0]?.quiz).toBeNull();
    expect(noQuiz[0]?.complete).toBe(true);
    expect(noQuiz[1]?.unlocked).toBe(true);

    const empty = moduleStates(threeModules, progress(["l1", "l2"]), [quiz("q1", "m1", 0)]);
    expect(empty[0]?.quiz?.id).toBe("q1");
    expect(empty[0]?.complete).toBe(true);
    expect(empty[1]?.unlocked).toBe(true);

    const draft = moduleStates(threeModules, progress(["l1", "l2"]), [quiz("q1", "m1", 2, "draft")]);
    expect(draft[0]?.complete).toBe(true);
  });

  it("newly added lesson must be completed but a passed quiz still counts", () => {
    const quizzes = [quiz("q1", "m1")];
    const before = moduleStates(threeModules, progress(["l1", "l2"], ["q1"]), quizzes);
    expect(before[0]?.complete).toBe(true);

    const grown = course([module("m1", ["l1", "l2", "l-new"]), module("m2", ["l3"]), module("m3", ["l4"])]);
    const after = moduleStates(grown, progress(["l1", "l2"], ["q1"]), quizzes);
    expect(after[0]?.lessonsDone).toBe(false);
    expect(after[0]?.quizPassed).toBe(true);
    expect(after[0]?.complete).toBe(false);
    expect(after[1]?.unlocked).toBe(false);

    const done = moduleStates(grown, progress(["l1", "l2", "l-new"], ["q1"]), quizzes);
    expect(done[0]?.complete).toBe(true);
    expect(done[1]?.unlocked).toBe(true);

    // A removed lesson no longer counts, and a draft lesson never does.
    const shrunk = course([
      { id: "m1", title: "m1", lessons: [lesson("l1"), lesson("l-draft", "draft")] },
      module("m2", ["l3"]),
      module("m3", ["l4"]),
    ]);
    const afterRemoval = moduleStates(shrunk, progress(["l1"], ["q1"]), quizzes);
    expect(afterRemoval[0]?.complete).toBe(true);
  });

  it("final test unlocks only when every module is complete", () => {
    const quizzes = [quiz("q1", "m1"), quiz("q3", "m3")];
    const partial = moduleStates(threeModules, progress(["l1", "l2", "l3", "l4"], ["q1"]), quizzes);
    expect(partial.map((s) => s.complete)).toEqual([true, true, false]);
    expect(finalTestUnlocked(partial)).toBe(false);

    const all = moduleStates(threeModules, progress(["l1", "l2", "l3", "l4"], ["q1", "q3"]), quizzes);
    expect(finalTestUnlocked(all)).toBe(true);
  });

  it("a lesson added to module 1 after finishing relocks later modules but keeps them complete", () => {
    const quizzes = [quiz("q1", "m1"), quiz("q2", "m2"), quiz("q3", "m3")];
    const finished = progress(["l1", "l2", "l3", "l4"], ["q1", "q2", "q3"]);
    expect(finalTestUnlocked(moduleStates(threeModules, finished, quizzes))).toBe(true);

    const grown = course([module("m1", ["l1", "l2", "l-new"]), module("m2", ["l3"]), module("m3", ["l4"])]);
    const states = moduleStates(grown, finished, quizzes);
    expect(states[0]?.complete).toBe(false);
    expect(states[1]?.unlocked).toBe(false);
    expect(states[1]?.complete).toBe(true);
    expect(states[2]?.complete).toBe(true);
    expect(finalTestUnlocked(states)).toBe(false);
  });

  it("isTestUsable requires published with at least one question", () => {
    expect(isTestUsable(undefined)).toBe(false);
    expect(isTestUsable(quiz("q", "m1", 0))).toBe(false);
    expect(isTestUsable(quiz("q", "m1", 1, "draft"))).toBe(false);
    expect(isTestUsable(quiz("q", "m1", 1))).toBe(true);
  });
});

describe("competence status rules", () => {
  const now = new Date("2026-11-29T10:00:00.000Z");

  it("effectiveStatus turns competent into expired after expiresAt", () => {
    expect(effectiveStatus(record({ expiresAt: "2026-11-28T10:00:00.000Z" }), now)).toBe("expired");
    expect(effectiveStatus(record({ expiresAt: null }), now)).toBe("competent");
    expect(effectiveStatus(record({ expiresAt: "2026-12-29T10:00:00.000Z" }), now)).toBe("competent");
    expect(effectiveStatus(record({ status: "not-yet-competent" }), now)).toBe("not-yet-competent");
    expect(effectiveStatus(undefined, now)).toBe("not-started");
  });

  it("daysUntilExpiry counts days and is null without expiry", () => {
    expect(daysUntilExpiry(record({ expiresAt: null }), now)).toBeNull();
    expect(daysUntilExpiry(record({ expiresAt: "2026-12-29T10:00:00.000Z" }), now)).toBe(30);
    expect(daysUntilExpiry(record({ expiresAt: "2026-11-28T10:00:00.000Z" }), now)).toBe(-1);
  });

  it("STATUS_LABEL uses the exact copy", () => {
    expect(STATUS_LABEL).toEqual({
      "not-started": "Not started",
      "in-progress": "In progress",
      competent: "Competent",
      "not-yet-competent": "Not yet competent",
      expired: "Expired",
      completed: "Completed",
    });
  });

  it("addMonths clamps 31 Jan + 1 month into February", () => {
    const result = addMonths("2026-01-31T10:00:00.000Z", 1);
    expect(result).toBe("2026-02-28T10:00:00.000Z");
    expect(new Date(result).getUTCMonth()).toBe(1);
  });
});
